import {chainMethod} from './wrappers.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {FALCON,falconFeat,falconEffects,falconEffectUUID,hasFlySpeed,falconPosition,falconEffectData} from './falcon-policy.mjs';
import {sourceForActor,actionDragData} from './action-shortcuts.mjs';
const wrapped=new WeakSet(),inFlight=new Set(),activations=new Map();
export async function useFalconForActor(actor){
 const source=sourceForActor(actor),actual=source?.actor;
 if(!actual?.isOwner)throw Error('Control a token you own.');
 if(!falconFeat(actual))throw Error('This creature does not have Falcon Swoop.');
 if(!hasFlySpeed(actual))throw Error('Falcon Swoop requires a current fly Speed.');
 if(activations.has(actual.uuid))return activations.get(actual.uuid);
 const task=(async()=>{
  const existing=falconEffects(actual);if(existing.length)return existing[0];
  const template=await fromUuid(falconEffectUUID);if(!template)throw Error('Falcon Swoop effect unavailable; reinstall the module.');
  const data=falconEffectData(template,source);data.flags??={};data.flags[ID]={...data.flags[ID],falconActivatedBy:game.user.id};
  const [effect]=await actual.createEmbeddedDocuments('Item',[data]);
  ui.notifications.info('Falcon Swoop ready: Fly, then make your Strike during the movement.');
  return effect;
 })();
 activations.set(actual.uuid,task);try{return await task;}finally{activations.delete(actual.uuid);}
}
export function wrapFalconStrike(original,actor,item){
 return async function(params={}){
  const effects=falconEffects(actor);
  if(params.getFormula||!effects.length)return original.call(this,params);
  if(inFlight.has(actor.uuid)){ui.notifications.warn('Finish the pending Falcon Swoop Strike first.');return null;}
  if(!hasFlySpeed(actor)){ui.notifications.warn('Falcon Swoop requires a current fly Speed.');return null;}
  inFlight.add(actor.uuid);
  try{
  // The effect remembers the initiating token; another linked token must not supply its elevation.
  const savedToken=effects[0].system.context?.origin?.token;
  const source=savedToken?await fromUuid(savedToken):sourceForActor(actor);
  if(sourceForActor(actor)?.uuid!==source?.uuid){ui.notifications.warn('Control the token that readied Falcon Swoop.');return null;}
  const target=params.target??[...game.user.targets][0];
  const position=falconPosition(source,target,item,actor);
  if(!position.valid){ui.notifications.warn(position.reason);return null;}
  const options=new Set(params.options??[]);options.add('action:falcon-swoop');options.add('self:action:trait:flourish');
  options.delete('falcon-swoop:from-above');if(position.above)options.add('falcon-swoop:from-above');
   const result=await original.call(this,{...params,options:[...options],skipDialog:false});
   // Cancelled dialogs and formula previews do not spend the readied Strike.
   // Native RE removal normally does this; clean only our own surviving instance.
   if(result){const ids=effects.filter(e=>actor.items.has(e.id)).map(e=>e.id);if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);}
   return result;
  }finally{inFlight.delete(actor.uuid);}
 };
}
export function prepareFalconStrikes(actor){
 for(const strike of actor.system?.actions??[])for(const attack of [strike,...(strike.altUsages??[])]){
  const replacements=new Map();
  for(const variant of attack.variants??[]){const fn=variant.roll;if(typeof fn!=='function'||wrapped.has(fn))continue;const next=replacements.get(fn)??wrapFalconStrike(fn,actor,attack.item);wrapped.add(next);variant.roll=next;replacements.set(fn,next);}
  for(const key of ['roll','attack'])if(replacements.has(attack[key]))attack[key]=replacements.get(attack[key]);
 }
}
export function installFalconSwoop(){
 const useForActor=async actor=>{try{return await useFalconForActor(actor);}catch(e){ui.notifications.warn(e.message);return null;}};
 Hooks.once('ready',()=>{
  for(const kind of ['character','npc']){
   const proto=CONFIG.PF2E.Actor.documentClasses[kind]?.prototype;if(!proto)continue;
   chainMethod(proto,'prepareData','CONFIG.PF2E.Actor.documentClasses.'+kind+'.prototype.prepareData',original=>function(...args){const result=original.apply(this,args);prepareFalconStrikes(this);return result;},'WRAPPER');
  }
  for(const actor of game.actors)prepareFalconStrikes(actor);
  for(const token of canvas.scene?.tokens??[])if(token.actor)prepareFalconStrikes(token.actor);
 });
 Hooks.on('renderChatMessageHTML',(message,html)=>{
  const root=html?.[0]??html;
  if(message.author?.id!==game.user.id||message.rolls?.length||!root?.querySelector||root.querySelector('[data-kpa-ready-falcon]'))return;
  const actor=message.actor,feat=actor?.isOwner&&falconFeat(actor);
  if(!feat||!(feat.id&&message.item?.id===feat.id||message.flags?.pf2e?.origin?.uuid===feat.uuid&&feat.uuid))return;
  const button=document.createElement('button');button.type='button';button.dataset.kpaReadyFalcon='';
  button.textContent='Ready Falcon Swoop on myself';
  button.addEventListener('click',()=>useForActor(actor));
  root.querySelector('.message-content')?.append(button);
 });
 Hooks.on('renderSkillsSidebarPF2eHUD',(app,html)=>{
  const root=html?.nodeType===1?html:html?.[0];if(!root||!falconFeat(app.actor)||root.querySelector('[data-kpa-falcon-swoop]'))return;
  const header=root.querySelector('header');if(!header)return;
  const row=document.createElement('div');row.className='item action';row.dataset.kpaFalconSwoop='';row.draggable=true;
  row.innerHTML='<div class="image"><img src="'+FALCON.img+'" alt=""></div><div class="name"><a role="button" tabindex="0">Falcon Swoop <span class="action-glyph">2</span></a></div>';
  row.addEventListener('dragstart',event=>{event.stopPropagation();event.dataTransfer.setData('text/plain',JSON.stringify(actionDragData('falcon-swoop',app.actor)));});
  row.querySelector('img').addEventListener('click',()=>falconFeat(app.actor).sheet.render(true));
  const use=async e=>{e.preventDefault();e.stopPropagation();await useForActor(app.actor);};
  row.querySelector('a').addEventListener('click',use);row.querySelector('a').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))use(e);});header.before(row);
 });
 const module=game.modules.get(ID);module.api={...module.api,falconSwoop:{useForActor}};
}
