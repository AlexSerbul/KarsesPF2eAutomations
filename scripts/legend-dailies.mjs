import {MODULE_ID as ID} from './settings.mjs';
import {featFor,CONDITION_CHOICES,effectFor,isEffect,EFFECT_UUID,runtimeEffect} from './legend-policy.mjs';
const BODYGUARD='Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm';
const sourceId=i=>i.sourceId??i._stats?.compendiumSource;
export function bodyguardChargeEffects(actor,guardian){return (actor?.itemTypes?.effect??[]).filter(e=>sourceId(e)===BODYGUARD&&e.system?.context?.origin?.actor===guardian);}
export function bodyguardAllies(actor){
 const list=new Map([...(game.actors??[]),...(canvas.scene?.tokens??[]).map(t=>t.actor).filter(Boolean)].map(a=>[a.uuid,a]));
 return [...list.values()].filter(a=>a.uuid!==actor.uuid&&(actor.isAllyOf?.(a)??a.system?.details?.alliance===actor.system?.details?.alliance)&&a.testUserPermission(game.user,'OBSERVER'));
}
export async function assignBodyguard({actor:uuid,charge},user){
 const actor=await fromUuid(uuid),target=await fromUuid(charge);
 if(!actor?.testUserPermission(user,'OWNER')||!featFor(actor,'bodyguard')||!target||actor.uuid===target.uuid||!(actor.isAllyOf?.(target)??false))throw Error('Choose a valid ally for an owned Bodyguard.');
 const template=await fromUuid(BODYGUARD);if(!template)throw Error('Native Bodyguard effect unavailable.');
 const existing=bodyguardChargeEffects(target,actor.uuid).filter(e=>!e.isExpired);
 // Resolve and validate everything before replacing only this guardian's previous charge.
 const previous=await fromUuid(actor.getFlag(ID,'bodyguardCharge'));
 const actors=new Map([...(game.actors??[]),...(canvas.scene?.tokens??[]).map(t=>t.actor).filter(Boolean),target,...(previous?[previous]:[])].map(a=>[a.uuid,a]));
 for(const other of actors.values()){const ids=bodyguardChargeEffects(other,actor.uuid).filter(e=>other.uuid!==target.uuid||existing[0]?.id!==e.id).map(e=>e.id);if(ids.length)await other.deleteEmbeddedDocuments('Item',ids);}
 const source=actor.getActiveTokens?.(true,true)?.[0];
 const data=runtimeEffect(template,actor,{source});data.system.context.origin.item=featFor(actor,'bodyguard').uuid;
 if(existing[0])await existing[0].update({'system.start':data.system.start,'system.context':data.system.context});
 else await target.createEmbeddedDocuments('Item',[data]);
 await actor.setFlag(ID,'bodyguardCharge',target.uuid);
 return target.name;
}
export async function setEternalChoice(actor,choice,refresh=false){
 if(!actor?.isOwner||!featFor(actor,'eternal-legend-dedication')||!CONDITION_CHOICES.includes(choice))throw Error('Choose Clumsy, Drained or Enfeebled for an owned Eternal Legend.');
 const effect=(actor.itemTypes?.effect??[]).find(e=>isEffect(e,'eternal'));if(effect)return effect.update({['flags.'+ID+'.legendCondition']:choice,...(refresh?{'system.start':{value:game.time.worldTime,initiative:null}}:{})});
 const template=await fromUuid(EFFECT_UUID('eternal'));if(!template)throw Error('Eternal Legend effect unavailable.');
 const data=runtimeEffect(template,actor,{choice});return actor.createEmbeddedDocuments('Item',[data]);
}
export function legendDailies(request){
 return [{key:ID+'.bodyguard',label:'Bodyguard — charge',condition:a=>!!featFor(a,'bodyguard')&&bodyguardAllies(a).length>0,
 rows:a=>[{type:'select',slug:'charge',options:bodyguardAllies(a).map(a=>({value:a.uuid,label:a.name}))}],
 process:async({actor,rows,messages})=>{const name=await request({actor:actor.uuid,charge:rows.charge});messages.add('routine',{label:'Bodyguard',selected:name});}},
 {key:ID+'.eternal-legend',label:'Eternal Legend — chosen condition',condition:a=>!!featFor(a,'eternal-legend-dedication'),
 rows:()=>[{type:'select',slug:'condition',options:CONDITION_CHOICES.map(value=>({value,label:value[0].toUpperCase()+value.slice(1)}))}],
 process:async({actor,rows,messages})=>{await setEternalChoice(actor,rows.condition,true);messages.add('routine',{label:'Eternal Legend',selected:rows.condition});}}];
}
export const nativeDailiesAPI=()=>game.dailies?.api??game.modules.get('pf2e-dailies')?.api;
export function installLegendDailies(request){
 let registered=false;
 Hooks.once('ready',()=>{const api=nativeDailiesAPI();if(api?.registerCustomDailies&&!registered){api.registerCustomDailies(legendDailies(request));registered=true;}});
 return {assign:request,setEternalChoice};
}
