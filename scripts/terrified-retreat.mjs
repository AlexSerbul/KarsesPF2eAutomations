import {degreeCorrection,validDegree} from './corrections.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {FearService} from './fear-actions.mjs';
import {escapeHTML as escape} from './ui.mjs';
const feat=actor=>(actor?.itemTypes?.feat??[]).some(i=>i.slug==='terrified-retreat'||String(i.sourceId??i._stats?.compendiumSource??'').endsWith('.dc8X2Mbtwq6kGp7F'));
export const retreatEligible=(source,target,degree)=>feat(source)&&degree===3&&Number.isFinite(source.level)&&Number.isFinite(target.level)&&source.level>target.level;
const ref=message=>(message.flags?.pf2e?.context?.options??[]).find(o=>o.startsWith('kpa:retreat:'))?.slice('kpa:retreat:'.length);
export class RetreatService{
 constructor({effects=new FearService()}={}){this.effects=effects;}
 async resolve(message,override){const context=message.flags?.pf2e?.context,key=ref(message);if(!key||!context.options.includes('action:demoralize'))return;
  if(!context.target?.token&&!context.target?.actor)return;
  const source=message.actor,targetDoc=await fromUuid(context.target?.token??context.target?.actor),target=targetDoc?.actor??targetDoc;
  if(!source||!target||!feat(source)||!message.author?.isGM&&!source.testUserPermission(message.author,'OWNER'))return;
  const degree=override??message.rolls?.[0]?.degreeOfSuccess;if(!Number.isInteger(degree))return;
  let store=game.messages.find(m=>m.getFlag(ID,'retreatKey')===key),record=store?.getFlag(ID,'transaction');
  if(!store){record={id:null,action:'terrified-retreat',mutations:[],source:source.uuid,target:target.uuid,sourceLevel:source.level,targetLevel:target.level};store=await ChatMessage.create({content:'Terrified Retreat resolution',blind:true,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flags:{[ID]:{retreatKey:key,transaction:record}}});record.id=store.id;}
  record=structuredClone(record);if(record.message===message.id&&override===undefined)return;
  if(override!==undefined&&record.message&&record.message!==message.id)throw Error('Use the latest Demoralize roll.');
  if(record.source!==source.uuid||record.target!==target.uuid)throw Error('The Demoralize target has changed.');await this.effects.rollback(record);
  const eligible=retreatEligible({itemTypes:source.itemTypes,level:record.sourceLevel},{level:record.targetLevel},degree);
  if(eligible)await this.effects.apply(record,{actor:source},{actor:target},{timed:'fleeing'});
  record.degree=degree;record.message=message.id;await store.setFlag(ID,'transaction',record);
  const result='<section class="kpa-retreat-result"><strong>Terrified Retreat</strong>: '+escape(target.name??targetDoc.name)+' — '+(eligible?'Fleeing 1 round':'Not applied')+'.</section>';
  await message.update({flavor:(message.flavor??'').replace(/<section class="kpa-retreat-result">[\s\S]*?<\/section>/g,'')+result});
 }
}
export function installRetreat(){let queue=Promise.resolve();const service=new RetreatService();
 const request=installGMRequests({requestFlag:'retreatCorrection',label:'Terrified Retreat',handle:({id,degree},user)=>{
  if(!user.isGM||!validDegree(degree))throw Error('GM correction required.');
  const message=game.messages.get(id);
  if(!message?.rolls?.length||!ref(message))throw Error('Use the Demoralize card.');
  return queue=queue.catch(()=>{}).then(()=>service.resolve(message,degree));
 }});
 Hooks.on('renderChatMessageHTML',(message,html)=>{
  if(!game.user.isGM||!ref(message)||!message.rolls?.length)return;
  degreeCorrection(message,html,{kind:'retreat',label:'Force apply Terrified Retreat',rows:[{name:'Demoralize',degree:message.rolls[0].degreeOfSuccess}],
   apply:([degree])=>request({id:message.id,degree})});
 });
 Hooks.on('preCreateChatMessage',message=>{const context=message.flags?.pf2e?.context;if(!context?.options?.includes('action:demoralize')||!feat(message.actor)||ref(message))return;message.updateSource({'flags.pf2e.context.options':[...context.options,'kpa:retreat:'+foundry.utils.randomID()]});});
 Hooks.on('createChatMessage',message=>{if(!game.user.isGM||game.users.activeGM?.id!==game.user.id||!ref(message))return;queue=queue.catch(()=>{}).then(()=>service.resolve(message)).catch(e=>ui.notifications.error(e.message));return queue;});
}
