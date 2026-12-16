import {MODULE_ID as ID} from './settings.mjs';
import {featFor,effectFor,EFFECT_UUID,runtimeEffect,hasImmovable,isEffect,grounded} from './legend-policy.mjs';
import {sourceForActor} from './action-shortcuts.mjs';
import {escapeHTML as escape} from './ui.mjs';
export const LEGEND_ACTIONS={
 'bodyguard':{name:'Bodyguard — change charge',cost:null,img:'icons/svg/shield.svg'},
 'eternal-legend-dedication':{name:'Eternal Legend — change condition',cost:1,img:'icons/svg/upgrade.svg'},
 'immovable-object':{name:'Immovable Object',cost:1,img:'icons/svg/anchor.svg'},
 'eyes-that-see-eternity':{name:'Eyes That See Eternity',cost:1,img:'icons/svg/eye.svg'},
 'unstoppable-force':{name:'Unstoppable Force',cost:0,img:'icons/svg/explosion.svg'}
};
const busy=new Map();
export async function nativeFreeAction(slug,actor){const native=game.pf2e.actions.get(slug);if(!native)throw Error('Native '+slug+' action unavailable.');return new native.constructor({cost:'free',description:native.description,name:native.name,section:'basic',slug,traits:['move']}).use({actors:[actor]});}
export async function applyLegendEffect(actor,key,{source,choice}={}){
 const active=effectFor(actor,key);if(active)return active;
 const template=await fromUuid(EFFECT_UUID(key));if(!template)throw Error('Automation effect unavailable; reinstall the module.');
 const old=(actor.itemTypes?.effect??[]).filter(e=>isEffect(e,key));if(old.length)await actor.deleteEmbeddedDocuments('Item',old.map(e=>e.id));
 const [effect]=await actor.createEmbeddedDocuments('Item',[runtimeEffect(template,actor,{source,choice})]);return effect;
}
export async function activateEyes(actor,source,initiator=game.user?.id){
 if(effectFor(actor,'eyes'))return effectFor(actor,'eyes');
 const points=actor.system.resources.mythicPoints.value;if(!(points>0))throw Error('Eyes That See Eternity requires a Mythic Point.');
 // Resolve the compendium before spending the resource.
 if(!await fromUuid(EFFECT_UUID('eyes')))throw Error('Eyes That See Eternity effect unavailable.');
 await actor.update({'system.resources.mythicPoints.value':points-1});
 let effect;
 try{effect=await applyLegendEffect(actor,'eyes',{source});}
 catch(error){if(actor.system.resources.mythicPoints.value===points-1)await actor.update({'system.resources.mythicPoints.value':points});throw error;}
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:'<p>Eyes That See Eternity — Truesight and mythic Perception for 1 minute.</p>',flags:{[ID]:{eyesActor:actor.uuid,eyesInitiator:initiator}}});
 return effect;
}
export async function reserveUnstoppable(actor,source){
 if(!hasImmovable(actor))throw Error('Enter Immovable Object before using Unstoppable Force.');
 if(effectFor(actor,'cooldown'))throw Error('Unstoppable Force is on its 10-minute cooldown.');
 const cooldown=await applyLegendEffect(actor,'cooldown',{source});
 const stances=(actor.itemTypes?.effect??[]).filter(e=>!e.isExpired&&(isEffect(e,'stance')||String(e.sourceId??e._stats?.compendiumSource??'').endsWith('.sgRIIdKNXbBAv4dk')||['stance-immovable-object','immovable-object'].includes(e.slug??e.system?.slug)));
 try{await actor.deleteEmbeddedDocuments('Item',stances.map(e=>e.id));}catch(error){await actor.deleteEmbeddedDocuments('Item',[cooldown.id]);throw error;}
 return cooldown;
}
export async function activateUnstoppable(actor,source,{reserve=reserveUnstoppable}={}){
 if(!hasImmovable(actor))throw Error('Enter Immovable Object before using Unstoppable Force.');
 if(effectFor(actor,'cooldown'))throw Error('Unstoppable Force is on its 10-minute cooldown.');
 const ready=await foundry.applications.api.DialogV2.confirm({window:{title:'Unstoppable Force'},content:'<p>Dismiss Immovable Object and Stride as a free action? After moving, use the eruption prompt.</p>'});
 if(!ready)return;
 const cooldown=await reserve(actor,source);
 await nativeFreeAction('stride',actor);
 const finish=await foundry.applications.api.DialogV2.wait({window:{title:'Unstoppable Force — Stride'},modal:false,rejectClose:false,content:'<p>Move your token for the free Stride, then erupt from its final position. Every creature in the 20-foot emanation is affected.</p>',buttons:[{action:'erupt',label:'Finish Stride and erupt',callback:()=>true}]});
 if(!finish)return cooldown; // Dismissing the stance has spent this activation.
 await featFor(actor,'unstoppable-force').toMessage();
 return cooldown;
}
export function legendUseForActor({dailies,eyes=activateEyes,reserveBurst=reserveUnstoppable}){
 return async function useForActor(action,actor){
  const source=sourceForActor(actor);actor=source?.actor;
  if(!actor?.isOwner||!featFor(actor,action))throw Error('Control an owned creature with this feat.');
  if(busy.has(actor.uuid))return busy.get(actor.uuid);
  const task=(async()=>{
   if(action==='eyes-that-see-eternity')return eyes(actor,source);
   if(action==='unstoppable-force')return activateUnstoppable(actor,source,{reserve:reserveBurst});
   if(action==='immovable-object'){const existing=(actor.itemTypes?.effect??[]).filter(e=>!e.isExpired&&(isEffect(e,'stance')||String(e.sourceId??e._stats?.compendiumSource??'').endsWith('.sgRIIdKNXbBAv4dk')));if(existing.length)return actor.deleteEmbeddedDocuments('Item',existing.map(e=>e.id));return applyLegendEffect(actor,'stance',{source});}
   if(action==='eternal-legend-dedication'){
    const choice=await foundry.applications.api.DialogV2.wait({window:{title:'Eternal Legend — chosen condition'},rejectClose:false,content:'<p>Change your chosen condition (one concentrate action).</p>',buttons:['clumsy','drained','enfeebled'].map(value=>({action:value,label:value[0].toUpperCase()+value.slice(1),callback:()=>value}))});
    if(choice)return dailies.setEternalChoice(actor,choice);return;
   }
   if(action==='bodyguard'){
    const {bodyguardAllies}=await import('./legend-dailies.mjs');const choices=bodyguardAllies(actor);if(!choices.length)throw Error('Add another member to the active PF2e party before choosing a Bodyguard charge.');
    const charge=await foundry.applications.api.DialogV2.wait({window:{title:'Bodyguard — change charge'},rejectClose:false,content:'<p>Changing your charge takes 10 minutes.</p><select name="charge">'+choices.map(a=>'<option value="'+escape(a.uuid)+'">'+escape(a.name)+'</option>').join('')+'</select>',buttons:[{action:'choose',label:'Choose charge',callback:(_e,_b,d)=>d.element.querySelector('[name=charge]').value}]});
    if(charge)return dailies.assign({actor:actor.uuid,charge});return;
   }
  })();busy.set(actor.uuid,task);try{return await task;}finally{busy.delete(actor.uuid);}
 };
}
export function installLegendHUD(use,dragData){
 Hooks.on('renderSkillsSidebarPF2eHUD',(app,html)=>{
  const root=html?.nodeType===1?html:html?.[0];if(!root)return;const header=root.querySelector('header');if(!header)return;
  for(const [action,config] of Object.entries(LEGEND_ACTIONS)){
   const feat=featFor(app.actor,action);if(!feat||root.querySelector('[data-kpa-legend="'+action+'"]'))continue;
   const row=document.createElement('div');row.className='item action';row.dataset.kpaLegend=action;row.draggable=true;
   row.innerHTML='<div class="image"><img src="'+escape(config.img)+'" alt=""></div><div class="name"><a role="button" tabindex="0">'+escape(config.name)+(config.cost===null?'':config.cost===0?' <span class="action-glyph">F</span>':' <span class="action-glyph">1</span>')+'</a></div>';
   row.addEventListener('dragstart',e=>{e.stopPropagation();e.dataTransfer.setData('text/plain',JSON.stringify(dragData(action,app.actor)));});
   const activate=e=>{e.preventDefault();e.stopPropagation();use(action,app.actor).catch(err=>ui.notifications.warn(err.message));};
   row.querySelector('a').addEventListener('click',activate);row.querySelector('a').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))activate(e);});
   row.querySelector('img').addEventListener('click',()=>feat.sheet.render(true));header.before(row);
  }
 });
}
