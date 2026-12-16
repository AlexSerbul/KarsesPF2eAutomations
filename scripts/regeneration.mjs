import {MODULE_ID as ID} from './settings.mjs';
import {chainMethod} from './wrappers.mjs';
import {REGEN_UUID,regenerationMarker,regenerationRules,regenerationSourceExists,ruleRef,disablingSources,suppressionEnd,suppressionExpired,regenerationSuppressed,actualRegenerationDamage} from './regeneration-policy.mjs';
const applications=new Map(),pending=new WeakMap();
/** Capture only typed, actually applied native damage; a rolled attack is insufficient. */
export function wrapRegenerationDamage(original){return function(params,...args){
 if(!regenerationRules(this).length)return original.call(this,params,...args);
 const run=async()=>{const sources=disablingSources(this,params);if(!sources.length)return original.call(this,params,...args);
  applications.set(this.uuid,{sources,actor:this});try{return await original.call(this,params,...args);}finally{applications.delete(this.uuid);}};
 const job=(pending.get(this)??Promise.resolve()).catch(()=>{}).then(run);pending.set(this,job);return job.finally(()=>{if(pending.get(this)===job)pending.delete(this);});
};}
export function captureRegenerationDamage(message){
 const pf=message.flags?.pf2e,scope=applications.get(pf?.appliedDamage?.uuid);
 if(!scope||pf?.context?.type!=='damage-taken'||pf.appliedDamage.isHealing||!(scope.applied>0||actualRegenerationDamage(message)))return;
 message.updateSource({['flags.'+ID+'.regenerationDamage']:{sources:scope.sources,end:suppressionEnd(scope.actor),applied:scope.applied??null}});
}
/** Native post-IWR/hardness amount also captures damage taken while already at 0 HP. */
export function wrapRegenerationHealth(original){return function(...args){const result=original.apply(this,args),scope=applications.get(this.uuid);if(scope)scope.applied=result?.totalApplied;return result;};}
export class RegenerationService{
 constructor(){this.queue=Promise.resolve();this.actors=new Map();}
 enqueue(fn){const job=this.queue.catch(()=>{}).then(fn);this.queue=job.catch(e=>console.error(ID+' | Regeneration',e));return job;}
 async receive(message){
  const record=message.getFlag?.(ID,'regenerationDamage'),pf=message.flags?.pf2e;
  if(!record||pf?.context?.type!=='damage-taken'||pf.appliedDamage?.isHealing||pf.appliedDamage?.isReverted||!actualRegenerationDamage(message)&&!(record.applied>0))return;
  const actor=await fromUuid(message.flags.pf2e.appliedDamage.uuid);
  if(!actor||!message.author?.isGM&&!actor.testUserPermission?.(message.author,'OWNER'))return;
  const current=regenerationRules(actor).map(ruleRef),entries=record.sources.filter(s=>current.some(r=>r.item===s.item&&r.index===s.index)).map(source=>({message:message.uuid,source,end:record.end})).filter(e=>!suppressionExpired(e.end));
  if(!entries.length)return;
  const markers=(actor.itemTypes?.effect??[]).filter(regenerationMarker),old=markers.flatMap(m=>m.getFlag(ID,'regenerationSuppression')).filter(e=>e.message!==message.uuid&&!suppressionExpired(e.end));
  if(markers.length){await markers[0].setFlag(ID,'regenerationSuppression',[...old,...entries]);if(markers.length>1)await actor.deleteEmbeddedDocuments('Item',markers.slice(1).map(m=>m.id));}
  else{const template=await fromUuid(REGEN_UUID);if(!template)throw Error('Regeneration suppression compendium effect unavailable.');const data=template.toObject();delete data._id;data.flags[ID].regenerationSuppression=entries;await actor.createEmbeddedDocuments('Item',[data]);}
  this.actors.set(actor.uuid,actor);
 }
 async clean(actor,undo){
  for(const marker of (actor.itemTypes?.effect??[]).filter(regenerationMarker)){
   const entries=marker.getFlag(ID,'regenerationSuppression'),kept=entries.filter(e=>e.message!==undo&&!suppressionExpired(e.end)&&regenerationSourceExists(actor,e.source));
   if(!kept.length)await actor.deleteEmbeddedDocuments('Item',[marker.id]);else if(kept.length!==entries.length)await marker.setFlag(ID,'regenerationSuppression',kept);
  }
  if(!(actor.itemTypes?.effect??[]).some(regenerationMarker))this.actors.delete(actor.uuid);
 }
 async undo(message){const uuid=message.flags?.pf2e?.appliedDamage?.uuid;if(!uuid)return;const actor=await fromUuid(uuid);if(actor)await this.clean(actor,message.uuid);}
 async expire(){for(const actor of [...this.actors.values()])await this.clean(actor);}
}
export function wrapRegenerationTurn(original,settled=()=>Promise.resolve()){return async function(...args){await settled();if(this.type==='regeneration'&&regenerationSuppressed(this))return;return original.apply(this,args);};}
export function installRegeneration(){
 const service=new RegenerationService(),authority=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;
 Hooks.on('preCreateChatMessage',captureRegenerationDamage);
 Hooks.on('createChatMessage',message=>{if(authority()&&message.getFlag?.(ID,'regenerationDamage'))return service.enqueue(()=>service.receive(message));});
 Hooks.on('updateChatMessage',(message,change)=>{if(authority()&&message.getFlag?.(ID,'regenerationDamage')&&(change['flags.pf2e.appliedDamage.isReverted']||change.flags?.pf2e?.appliedDamage?.isReverted))return service.enqueue(()=>service.undo(message));});
 for(const hook of ['updateCombat','deleteCombat','updateWorldTime'])Hooks.on(hook,()=>{if(authority()&&service.actors.size)return service.enqueue(()=>service.expire());});
 const restore=()=>{if(!authority())return;for(const actor of [...game.actors,...Array.from(game.scenes??[]).flatMap(s=>Array.from(s.tokens??[]).map(t=>t.actor).filter(Boolean))])if((actor.itemTypes?.effect??[]).some(regenerationMarker))service.actors.set(actor.uuid,actor);return service.enqueue(()=>service.expire());};
 Hooks.on('canvasReady',restore);Hooks.on('updateUser',restore);
 Hooks.once('ready',()=>{
  const classes=CONFIG.PF2E.Actor.documentClasses;for(const kind of ['character','npc','familiar']){const proto=classes[kind]?.prototype;if(proto){chainMethod(proto,'applyDamage','CONFIG.PF2E.Actor.documentClasses.'+kind+'.prototype.applyDamage',wrapRegenerationDamage);chainMethod(proto,'calculateHealthDelta','CONFIG.PF2E.Actor.documentClasses.'+kind+'.prototype.calculateHealthDelta',wrapRegenerationHealth);}}
  const rule=game.pf2e.RuleElements.all.FastHealing;if(rule?.prototype?.onUpdateEncounter)chainMethod(rule.prototype,'onUpdateEncounter','game.pf2e.RuleElements.builtin.FastHealing.prototype.onUpdateEncounter',original=>wrapRegenerationTurn(original,()=>service.queue));
  return restore();
 });
}
