import {compatibleEffect} from './compat-effects.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {missedGuidingStrike,openingTime,guidingSource,guidingFeat,guidingAvailable,guidingBenefits,guidingMarkerData,optionRef,actualGuidingDamage} from './guiding-policy.mjs';
const owns=(actor,user)=>user.isGM||actor?.testUserPermission(user,'OWNER');
const tokenOf=(context,side)=>context?.[side]?.token?.uuid??context?.[side]?.token;
export class GuidingService{
 constructor(){this.stores=new Map();this.leases=new Map();this.templates=new Map();}
 restore(messages){for(const store of messages){const r=store.getFlag(ID,'guidingTransaction');if(r&&!r.expired){this.stores.set(store.id,store);if(r.lease)this.leases.set(r.lease.id,r.lease);}}}
 record(id){const store=this.stores.get(id),data=store?.getFlag(ID,'guidingTransaction');return data?{...structuredClone(data),id}:null;}
 async save(record){const store=this.stores.get(record.id);if(store)await store.setFlag(ID,'guidingTransaction',record);}
 async template(kind){if(!this.templates.has(kind))this.templates.set(kind,compatibleEffect(kind).catch(error=>{this.templates.delete(kind);throw error;}));const doc=await this.templates.get(kind);if(!doc)throw Error('Native '+kind+' effect unavailable; update PF2e');return doc;}
 async prepare(payload,user){const source=await fromUuid(payload.source),target=await fromUuid(payload.target);if(!source?.actor||!target?.actor||!owns(source.actor,user)||source.parent?.uuid!==target.parent?.uuid||source.actor.uuid===target.actor.uuid||!guidingFeat(source.actor,'guiding-shot'))throw Error('Guiding Shot needs your creature, its feat and one scene target');
  const strikes=(source.actor.system.actions??[]).flatMap(s=>[s,...(s.altUsages??[])]);if(!strikes.some(s=>s.item?.uuid===payload.weapon&&s.item.isRanged&&s.ready!==false&&s.item.isEquipped!==false))throw Error('Wield a ranged weapon for Guiding Shot');
  const combat=game.combat?.started?game.combat:null;
  const record={source:source.uuid,actor:source.actor.uuid,target:target.uuid,targetActor:target.actor.uuid,owner:user.id,weapon:payload.weapon,start:game.time.worldTime,combat:combat?.id??null,round:combat?.round??null,turn:combat?.turn??null,hit:false,critical:false,baseUsed:false,boostUsed:false,damage:false,intelligence:source.actor.system.abilities?.int?.mod??0,targeting:!!guidingFeat(source.actor,'targeting-strike'),fortunate:!!guidingFeat(source.actor,'fortunate-blow'),precision:[]};
  const store=await ChatMessage.create({content:'Guiding Shot resolution',blind:true,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flags:{[ID]:{guidingTransaction:record}}});this.stores.set(store.id,store);return {id:store.id};
 }
 async marker(record){const target=await fromUuid(record.target);if(!target?.actor)return;const current=(target.actor.itemTypes.effect??[]).find(i=>i.getFlag(ID,'guidingRecord')===record.id&&!i.getFlag(ID,'guidingPrecision')),available=guidingAvailable(record,'other-actor',game.time.worldTime);if(available&&!current)await target.actor.createEmbeddedDocuments('Item',[guidingMarkerData(await this.template('guiding'),record)]);else if(available&&current){const data=guidingMarkerData(await this.template('guiding'),record);if(current.name!==data.name)await current.update?.({name:data.name});}else if(!available&&current)await target.actor.deleteEmbeddedDocuments('Item',[current.id]);}
 async resolve(message){const context=message.flags?.pf2e?.context,sourceId=optionRef(context?.options,'kpa:guiding-source:');if(!sourceId)return;const record=this.record(sourceId);if(!record)return;
  if(actualGuidingDamage(message)){
   const damage=message.flags.pf2e.appliedDamage;if(damage.isReverted||message.flags.pf2e.origin?.uuid!==record.weapon||damage.uuid!==record.targetActor||!record.hit||record.expired||record.damage)return;
   // Damage application can be performed by the target's owner, not just the attacker.
   const target=await fromUuid(record.target);if(!message.author?.isGM&&!owns(target?.actor,message.author))return;
   record.damage=true;record.damageMessage=message.id;record.fortunate=record.fortunate||!!guidingFeat((await fromUuid(record.source))?.actor,'fortunate-blow');await this.save(record);await this.marker(record);return;
  }
  if(context?.type!=='attack-roll'||message.author?.id!==record.owner&&!message.author?.isGM||(tokenOf(context,'origin')??message.token?.uuid)!==record.source||tokenOf(context,'target')!==record.target)return;
  if(record.check===message.id||record.expired)return;const roll=message.rolls?.[0];if(!Number.isInteger(roll?.degreeOfSuccess))return;
  if(record.check&&!context.isReroll)return;
  if(record.baseUsed||record.boostUsed){ui.notifications.warn('Guiding Shot rerolled after its benefit was used; the GM must review the later attack.');return;}
  if(!record.check)record.start=game.time.worldTime;record.check=message.id;if(message.getFlag(ID,'mirrorPending'))return;const mirror=message.getFlag(ID,'mirrorImage');record.hit=roll.degreeOfSuccess>=2&&!mirror?.blocked;record.critical=roll.degreeOfSuccess===3&&!mirror?.imageHit;record.damage=false;record.damageMessage=null;record.manual=null;
  await this.save(record);await this.marker(record);
 }
 async force(payload,user){
  if(!user?.isGM)throw Error('Only a GM can force Strike effects.');
  await this.expire(game.combat);
  const message=game.messages.get(payload.message),context=message?.flags?.pf2e?.context;
  if(!message?.rolls?.length||![0,1,2,3].includes(payload.degree))throw Error('Invalid Strike outcome.');
  let id=optionRef(context?.options,'kpa:guiding-source:');
  if(payload.id&&id!==payload.id)throw Error('Use the current Guiding Shot attack card.');
  if(!id){
   if(!missedGuidingStrike(message))throw Error('Use a ranged Strike with Guiding Shot.');
   const source=tokenOf(context,'origin')??message.token?.uuid,target=tokenOf(context,'target');
   const timing=openingTime(message,source);
   const attacker=await fromUuid(source);
   if(!attacker?.actor||attacker.actor.uuid!==message.actor?.uuid||!message.author||!owns(attacker.actor,message.author))throw Error('Original attacker unavailable.');
   const prepared=await this.prepare({source,target,weapon:message.flags.pf2e.origin.uuid},message.author);
   id=prepared.id;
   try{
    await this.save({...this.record(id),...timing});
    await message.update({'flags.pf2e.context.options':[...context.options,guidingSource(id)]});
   }catch(error){await this.cancel(id,message.author);throw error;}
  }
  const record=this.record(id);
  if(!record||record.lease||record.expired||record.baseUsed||record.boostUsed)throw Error('This opening is expired or already consumed.');
  if(context?.type!=='attack-roll'||(tokenOf(context,'origin')??message.token?.uuid)!==record.source||tokenOf(context,'target')!==record.target||record.check&&record.check!==message.id)throw Error('Use the current Guiding Shot attack card.');
  const source=await fromUuid(record.source),target=await fromUuid(record.target);
  if(!source?.actor||!target?.actor||source.parent?.uuid!==target.parent?.uuid||source.actor.uuid!==record.actor||target.actor.uuid!==record.targetActor||message.flags?.pf2e?.origin?.uuid!==record.weapon||!guidingFeat(source.actor,'guiding-shot'))throw Error('Invalid Guiding Shot correction.');
  record.hit=payload.degree>=2;record.critical=payload.degree===3;record.check=message.id;
  record.damage=record.hit&&(payload.damage===true||!!record.damageMessage);if(!record.damage)record.damageMessage=null;record.targeting=!!guidingFeat(source.actor,'targeting-strike');record.fortunate=!!guidingFeat(source.actor,'fortunate-blow');
  record.manual={user:user.id,message:message.id,degree:payload.degree,damage:payload.damage===true};
  await this.save(record);await this.marker(record);return true;
 }
 async reserve(payload,user){const actorToken=await fromUuid(payload.source),target=await fromUuid(payload.target);if(!actorToken?.actor||!target?.actor||!owns(actorToken.actor,user)||actorToken.parent?.uuid!==target.parent?.uuid)throw Error('Invalid follow-up attacker');const records=[...this.stores.keys()].map(id=>this.record(id)).filter(r=>r.target===payload.target&&guidingAvailable(r,actorToken.actor.uuid,game.time.worldTime));if(!records.length)return null;
  if(records.some(r=>r.lease&&game.users.get(r.lease.user)?.active))throw Error('Another attack is already using this Guiding Shot; finish or cancel that roll first');
  for(const r of records)if(r.lease)this.leases.delete(r.lease.id);
  const id=foundry.utils.randomID(),benefits=guidingBenefits(records),lease={id,user:user.id,actor:actorToken.actor.uuid,source:actorToken.uuid,target:target.uuid,records:records.map(r=>r.id),precision:[]};
  lease.benefits=benefits;lease.precisionOrigin=records.find(r=>r.damage&&!r.boostUsed&&r.targeting&&r.intelligence===benefits.precision)?.source??null;
  for(const record of records){record.lease=lease;await this.save(record);}this.leases.set(id,lease);return {id,...benefits,precisionOrigin:lease.precisionOrigin};
 }
 async finish(payload,user){const lease=this.leases.get(payload.id);if(!lease||lease.user!==user.id&&!user.isGM)return;let message=payload.message?game.messages.get(payload.message):null;
  if(message){const c=message.flags?.pf2e?.context;if(c?.type!=='attack-roll'||!c.options?.includes('kpa:guiding-use:'+lease.id)||tokenOf(c,'origin')!==lease.source||tokenOf(c,'target')!==lease.target||message.author?.id!==lease.user)throw Error('Invalid follow-up roll');}
  for(const id of lease.records){const r=this.record(id);if(!r||r.lease?.id!==lease.id)continue;r.lease=null;if(message){r.baseUsed=true;if(r.damage)r.boostUsed=true;r.consumer=message.id;r.precision.push(lease);}await this.save(r);await this.marker(r);}
  this.leases.delete(lease.id);
 }
 async expire(combat){for(const id of this.stores.keys()){const r=this.record(id);if(!r||r.expired||!r.check)continue;const sourceTurn=r.combat===combat?.id&&combat.combatant?.token?.uuid===r.source&&(combat.round!==r.round||combat.turn!==r.turn),ended=r.combat&&(!combat||r.combat!==combat.id||!combat.started),timed=!r.combat&&game.time.worldTime>=r.start+6;if(sourceTurn||ended||timed){r.expired=true;await this.save(r);await this.marker(r);this.stores.delete(id);}}}
 async undoDamage(message){for(const id of this.stores.keys()){const r=this.record(id);if(r?.damageMessage!==message.id||r.boostUsed)continue;r.damage=false;r.damageMessage=null;await this.save(r);await this.marker(r);}}
 async cancel(id,user){const r=this.record(id);if(r&&r.owner===user.id&&!r.check){r.expired=true;await this.save(r);this.stores.delete(id);}}
}
