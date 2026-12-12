import {MODULE_ID as ID} from './settings.mjs';
import {escapeHTML} from './ui.mjs';
import {featFor,CONDITION_CHOICES,effectFor,isEffect,EFFECT_UUID,runtimeEffect} from './legend-policy.mjs';
const BODYGUARD='Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm';
const sourceId=i=>i.sourceId??i._stats?.compendiumSource;
export function bodyguardChargeEffects(actor,guardian){return (actor?.itemTypes?.effect??[]).filter(e=>sourceId(e)===BODYGUARD&&e.system?.context?.origin?.actor===guardian);}
export function bodyguardAllies(actor){
 if(!actor)return [];
 const members=game.actors?.party?.members??[];
 return [...new Map(Array.from(members).filter(member=>member?.uuid&&member.uuid!==actor?.uuid&&member.id!==actor?.id&&(actor.isAllyOf?.(member)??true)).map(member=>[member.uuid,member])).values()];
}

export async function assignBodyguard({actor:uuid,charge},user){
 const actor=await fromUuid(uuid),target=await fromUuid(charge);
 if(!actor?.testUserPermission(user,'OWNER')||!featFor(actor,'bodyguard')||!target||!bodyguardAllies(actor).some(member=>member.uuid===target.uuid))throw Error('Choose another member of the active party for an owned Bodyguard.');
 const template=await fromUuid(BODYGUARD);if(!template)throw Error('Native Bodyguard effect unavailable.');
 const existing=bodyguardChargeEffects(target,actor.uuid).filter(e=>!e.isExpired);
 // Create/refresh the valid new charge before removing the old one. Failed creation must not erase protection.
 const previous=await fromUuid(actor.getFlag(ID,'bodyguardCharge'));
 const source=actor.getActiveTokens?.(true,true)?.[0];
 const data=runtimeEffect(template,actor,{source});data.system.context.origin.item=featFor(actor,'bodyguard').uuid;
 let effect=existing[0];
 if(effect)await effect.update({'system.start':data.system.start,'system.context':data.system.context});
 else [effect]=await target.createEmbeddedDocuments('Item',[data]);
 if(!effect)throw Error('The Bodyguard charge effect could not be created.');
 const actors=new Map([...(game.actors??[]),...(canvas.scene?.tokens??[]).map(t=>t.actor).filter(Boolean),target,...(previous?[previous]:[])].map(a=>[a.uuid,a]));
 for(const other of actors.values()){const ids=bodyguardChargeEffects(other,actor.uuid).filter(e=>other.uuid!==target.uuid||effect.id!==e.id).map(e=>e.id);if(ids.length)await other.deleteEmbeddedDocuments('Item',ids);}
 await actor.setFlag(ID,'bodyguardCharge',target.uuid);
 return target.name;
}
export async function setEternalChoice(actor,choice,refresh=false){
 if(!actor?.isOwner||!featFor(actor,'eternal-legend-dedication')||!CONDITION_CHOICES.includes(choice))throw Error('Choose Clumsy, Drained or Enfeebled for an owned Eternal Legend.');
 const effect=(actor.itemTypes?.effect??[]).find(e=>isEffect(e,'eternal'));if(effect)return effect.update({['flags.'+ID+'.legendCondition']:choice,...(refresh?{'system.start':{value:game.time.worldTime,initiative:null}}:{})});
 const template=await fromUuid(EFFECT_UUID('eternal'));if(!template)throw Error('Eternal Legend effect unavailable.');
 const data=runtimeEffect(template,actor,{choice});return actor.createEmbeddedDocuments('Item',[data]);
}
/** Dailies does not catch rejected async process callbacks: report a failed routine and settle it. */
export async function processLegendDaily(label,messages,task,{timeout=15000}={}){
 let timer;
 try{return await Promise.race([Promise.resolve().then(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Could not confirm preparation; check the GM connection and try again.')),timeout);})]);}catch(error){
  const text=label+' preparation failed: '+(error?.message??String(error));
  ui.notifications.error(text);console.error(ID+' | '+label+' daily',error);
  messages.addRaw?.('<p>'+escapeHTML(text)+'</p>');
 }finally{clearTimeout(timer);}
}
export function bodyguardRow(actor){
 const previous=actor.getFlag?.(ID,'bodyguardCharge'),members=bodyguardAllies(actor);
 const ordered=[...members.filter(a=>a.uuid===previous),...members.filter(a=>a.uuid!==previous)];
 return {type:'select',slug:'charge',label:'Charge',save:true,options:ordered.map(a=>({value:a.uuid,label:a.name}))};
}
/** Native Dailies restores saved rows itself; use the canonical last successful charge for out-of-menu changes too. */
export function restoreBodyguardSelection(app,html){
 const actor=app.actor,previous=actor?.getFlag?.(ID,'bodyguardCharge'),root=html?.querySelectorAll?html:html?.[0];
 if(!root||!bodyguardAllies(actor).some(a=>a.uuid===previous))return;
 for(const select of root.querySelectorAll('select[data-row="charge"]'))if(select.dataset.daily===ID+'.bodyguard'||select.dataset.daily?.endsWith('.'+ID+'.bodyguard')){
  if(Array.from(select.options).some(o=>o.value===previous))select.value=previous;
 }
}
export function legendDailies(request){
 return [{key:ID+'.bodyguard',label:'Bodyguard — charge',condition:a=>!!featFor(a,'bodyguard')&&bodyguardAllies(a).length>0,
 rows:a=>[bodyguardRow(a)],
 process:({actor,rows,messages})=>processLegendDaily('Bodyguard',messages,async()=>{if(!bodyguardAllies(actor).some(a=>a.uuid===rows.charge))throw Error('Choose another member of the active party.');const name=await request({actor:actor.uuid,charge:rows.charge});messages.add('routine',{label:'Bodyguard',selected:escapeHTML(name)});})},
 {key:ID+'.eternal-legend',label:'Eternal Legend — chosen condition',condition:a=>!!featFor(a,'eternal-legend-dedication'),
 rows:()=>[{type:'select',slug:'condition',options:CONDITION_CHOICES.map(value=>({value,label:value[0].toUpperCase()+value.slice(1)}))}],
 process:({actor,rows,messages})=>processLegendDaily('Eternal Legend',messages,async()=>{await setEternalChoice(actor,rows.condition,true);messages.add('routine',{label:'Eternal Legend',selected:rows.condition});})}];
}
export const nativeDailiesAPI=()=>game.dailies?.api??game.modules.get('pf2e-dailies')?.api;
export function installLegendDailies(request){
 let registered=false;
 Hooks.on('renderDailyInterface',restoreBodyguardSelection);
 Hooks.once('ready',()=>{const api=nativeDailiesAPI();if(api?.registerCustomDailies&&!registered){api.registerCustomDailies(legendDailies(request));registered=true;}});
 return {assign:request,setEternalChoice};
}
