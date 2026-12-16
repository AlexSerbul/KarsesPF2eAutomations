import {rollOwner,sendPrompt} from './owner-prompts.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {featFor,effectFor,EFFECT_UUID,runtimeEffect,hp,conditionValue} from './legend-policy.mjs';
import {updateValue,writeValue} from './legend-protection.mjs';
import {chainMethod} from './wrappers.mjs';
export const oblivionDrop=(actor,change)=>hp(actor)>0&&updateValue(change,'system.attributes.hp.value')===0&&!!featFor(actor,'fight-through-oblivion')&&!actor.hasCondition?.('dying');
export const oblivionState=actor=>actor?.getFlag?.(ID,'oblivion')??{};
export function prepareOblivionHP(actor,change,options={}){
 if(options.damageUndo||options.kpaOblivionHealing)return;
 const next=updateValue(change,'system.attributes.hp.value');if(!Number.isFinite(next))return;
 const state=oblivionState(actor);
 if(state.active&&hp(actor)===0&&next>0){writeValue(change,'system.attributes.hp.value',0);return;}
 if(oblivionDrop(actor,change)){
  writeValue(change,'flags.'+ID+'.oblivion',{active:true,generation:foundry.utils.randomID(),wounded:conditionValue(actor,'wounded'),turn:null,existingConditions:(actor.itemTypes?.condition??[]).map(c=>c.id)});
 }
}
export function oblivionStrikeDamage(message){
 const f=message.flags?.pf2e,a=f?.appliedDamage;
 return !!a&&!a.isHealing&&f.context?.type==='damage-taken'&&(f.context.options??[]).includes('action:strike')&&a.updates?.some(u=>['system.attributes.hp.value','system.attributes.hp.temp'].includes(u.path)&&u.value>0);
}
export async function rollOblivionHealing(plan,actor){
 const state=oblivionState(actor);
 if(!state.active||state.generation!==plan.generation||!actor.isOwner||hp(actor)!==0)return;
 const confirmed=await foundry.applications.api.DialogV2.confirm({window:{title:'Fight Through Oblivion'},content:'<p>Roll 4d8 + 30 healing for '+actor.name.replaceAll('&','&amp;').replaceAll('<','&lt;')+'?</p>'});
 if(!confirmed)return;
 const roll=await new Roll('4d8+30').evaluate();
 return roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:'Fight Through Oblivion — healing',
   flags:{[ID]:{healingReply:{actor:actor.uuid,ticket:plan.ticket}}}});
}
export class OblivionService {
 constructor(){this.queue=Promise.resolve();}
 enqueue(task){const next=this.queue.catch(()=>{}).then(task);this.queue=next.catch(e=>console.error(ID+' | Fight Through Oblivion',e));return next;}
 async synchronize(actor){
  let state=oblivionState(actor);const effect=effectFor(actor,'oblivion');
  if(state.active&&!featFor(actor,'fight-through-oblivion')){await actor.setFlag(ID,'oblivion',{...state,active:false});state=oblivionState(actor);}
  if(state.active&&hp(actor)===0&&!effect){const template=await fromUuid(EFFECT_UUID('oblivion'));if(!template)throw Error('Fight Through Oblivion effect unavailable');await actor.createEmbeddedDocuments('Item',[runtimeEffect(template,actor)]);}
  if(effect&&(effect.system.rules??[]).some(r=>r.key==='Immunity'&&r.type==='all-damage'))await effect.update({'system.rules':[]});
  if(state.active&&hp(actor)>0){await actor.setFlag(ID,'oblivion',{...state,active:false});}
  if((!oblivionState(actor).active||hp(actor)>0)&&effect)await actor.deleteEmbeddedDocuments('Item',[effect.id]);
 }
 async endTurn(actor,key){
  const state=oblivionState(actor);if(!state.active||hp(actor)!==0||state.turn===key)return;
  const wounded=conditionValue(actor,'wounded')+1;
  await actor.setFlag(ID,'oblivion',{...state,turn:key,wounded,active:wounded<4});
  if(wounded<4){const current=actor.getCondition('wounded');if(current)await current.update({'system.value.value':wounded});else await actor.increaseCondition('wounded',{value:wounded});return;}
  const effect=effectFor(actor,'oblivion');if(effect)await actor.deleteEmbeddedDocuments('Item',[effect.id]);
  for(const c of [...(actor.itemTypes?.condition??[])].filter(c=>c.slug==='wounded'))await actor.deleteEmbeddedDocuments('Item',[c.id]);
  await actor.increaseCondition('unconscious');await actor.increaseCondition('dying',{value:1});
 }
 async damage(message){
  if(!oblivionStrikeDamage(message))return;
  const origin=message.flags.pf2e.origin,actor=await fromUuid(origin?.actor),target=await fromUuid(message.flags.pf2e.appliedDamage.uuid),item=await fromUuid(origin?.uuid);
  if(message.flags.pf2e.appliedDamage.isReverted||!actor||!featFor(actor,'fight-through-oblivion')||!target||!item?.isOfType?.('weapon','melee')||!actor.isEnemyOf?.(target)||!oblivionState(actor).active||hp(actor)!==0||message.getFlag(ID,'oblivionResolved'))return;
  return this.healAfterStrike(actor,message);
 }
 async forceStrike({message:id,damage},user){
  if(!user?.isGM||damage!==true)throw Error('A GM must confirm that this Strike damaged a foe.');
  const message=game.messages.get(id),context=message?.flags?.pf2e?.context,origin=message?.flags?.pf2e?.origin;
  if(context?.type!=='attack-roll'||!context.options?.includes('action:strike'))throw Error('Use a native Strike attack card.');
  const actor=message.actor??await fromUuid(origin?.actor),target=await fromUuid(context.target?.actor),item=await fromUuid(origin?.uuid);
  if(!actor||!target||!featFor(actor,'fight-through-oblivion')||!actor.isEnemyOf?.(target)||!item?.isOfType?.('weapon','melee')||!oblivionState(actor).active||hp(actor)!==0||message.getFlag(ID,'oblivionResolved'))throw Error('Fight Through Oblivion is unavailable for this Strike.');
  await message.setFlag(ID,'oblivionForced',user.id);return this.healAfterStrike(actor,message);
 }
 async healAfterStrike(actor,message){
  const state=oblivionState(actor);
  const attacker=message.flags?.pf2e?.context?.options?.find(o=>o.startsWith('kpa:oblivion-user:'))?.slice('kpa:oblivion-user:'.length);
  const owner=this.routeHealing&&rollOwner(actor,attacker??message.author?.id);
  if(owner){
   if(state.healingPrompt?.generation===state.generation&&state.healingPrompt?.user===owner.id&&!message.getFlag(ID,'oblivionForced'))return;
   const plan={ticket:foundry.utils.randomID(),generation:state.generation,user:owner.id,source:message.id};
   await actor.setFlag(ID,'oblivion',{...state,healingPrompt:plan});
   try{await sendPrompt(owner,actor,'healing',plan);}
   catch(error){await actor.setFlag(ID,'oblivion',{...state,healingPrompt:null});throw error;}
   return;
  }
  await message.setFlag(ID,'oblivionResolved',true);
  const generation=oblivionState(actor).generation,roll=await new Roll('4d8+30').evaluate();
  await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:'Fight Through Oblivion — healing'});
  return this.finishHealing(actor,message,generation,roll);
 }
 async receiveHealing(reply){
  const data=reply.getFlag(ID,'healingReply'),actor=await fromUuid(data.actor);
  if(!actor||!reply.author||!actor.testUserPermission(reply.author,'OWNER'))return;
  const state=oblivionState(actor),plan=state.healingPrompt,roll=reply.rolls?.[0];
  if(!state.active||hp(actor)!==0||!plan||plan.user!==reply.author.id||plan.ticket!==data.ticket||
    state.generation!==plan.generation||roll?.formula?.replaceAll(' ','')!=='4d8+30'||
    !Number.isInteger(roll.total)||roll.total<34||roll.total>62)return;
  const source=game.messages.get(plan.source);
  if(!source||source.flags?.pf2e?.appliedDamage?.isReverted||source.getFlag(ID,'oblivionResolved'))return;
  await source.setFlag(ID,'oblivionResolved',true);
  return this.finishHealing(actor,source,plan.generation,roll);
 }
 async finishHealing(actor,message,generation,roll){
  // The serial GM queue and generation guard make multiple damage buttons/targets heal once.
  if(!oblivionState(actor).active||oblivionState(actor).generation!==generation)return;
  const state=oblivionState(actor);await actor.setFlag(ID,'oblivion',{...state,active:false,healingPrompt:null,healingMessage:message.id});
  const effect=effectFor(actor,'oblivion');if(effect)await actor.deleteEmbeddedDocuments('Item',[effect.id]);
  const token=actor.getActiveTokens?.(true,true)?.[0];
  if(token)await actor.applyDamage({damage:-roll.total,token,kpaOblivionHealing:true});
  else await actor.update({'system.attributes.hp.value':Math.min(actor.hitPoints.max,roll.total)},{kpaOblivionHealing:true});
 }
}
export function installOblivion(service,activeGM){
 service.routeHealing=true;
 Hooks.on('preCreateChatMessage',message=>{
  const c=message.flags?.pf2e?.context;
  if(!['damage-roll','attack-roll'].includes(c?.type)||!c.options?.includes('action:strike')||
    !message.actor||!oblivionState(message.actor).active||c.options.some(o=>o.startsWith('kpa:oblivion-user:')))return;
  message.updateSource({'flags.pf2e.context.options':[...c.options,'kpa:oblivion-user:'+game.user.id]});
 });
 Hooks.on('createChatMessage',message=>{
  if(activeGM()&&message.getFlag(ID,'healingReply'))return service.enqueue(()=>service.receiveHealing(message));
 });
 Hooks.on('preUpdateActor',prepareOblivionHP);
 Hooks.on('updateActor',(actor,change)=>{if(activeGM()&&(updateValue(change,'flags.'+ID+'.oblivion')!==undefined||updateValue(change,'system.attributes.hp.value')!==undefined))return service.enqueue(()=>service.synchronize(actor));});
 Hooks.on('createChatMessage',message=>{if(activeGM()&&oblivionStrikeDamage(message))return service.enqueue(()=>service.damage(message));});
 Hooks.on('updateCombat',(combat,change)=>{
  if(!activeGM()||!['round','turn'].some(k=>Object.hasOwn(change,k)))return;
  const previous=combat.previous;if(previous?.combatantId){const c=combat.combatants.get(previous.combatantId);if(c?.actor)return service.enqueue(()=>service.endTurn(c.actor,combat.id+':'+previous.round+':'+previous.turn));}
 });
 Hooks.on('deleteItem',item=>{if(activeGM()&&item.actor&&item.getFlag?.(ID,'legendEffect')==='oblivion'&&oblivionState(item.actor).active)return service.enqueue(()=>item.actor.setFlag(ID,'oblivion',{...oblivionState(item.actor),active:false,manuallyEnded:true}));if(activeGM()&&item.actor&&item.type==='feat'&&(item.slug==='fight-through-oblivion'||String(item.sourceId??'').endsWith('.fwdnRUW6TVwjiAoq')))return service.enqueue(()=>service.synchronize(item.actor));});
 Hooks.once('ready',()=>{installWorkbenchOblivion();if(activeGM())for(const actor of game.actors)if(oblivionState(actor).active)service.enqueue(()=>service.synchronize(actor));});
}
export function wrapOblivionDamage(original){
 return async function(args){
  const amount=typeof args?.damage==='number'?args.damage:args?.damage?.total;
  if(featFor(this,'fight-through-oblivion')&&oblivionState(this).active&&hp(this)===0&&!args?.kpaOblivionHealing&&Number.isFinite(amount)&&amount!==0){ui.notifications.info(amount<0?'Fight Through Oblivion prevents this healing.':'Fight Through Oblivion grants damage immunity.');return this;}
  return original.call(this,args);
 };
}
/** Workbench 6.28's HP hook has no feat opt-out. Skip only that known hook for a protected drop. */
export function wrapWorkbenchZeroHP(original){return function(actor,change,...args){
 const next=updateValue(change,'system.attributes.hp.value');
 if(oblivionDrop(actor,change)||next===0&&hp(actor)===0&&oblivionState(actor).active&&featFor(actor,'fight-through-oblivion'))return;
 return original.call(this,actor,change,...args);
};}
const workbenchAdapters=new WeakSet(),workbenchHooks=new WeakMap();
function adaptedWorkbenchHook(fn){
 if(typeof fn!=='function'||workbenchAdapters.has(fn))return fn;
 if(workbenchHooks.has(fn))return workbenchHooks.get(fn);
 const source=Function.prototype.toString.call(fn);
 if(!source.includes('autoGainDyingAtZeroHP')||!source.includes('npcMystifyAllPhysicalMagicalItems'))return fn;
 const wrapped=wrapWorkbenchZeroHP(fn);workbenchAdapters.add(wrapped);workbenchHooks.set(fn,wrapped);return wrapped;
}
export const wrapWorkbenchHookOn=original=>function(hook,fn,...args){return original.call(this,hook,hook==='preUpdateActor'?adaptedWorkbenchHook(fn):fn,...args);};
export const wrapWorkbenchHookOff=original=>function(hook,fn,...args){return original.call(this,hook,hook==='preUpdateActor'&&typeof fn==='function'?(workbenchHooks.get(fn)??fn):fn,...args);};
export function installWorkbenchOblivion(){
 if(!game.modules?.get('xdy-pf2e-workbench')?.active)return;
 // Keep Workbench's settings-driven on/off calls paired with the same callback.
 chainMethod(Hooks,'on','Hooks.on',wrapWorkbenchHookOn,'WRAPPER');
 chainMethod(Hooks,'off','Hooks.off',wrapWorkbenchHookOff,'WRAPPER');
 // Preserve every other hook and all ordinary Workbench dying/healing behavior.
 for(const entry of [...(Hooks.events?.preUpdateActor??[])]){
  const fn=entry.fn,wrapped=adaptedWorkbenchHook(fn);if(wrapped===fn||entry.id===undefined)continue;
  Hooks.off('preUpdateActor',entry.id);Hooks.on('preUpdateActor',wrapped);
 }
}
