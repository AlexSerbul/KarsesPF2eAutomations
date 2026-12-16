import {degreeCorrection,validDegree} from './corrections.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {contentUUID} from './content.mjs';
import {FearService} from './fear-actions.mjs';
import {escapeHTML as escape} from './ui.mjs';
export const athleticsAction=message=>(message.flags?.pf2e?.context?.options??[]).find(o=>o==='action:grapple'||o==='action:trip')?.slice(7);
const reference=message=>(message.flags?.pf2e?.context?.options??[]).find(o=>o.startsWith('kpa:athletics:'))?.slice(14);
export function failureChoices(action,weapon){return [...(action==='grapple'?['grab','prone']:['prone']),...(weapon?.isOfType?.('weapon')&&!weapon.isUnarmed&&weapon.traits?.has(action)?['drop']:[]),'dismiss'];}
export function reviewWeapons(message,action){const items=message.item?.isOfType?.('weapon')?[message.item]:message.actor?.itemTypes?.weapon??[];return items.filter(w=>(w.isHeld||w.system?.equipped?.carryType==='held')&&!w.isUnarmed&&w.traits?.has(action));}
export class AthleticsReview{
 constructor({choose,commit=fn=>fn()}={}){this.choose=choose;this.commit=commit;this.effects=new FearService();this.pending=new Set();}
 async resolve(message,override){const key=reference(message),action=athleticsAction(message),actor=message.actor;if(!key||!action||!actor||!message.author||!message.author.isGM&&!actor.testUserPermission(message.author,'OWNER'))return;let store=game.messages.find(m=>m.getFlag(ID,'athleticsKey')===key),saved=store?.getFlag(ID,'athleticsReview');const degree=override??message.rolls?.[0]?.degreeOfSuccess;
  if(override!==undefined&&saved?.message&&saved.message!==message.id)throw Error('Use the latest Athletics roll.');
  if(saved?.message===message.id&&override===undefined||!validDegree(degree)||!saved&&degree!==0)return;
  if(saved){await this.rollbackProne(saved);await this.effects.rollback({...saved,id:store.id});for(const change of saved.dropped??[]){const weapon=await fromUuid(change.uuid);if(weapon?.system.equipped.carryType==='dropped'&&weapon._stats?.modifiedTime===change.stamp)await weapon.update({'system.equipped':change.before});}}
  const record={action,message:message.id,actor:actor.uuid,target:message.target?.token?.uuid??message.flags?.pf2e?.context?.target?.token??null,source:message.token?.uuid??message.flags?.pf2e?.context?.origin?.token??null,mutations:[],dropped:[],pending:degree===0};
  if(!store)store=await ChatMessage.create({content:'Athletics GM review',blind:true,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flags:{[ID]:{athleticsKey:key,athleticsReview:record}}});else await store.setFlag(ID,'athleticsReview',record);
  if(message.setFlag)await message.setFlag(ID,'athleticsReviewKey',key);
  if(record.pending)this.prompt(store,message).catch(e=>ui.notifications.error(e.message));
 }
 async prompt(store,message){const revision=store.getFlag(ID,'athleticsReview');if(!revision?.pending||this.pending.has(store.id))return;this.pending.add(store.id);let choice;try{choice=await this.choose(revision,message,failureChoices(revision.action,reviewWeapons(message,revision.action)[0]));}finally{this.pending.delete(store.id);}if(!choice)return;
  return this.commit(async()=>{const latest=store.getFlag(ID,'athleticsReview');if(!latest?.pending||latest.message!==revision.message)return;
  const actor=await fromUuid(revision.actor),target=revision.target?await fromUuid(revision.target):null,record={...structuredClone(latest),id:store.id};if(!actor)return;
  if(choice.action==='grab'&&target?.actor){const template=await fromUuid(contentUUID('counter-grab-effect'));if(!template)throw Error('Counter-grab effect unavailable; reinstall module');const data=template.toObject();delete data._id;data.system.start={value:game.time.worldTime,initiative:game.combat?.combatants?.find(c=>c.token?.uuid===target.uuid)?.initiative??null};data.system.context={origin:{actor:target.actor.uuid,token:target.uuid,item:null,spellcasting:null,rollOptions:[]},target:{actor:actor.uuid,token:revision.source},roll:null};data.flags??={};data.flags[ID]={transaction:store.id,counterGrappler:target.uuid};const [effect]=await actor.createEmbeddedDocuments('Item',[data]);record.mutations.push({kind:'effect',actor:actor.uuid,id:effect.id});}
  else if(choice.action==='prone'&&!actor.hasCondition('prone')){const condition=await actor.increaseCondition('prone');record.mutations.push({kind:'athleticsProne',actor:actor.uuid,id:condition.id,stamp:condition._stats?.modifiedTime});}
  else if(choice.action==='drop'){const weapon=choice.weapon?await fromUuid(choice.weapon):message.item;if(!failureChoices(revision.action,weapon).includes('drop')||weapon.actor.uuid!==actor.uuid)return;const before=structuredClone(weapon.system.equipped);await weapon.update({'system.equipped.carryType':'dropped','system.equipped.handsHeld':0});record.dropped.push({uuid:weapon.uuid,before,stamp:weapon._stats?.modifiedTime});if(choice.removeProne&&actor.hasCondition('prone'))await actor.decreaseCondition('prone');}
  else if(!['prone','dismiss'].includes(choice.action))return;
  record.pending=false;record.choice=choice.action;await store.setFlag(ID,'athleticsReview',record);});
 }
 async rollbackProne(record){for(const change of record.mutations??[]){if(change.kind!=='athleticsProne')continue;const actor=await fromUuid(change.actor),condition=actor?.items.get(change.id);if(condition&&condition._stats?.modifiedTime===change.stamp)await actor.deleteEmbeddedDocuments('Item',[change.id]);}}
}
export function installAthleticsReview(){const choose=async(record,message,choices)=>{const weapons=reviewWeapons(message,record.action),labels={grab:'Target grabs the attacker',prone:'Attacker falls prone',drop:'Drop the weapon instead',dismiss:'Already resolved / dismiss'};return foundry.applications.api.DialogV2.wait({rejectClose:false,window:{title:record.action==='grapple'?'Grapple — critical failure':'Trip — critical failure'},content:'<p><strong>'+escape(message.actor.name)+'</strong> critically failed '+escape(record.action)+'.</p>'+(record.action==='grapple'?'<p>The target breaks free of this Grapple. Choose its response.</p>':'')+(choices.includes('drop')?'<p>If this action used a weapon, choose that weapon to drop instead.</p><select name="weapon">'+weapons.map(w=>'<option value="'+escape(w.uuid)+'">'+escape(w.name)+'</option>').join('')+'</select>':'')+(choices.includes('drop')&&message.actor.hasCondition('prone')?'<label><input name="remove-prone" type="checkbox">Also remove Prone applied by another automation for this failed action</label>':''),buttons:choices.filter(c=>c!=='grab'||record.target).map(action=>({action,label:labels[action],callback:(_e,_b,dialog)=>({action,weapon:dialog.element.querySelector('[name="weapon"]')?.value,removeProne:!!dialog.element.querySelector('[name="remove-prone"]')?.checked})}))});};let queue=Promise.resolve();const service=new AthleticsReview({choose,commit:fn=>{const task=queue.catch(()=>{}).then(fn);queue=task;return task;}});const active=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;
 Hooks.on('preCreateChatMessage',message=>{const c=message.flags?.pf2e?.context;if(!athleticsAction(message)||reference(message))return;message.updateSource({'flags.pf2e.context.options':[...c.options,'kpa:athletics:'+foundry.utils.randomID()]});});
 const resolve=message=>{if(!active()||!reference(message))return;queue=queue.catch(()=>{}).then(async()=>{await service.resolve(message);}).catch(e=>ui.notifications.error(e.message));return queue;};Hooks.on('createChatMessage',resolve);Hooks.on('updateChatMessage',(message,change)=>{if(Object.hasOwn(change,'rolls'))resolve(message);});
 const correct=installGMRequests({requestFlag:'athleticsCorrection',label:'Athletics',handle:({id,degree},user)=>{
  const message=game.messages.get(id);
  if(!user.isGM||!validDegree(degree)||!message?.rolls?.length||!reference(message))throw Error('Invalid Athletics correction.');
  if(service.pending.size)throw Error('Finish the pending Athletics prompt first.');
  return service.commit(()=>service.resolve(message,degree));
 }});
 Hooks.on('renderChatMessageHTML',(message,html)=>{
  const root=html?.[0]??html;
  if(message.getFlag(ID,'athleticsReview')){root.hidden=true;return;}
  if(!game.user.isGM||!reference(message)||!message.rolls?.length)return;
  degreeCorrection(message,root,{kind:'athletics',label:'Force resolve '+athleticsAction(message)+' critical failure',
   rows:[{name:'Athletics',degree:message.rolls[0].degreeOfSuccess}],apply:([degree])=>correct({id:message.id,degree})});
 });
 const grabIndex=new Map();const index=item=>{const source=item.getFlag?.(ID,'counterGrappler');if(!source||!item.actor)return;const entries=grabIndex.get(source)??new Map();entries.set(item.uuid,{actor:item.actor,id:item.id});grabIndex.set(source,entries);};Hooks.on('createItem',index);Hooks.on('deleteItem',item=>{const key=item.getFlag?.(ID,'counterGrappler'),entries=grabIndex.get(key);if(entries?.delete(item.uuid)&&!entries.size)grabIndex.delete(key);});Hooks.on('ready',()=>{for(const actor of [...game.actors,...(canvas.scene?.tokens??[]).map(t=>t.actor).filter(Boolean)])for(const effect of actor.itemTypes?.effect??[])index(effect);});
 const endGrab=async uuid=>{for(const {actor,id} of [...(grabIndex.get(uuid)?.values()??[])])if(actor.items.has(id))await actor.deleteEmbeddedDocuments('Item',[id]);};
 Hooks.on('updateToken',(token,change)=>{if(grabIndex.size&&active()&&grabIndex.has(token.uuid)&&['x','y','elevation'].some(k=>Object.hasOwn(change,k)))return endGrab(token.uuid);});
 Hooks.on('createChatMessage',async message=>{if(!active()||!message.flags?.pf2e?.context?.options?.includes('action:escape')||message.rolls?.[0]?.degreeOfSuccess<2)return;const actor=message.actor,ids=(actor?.itemTypes?.effect??[]).filter(i=>i.getFlag(ID,'counterGrappler')).map(i=>i.id);if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);});
}
