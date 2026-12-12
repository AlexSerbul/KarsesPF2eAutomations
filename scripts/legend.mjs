import {MODULE_ID as ID} from './settings.mjs';
import {chainMethod,chainGetter} from './wrappers.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {sourceForActor,actionDragData} from './action-shortcuts.mjs';
import {featFor,grounded,hp,hasImmovable,legendCondition,reducedCondition} from './legend-policy.mjs';
import {installLegendDailies,assignBodyguard} from './legend-dailies.mjs';
import {installLegendProtection,wrapLegendCheck,prepareGroundContact,immovablePatch} from './legend-protection.mjs';
import {OblivionService,installOblivion,oblivionState,wrapOblivionDamage} from './oblivion.mjs';
import {installEyesCounteract} from './eyes-eternity.mjs';
import {legendUseForActor,installLegendHUD,nativeFreeAction,activateEyes,reserveUnstoppable} from './legend-actions.mjs';
export function wrapOblivionDeath(original){return function(){return !!featFor(this,'fight-through-oblivion')&&oblivionState(this).active&&hp(this)===0&&!this.statuses?.has('dead')?false:original.call(this);};}
export function wrapIgnoreTerrain(original){return function(token,segment){const effects=original.call(this,token,segment);return featFor(token.actor,'unstoppable-force')&&hasImmovable(token.actor)?effects.filter(e=>e.name!=='difficulty'||e.difficulty<=1):effects;};}
export function reduceMemoryCondition(item){
 if(!item.inMemoryOnly||item.type!=='condition')return;
 const parent=item.appliedBy??item.actor?.items.get(item.flags?.pf2e?.grantedBy?.id);
 const reduced=parent?.getFlag?.(ID,'eternalGrantedReduction')??parent?.flags?.[ID]?.eternalGrantedReduction;
 if(!reduced?.[item.slug])return;
 item.system.value.value=reducedCondition(item.system.value.value);if(!item.system.value.value)item.active=false;
}
export function installLegend(){
 const activeGM=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;
 const service=new OblivionService(),steps=new Set();let actionQueue=Promise.resolve();
 const actionRequest=installGMRequests({requestFlag:'legendRequest',replyType:'legend-result',label:'Feat action',acknowledgeReply:true,handle:(packet,user)=>{
  const task=actionQueue.catch(()=>{}).then(async()=>{
   if(packet.op==='bodyguard')return assignBodyguard(packet,user);
   const actor=await fromUuid(packet.actor),source=await fromUuid(packet.source);
   const slug=packet.op==='eyes'?'eyes-that-see-eternity':packet.op==='burst'?'unstoppable-force':null;
   if(!slug||!actor?.testUserPermission(user,'OWNER')||source?.actor?.uuid!==actor.uuid||!featFor(actor,slug))throw Error('Invalid feat activation.');
   const result=packet.op==='eyes'?await activateEyes(actor,source):await reserveUnstoppable(actor,source);
   return result?.uuid??null;
  });actionQueue=task;return task;
 }});
 const dailies=installLegendDailies(packet=>actionRequest({...packet,op:'bodyguard'},{timeout:15000}));
 const requestStep=installGMRequests({requestFlag:'legendStepRequest',replyType:'legend-step-result',label:'Immovable Object',handle:async({actor:uuid,key},user)=>{
  const actor=await fromUuid(uuid);if(!actor||!actor.testUserPermission(user,'OWNER')&&!user.isGM||!hasImmovable(actor))throw Error('Invalid Immovable Object Step request');
  const id=actor.uuid+'|'+key;if(steps.has(id))return;steps.add(id);if(steps.size>500)steps.delete(steps.values().next().value);
  const owner=game.users.find(u=>u.active&&!u.isGM&&u.character?.uuid===actor.uuid)??game.users.find(u=>u.active&&!u.isGM&&actor.testUserPermission(u,'OWNER'))??game.users.activeGM;
  await ChatMessage.create({content:'Immovable Object prevented Prone. You may Step as a free action.',whisper:[...new Set([owner.id,...game.users.filter(u=>u.isGM).map(u=>u.id)])],flags:{[ID]:{legendStep:{actor:actor.uuid,user:owner.id,key}}}});
 }});
 const step=(actor,key)=>requestStep({actor:actor.uuid,key}).catch(e=>console.warn(ID+' | Step prompt',e));
 installLegendProtection({step});installOblivion(service,activeGM);installEyesCounteract();
 const use=legendUseForActor({dailies,eyes:(actor,source)=>actionRequest({op:'eyes',actor:actor.uuid,source:source.uuid}),reserveBurst:async(actor,source)=>{const uuid=await actionRequest({op:'burst',actor:actor.uuid,source:source.uuid});return uuid?await fromUuid(uuid):null;}});installLegendHUD(use,actionDragData);
 Hooks.on('createChatMessage',async message=>{
  const offer=message.getFlag(ID,'legendStep');
  if(offer&&message.author?.isGM&&offer.user===game.user.id){const actor=await fromUuid(offer.actor);if(!actor?.isOwner)return;const yes=await foundry.applications.api.DialogV2.confirm({window:{title:'Immovable Object — free Step'},content:'<p>You resisted being knocked prone. Take your free Step?</p>'});if(yes)await nativeFreeAction('step',actor);}
  if(activeGM()){
   const c=message.flags?.pf2e?.context;
   if(c?.options?.includes('kpa:immovable:trip')&&['success','criticalSuccess'].includes(c.unadjustedOutcome)){
    const token=await fromUuid(c.target?.token);if(token?.actor)await step(token.actor,message.id);
   }
  }
 });
 Hooks.once('ready',()=>{
  chainMethod(game.pf2e.Check,'roll','game.pf2e.Check.roll',wrapLegendCheck);
  const classes=CONFIG.PF2E.Actor.documentClasses;
  for(const type of ['character','npc']){
   const proto=classes[type]?.prototype;if(!proto)continue;
   chainGetter(proto,'isDead','CONFIG.PF2E.Actor.documentClasses.'+type+'.prototype.isDead',wrapOblivionDeath);
   chainMethod(proto,'prepareBaseData','CONFIG.PF2E.Actor.documentClasses.'+type+'.prototype.prepareBaseData',original=>function(...args){const result=original.apply(this,args);prepareGroundContact(this);return result;},'WRAPPER');
   chainMethod(proto,'applyDamage','CONFIG.PF2E.Actor.documentClasses.'+type+'.prototype.applyDamage',wrapOblivionDamage);
  }
  const Condition=CONFIG.PF2E.Item.documentClasses.condition;
  if(Condition)chainMethod(Condition.prototype,'prepareBaseData','CONFIG.PF2E.Item.documentClasses.condition.prototype.prepareBaseData',original=>function(...args){const result=original.apply(this,args);reduceMemoryCondition(this);return result;},'WRAPPER');
  const Terrain=CONFIG.RegionBehavior?.dataModels?.modifyMovementCost;
  if(Terrain?.prototype?._getTerrainEffects)chainMethod(Terrain.prototype,'_getTerrainEffects','CONFIG.RegionBehavior.dataModels.modifyMovementCost.prototype._getTerrainEffects',wrapIgnoreTerrain,'WRAPPER');
  const actors=new Map([...game.actors,...(canvas.scene?.tokens??[]).map(t=>t.actor).filter(Boolean)].map(a=>[a.uuid,a]));
  for(const actor of actors.values()){if(activeGM())for(const effect of actor.itemTypes?.effect??[]){const patch=immovablePatch(effect);if(patch)service.enqueue(()=>effect.update(patch));}actor.reset();}
 });
 const module=game.modules.get(ID);module.api={...module.api,legend:{useForActor:use,grounded,preventsForcedMovement:(actor,token)=>grounded(actor,token)}};
}
