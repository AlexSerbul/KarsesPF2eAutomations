import {validDegree} from './corrections.mjs';
import {MODULE_ID as ID,LEGACY_ID} from './settings.mjs';
import {FEAR_ACTIONS,actionFeat,fearOutcome,sharedDegree,sharesLanguage} from './fear-policy.mjs';
import {senseDistance,mutualPerception,hearing} from './bridge.mjs';
import {escapeHTML as escape} from './ui.mjs';
const outcomes=['criticalFailure','failure','success','criticalSuccess'];
export const actionOption=id=>'kpa:action:'+id;
export const saveOption=(id,revision)=>'kpa:save:'+id+':'+revision;
export function correlation(message){const options=message.flags?.pf2e?.context?.options??[];for(const option of options){let m=/^kpa:save:([^:]+):([^:]+)$/.exec(option);if(m)return {id:m[1],save:true,revision:m[2]};m=/^kpa:action:([^:]+)$/.exec(option);if(m)return {id:m[1],save:false};}return null;}
const flag=(item,key)=>item.getFlag?.(ID,key)??item.getFlag?.(LEGACY_ID,key);
const immune=(actor,traits)=>(actor.system?.attributes?.immunities??[]).some(i=>traits.includes(i.type)&&!i.exceptions?.length);
const expired=item=>item.isExpired||item.system?.expired;
export const immunityIcon=source=>source.texture?.src??source.object?.document?.texture?.src??source.actor?.prototypeToken?.texture?.src??source.actor?.img??'icons/svg/aura.svg';
const dead=actor=>actor.statuses?.has?.('dead')||actor.hasCondition?.('dead');
export async function validateAction(request,user){
 const config=FEAR_ACTIONS[request.action],source=await fromUuid(request.source);if(!config)throw Error('Unknown feat action');
 if(!user?.active||!source?.actor?.isOfType?.('creature')||source.parent?.id!==canvas.scene?.id||!user.isGM&&!source.actor.testUserPermission(user,'OWNER'))throw Error('Control an owned creature on this scene');
 const feat=actionFeat(source.actor,request.action),statistic=source.actor.getStatistic(config.skill);
 if(!feat||source.actor.isOfType('character')&&(!Number.isInteger(statistic?.rank)||statistic.rank<config.rank))throw Error('The feat and its required proficiency are required');
 const ids=[...new Set(request.targets??[])];if(!ids.length||ids.length>100||ids.length>1&&(request.action!=='disturbing-knowledge'||statistic.rank<4))throw Error('Select one target, or multiple enemies for legendary Disturbing Knowledge');
 const targets=await Promise.all(ids.map(id=>fromUuid(id)));for(const target of targets){
  if(!target?.actor?.isOfType?.('creature')||target.parent.id!==source.parent.id||target.actor.uuid===source.actor.uuid)throw Error('Select other creatures on this scene');
  const distance=senseDistance(source.object,target.object);if(distance===null||distance>30)throw Error(target.name+' is outside 30 feet');
  if(request.action==='disturbing-knowledge'&&source.actor.isAllyOf?.(target.actor))throw Error('Disturbing Knowledge targets enemies');
  if(immune(target.actor,[...config.traits,'mental']))throw Error(target.name+' is immune');
  if((target.actor.itemTypes.effect??[]).some(i=>flag(i,'fearImmunity')===request.action&&!expired(i)&&(flag(i,'fearImmunityUntil')??0)>game.time.worldTime))throw Error(target.name+' is temporarily immune');
  if(request.action==='scare-to-death'&&(target.actor.modeOfBeing!=='living'||!await mutualPerception(source,target)))throw Error('Scare to Death requires a living creature and mutual perception');
 }
 let penalty=0;if(request.action==='scare-to-death'){
  const understood=sharesLanguage(source.actor,targets[0].actor);
  if(!understood||!(await hearing(targets[0],source))?.reachable)penalty=-4;
 }
 return {source,targets,feat,statistic,config,penalty};
}
export function resultHTML(rows){return '<section class="kpa-result">'+rows.map(r=>`<p><strong>${escape(r.name)}</strong>: <span class="${outcomes[r.degree]}">${['Critical Failure','Failure','Success','Critical Success'][r.degree]??''}</span> — ${escape(r.result)}${r.pending?'<span data-visibility="gm"> · Fortitude save pending</span>':''}</p>`).join('')+'</section>';}
export class FearService{
 constructor({validate=validateAction,rollSave}={}){this.validate=validate;this.rollSave=rollSave;}
 async prepare(request,user){const {source,targets,config,penalty}=await this.validate(request,user);const options=['action:'+request.action,...config.traits.map(t=>'item:trait:'+t)];
  const dcs=targets.map(t=>(t.actor.getStatistic('will')?.withRollOptions?.({origin:source.actor,extraRollOptions:options})??t.actor.getStatistic('will'))?.dc?.value);if(dcs.some(dc=>!Number.isFinite(dc)))throw Error('Native Will DC unavailable');
  const record={action:request.action,source:source.uuid,owner:user.id,targets:targets.map((t,i)=>({uuid:t.uuid,name:t.name,dc:dcs[i]})),penalty,saveDC:source.actor.getStatistic('intimidation')?.dc?.value??null,start:game.time.worldTime,mutations:[],immunity:[],revision:null,rows:[]};
  const message=await ChatMessage.create({content:config.name+' resolution',blind:true,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flags:{[ID]:{transaction:record}}});return {id:message.id,penalty};
 }
 async rollback(record){
  for(const change of [...record.mutations].reverse()){
   const actor=await fromUuid(change.actor);if(!actor)continue;
   if(change.kind==='effect'){if(actor.items.get(change.id)?.getFlag(ID,'transaction')===record.id)await actor.deleteEmbeddedDocuments('Item',[change.id]);continue;}
   if(change.kind==='activeEffect'){const effect=actor.effects?.get(change.id);if(effect&&effect._stats?.modifiedTime===change.stamp)await actor.deleteEmbeddedDocuments('ActiveEffect',[change.id]);continue;}
   if(change.kind==='condition'){
    const item=actor.items.get(change.id);if(!item||item.system.value.value!==change.after||item._stats?.modifiedTime!==change.stamp)continue;
    if(change.before===0)await actor.deleteEmbeddedDocuments('Item',[change.id]);else await item.update({'system.value.value':change.before});
   }else if(change.kind==='dead'&&dead(actor)&&actor._stats?.modifiedTime===change.stamp)await actor.toggleStatusEffect('dead',{active:false});
  }record.mutations=[];
 }
 async apply(record,source,target,outcome){
  if(outcome.selfFrightened)await this.condition(record,source.actor,1);
  if(outcome.frightened)await this.condition(record,target.actor,outcome.frightened);
  if(outcome.timed){const condition=game.pf2e.ConditionManager.getCondition(outcome.timed),uuid=condition.sourceId??condition._stats?.compendiumSource??'Compendium.pf2e.conditionitems.Item.'+condition.id;
   const [item]=await target.actor.createEmbeddedDocuments('Item',[{name:(FEAR_ACTIONS[record.action]?.name??'Terrified Retreat')+': '+outcome.timed,type:'effect',img:condition.img,system:{duration:{value:1,unit:'rounds',expiry:'turn-start',sustained:false},start:{value:game.time.worldTime,initiative:game.combat?.combatant?.initiative??null},rules:[{key:'GrantItem',uuid,inMemoryOnly:true}]},flags:{[ID]:{transaction:record.id}}}]);record.mutations.push({kind:'effect',actor:target.actor.uuid,id:item.id});
  }
  if(outcome.dead&&!immune(target.actor,['death'])&&!dead(target.actor)){const applied=await target.actor.toggleStatusEffect('dead',{active:true,overlay:true});record.mutations.push(applied?.id?{kind:'activeEffect',actor:target.actor.uuid,id:applied.id,stamp:applied._stats?.modifiedTime}:{kind:'dead',actor:target.actor.uuid,stamp:target.actor._stats?.modifiedTime});}
 }
 async condition(record,actor,value){if((actor.getCondition?.('frightened')?.value??0)>=value)return;const previous=actor.itemTypes?.condition?actor.itemTypes.condition.find(i=>i.slug==='frightened'&&!i.isLocked):actor.getCondition?.('frightened'),before=previous?.value??0;
  const item=await actor.increaseCondition('frightened',{value,max:value})??actor.getCondition('frightened');record.mutations.push({kind:'condition',actor:actor.uuid,id:item.id,before,after:item.value,stamp:item._stats?.modifiedTime});
 }
 async correct({message:id,values},user){
  if(!user?.isGM)throw Error('Only a GM can correct outcomes.');
  const message=game.messages.get(id),ref=message&&correlation(message);
  const record=ref&&game.messages.get(ref.id)?.getFlag(ID,'transaction');
  if(!record || !FEAR_ACTIONS[record.action] || !Array.isArray(values) ||
    values.length!==(ref.save?1:record.targets.length) || !values.every(validDegree))throw Error('Invalid fear action correction.');
  const latest=ref.save?record.saveMessage:record.checkMessage;
  if(latest&&latest!==id || ref.save&&ref.revision!==record.revision)throw Error('Use the current roll card.');
  const targets=await Promise.all(record.targets.map(t=>fromUuid(t.uuid)));
  if(targets.some(t=>!t?.actor))throw Error('A target is no longer available.');
  if(ref.save && (record.action!=='scare-to-death'||record.rows[0]?.degree!==3||message.actor?.uuid!==targets[0].actor.uuid))throw Error('Use the current Fortitude save.');
  return this.resolve(message,values);
 }
 async resolve(message,correction=null){const ref=correlation(message);if(!ref)return;const store=game.messages.get(ref.id),saved=store?.getFlag(ID,'transaction');if(!saved)return;
  const record=structuredClone(saved);record.id=store.id;const source=await fromUuid(record.source),author=message.author;
  if(!source?.actor||!author||(!correction&&!author.active)||!ref.save&&!author.isGM&&!source.actor.testUserPermission(author,'OWNER'))return;
  if(!ref.save&&author.id!==record.owner&&!author.isGM)return;
  const roll=message.rolls?.[0];if(!roll||!Number.isFinite(roll.total))return;const fingerprint=JSON.stringify({total:roll.total,natural:roll.naturalResult??roll.dice?.find(d=>d.faces===20)?.results?.find(r=>r.active!==false)?.result,degree:roll.degreeOfSuccess});
  if(ref.save){
   const target=await fromUuid(record.targets[0].uuid);
   if(record.action!=='scare-to-death'||record.rows[0]?.degree!==3||!target?.actor||message.actor?.uuid!==target.actor.uuid||!author.isGM&&!target.actor.testUserPermission(author,'OWNER'))return;
   if(ref.revision!==record.revision||!correction&&(record.saveMessage===message.id&&(!message.flags?.pf2e?.context?.isReroll||record.saveRoll===fingerprint)||!record.rows[0]?.pending&& !message.flags?.pf2e?.context?.isReroll))return;
   // A kept reroll replaces the previous save effects, using the original check revision.
   await this.rollback(record);
   const degree=correction?.[0]??this.degree(message,record.saveDC),outcome=fearOutcome(record.action,3,degree);await this.apply(record,source,target,outcome);
   record.saveMessage=message.id;record.saveRoll=fingerprint;record.savePrompt=null;record.rows[0]={...record.rows[0],pending:false,result:outcome.dead?immune(target.actor,['death'])?'Immune to death':'Dead':'Frightened 2; fleeing 1 round'};
   await store.setFlag(ID,'transaction',record);await this.publish(game.messages.get(record.checkMessage),record);await this.publish(message,{...record,rows:[{name:target.name,degree,result:record.rows[0].result}]});return;
  }
  if(!correction&&record.checkMessage===message.id&&(!message.flags?.pf2e?.context?.isReroll||record.checkRoll===fingerprint))return;
  if(record.checkMessage&&record.checkMessage!==message.id&&!message.flags?.pf2e?.context?.isReroll)return;
  if(message.actor?.uuid!==source.actor.uuid||!(message.flags.pf2e.context.options??[]).includes('action:'+record.action))return;
  await this.rollback(record);record.revision=foundry.utils.randomID();record.checkMessage=message.id;record.checkRoll=fingerprint;record.saveMessage=null;record.savePrompt=null;record.rows=[];
  for(let index=0;index<record.targets.length;index++){
   const entry=record.targets[index],target=await fromUuid(entry.uuid);if(!target?.actor)continue;
   if(!record.immunity.includes(target.actor.uuid)){
    await target.actor.createEmbeddedDocuments('Item',[{name:'Immunity: '+FEAR_ACTIONS[record.action].name,type:'effect',img:immunityIcon(source),system:{context:{origin:{actor:source.actor.uuid,token:source.uuid,item:null,spellcasting:null,rollOptions:[]},target:{actor:target.actor.uuid,token:target.uuid},roll:null},duration:{value:FEAR_ACTIONS[record.action].immunity/60,unit:'minutes',expiry:'turn-start',sustained:false},start:{value:record.start},rules:[]},flags:{[ID]:{fearImmunity:record.action,fearImmunityUntil:record.start+FEAR_ACTIONS[record.action].immunity,transaction:record.id}}}]);record.immunity.push(target.actor.uuid);
   }
   const degree=correction?.[index]??this.degree(message,entry.dc,index===0),outcome=fearOutcome(record.action,degree);await this.apply(record,source,target,outcome);
   record.rows.push({name:entry.name,degree,pending:!!outcome.fortitude,result:outcome.fortitude?'Fortitude save required':outcome.selfFrightened?'User frightened 1':outcome.frightened?'Frightened '+outcome.frightened+(outcome.timed?'; '+outcome.timed+' 1 round':''):'Unaffected'});
  }
  await store.setFlag(ID,'transaction',record);await this.publish(message,record);
  if(record.rows[0]?.pending)await this.promptSave(record);
 }
 async promptSave(record){const store=game.messages.get(record.id),latest=store?.getFlag(ID,'transaction');if(!latest?.rows[0]?.pending||latest.revision!==record.revision||latest.savePrompt?.revision===record.revision)return;
  await store.setFlag(ID,'transaction',{...latest,savePrompt:{revision:record.revision,state:'open'}});
  try{const result=await this.rollSave?.(record),current=store.getFlag(ID,'transaction');if(current.revision===record.revision&&current.rows[0]?.pending)await store.setFlag(ID,'transaction',{...current,savePrompt:result===null?null:{revision:record.revision,state:'submitted'}});}
  catch(error){const current=store.getFlag(ID,'transaction');if(current.revision===record.revision)await store.setFlag(ID,'transaction',{...current,savePrompt:null});throw error;}
 }
 degree(message,dc,primary=true){const roll=message.rolls[0],context=message.flags?.pf2e?.context;if(primary&&context?.dc?.value===dc&&Number.isInteger(roll.degreeOfSuccess))return roll.degreeOfSuccess;return sharedDegree(roll,dc,context?.dosAdjustments);}
 async publish(message,record){if(!message)return;await message.update({flavor:(message.flavor??'').replace(/<section class="kpa-result">[\s\S]*?<\/section>/g,'')+resultHTML(record.rows),[`flags.${ID}.results`]:record.rows});}
}
