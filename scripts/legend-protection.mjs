import {MODULE_ID as ID} from './settings.mjs';
import {featFor,legendCondition,grounded,hasImmovable,makeLegendEffect,chosenConditionSource,reducedCondition} from './legend-policy.mjs';
export const updateValue=(change,path)=>Object.hasOwn(change,path)?change[path]:path.split('.').reduce((v,k)=>v?.[k],change);
export function writeValue(change,path,value){if(Object.hasOwn(change,path)){change[path]=value;return;}const bits=path.split('.');let at=change;for(const bit of bits.slice(0,-1))at=at[bit]??={};at[bits.at(-1)]=value;}
const actorOf=context=>context.actor??(context.origin?.self?context.origin.actor:context.target?.self?context.target.actor:context.origin?.actor);
export function wrapLegendCheck(original){
 return function(check,context={},...args){
  const options=new Set(context.options??[]),actor=actorOf(context);let adjustments=[...(context.dosAdjustments??[])];
  if(context.type==='saving-throw'&&featFor(actor,'eternal-legend-dedication')){
   const chosen=legendCondition(actor),item=context.origin?.item??context.item;
   if(chosen&&(options.has('kpa:imposes:'+chosen)||chosenConditionSource(item,chosen))){
    adjustments.push({adjustments:{success:{label:'Eternal Legend',amount:'criticalSuccess'}}});
    options.add('kpa:eternal-legend:'+chosen);
   }
  }
  const action=['shove','reposition','trip'].find(a=>options.has('action:'+a));
  const target=context.target?.token?.document??context.target?.token;
  if(action&&grounded(context.target?.actor??target?.actor,target)){
   adjustments.push({adjustments:{success:{label:'Immovable Object — immune',amount:'failure'},criticalSuccess:{label:'Immovable Object — immune',amount:'failure'}}});
   options.add('kpa:immovable:'+action);
  }
  return original.call(this,check,{...context,options,dosAdjustments:adjustments},...args);
 };
}
export function preventProne(item,options={},step=()=>{}){
 if(item.type!=='condition'||(item.slug??item.system?.slug)!=='prone')return;
 const token=item.actor?.getActiveTokens?.(true,true)?.find(t=>t.object?.controlled)??item.actor?.getActiveTokens?.(true,true)?.[0];
 if(grounded(item.actor,token)&&!options.kpaAllowProne){step(item.actor,item.id??foundry.utils.randomID());return false;}
}
export function reduceCreatedCondition(item){
 if(item.type!=='condition'||!featFor(item.actor,'eternal-legend-dedication'))return;
 if((item.slug??item.system?.slug)!==legendCondition(item.actor))return;
 const value=reducedCondition(item.system.value.value);
 if(!value)return false;
 item.updateSource({'system.value.value':value});
}
export function reduceUpdatedCondition(item,change){
 if(item.type!=='condition'||(item.slug??item.system?.slug)!==legendCondition(item.actor)||!featFor(item.actor,'eternal-legend-dedication'))return;
 const value=updateValue(change,'system.value.value'),old=item.system.value.value;
 if(Number.isFinite(value)&&value>old){const next=reducedCondition(value);writeValue(change,'system.value.value',next);}
}
export function tagEternalGrantSource(item){
 const choice=legendCondition(item.actor);if(!choice||!featFor(item.actor,'eternal-legend-dedication'))return;
 const ids={clumsy:'i3OJZU2nk64Df3xm',drained:'4D2KBtexWXa6oUMR',enfeebled:'MIRkyAjyBeXivMa7'};
 const match=(item.system?.rules??[]).some(r=>r.key==='GrantItem'&&r.inMemoryOnly===true&&!r.predicate?.length&&!r.reevaluateOnUpdate?.update&&[choice,ids[choice]].includes(String(r.uuid??'').split('.').at(-1)));
 if(match)item.updateSource({['flags.'+ID+'.eternalGrantedReduction']:{...(item.getFlag?.(ID,'eternalGrantedReduction')??{}),[choice]:true}});
}
export function immovablePatch(item){
 if(item.getFlag?.(ID,'immovableAdapter'))return;
 if(item.type!=='effect'||!['sgRIIdKNXbBAv4dk'].some(id=>String(item.sourceId??item._stats?.compendiumSource??'').endsWith('.'+id))&&!['stance-immovable-object','immovable-object'].includes(item.slug??item.system?.slug))return;
 const rules=makeLegendEffect('stance').system.rules;
 return {'system.rules':[...(item.system.rules??[]).filter(r=>!rules.some(n=>n.option&&n.option===r.option)),...rules],['flags.'+ID+'.immovableAdapter']:true};
}
export function adaptImmovable(item){const patch=immovablePatch(item);if(patch)item.updateSource(patch);}
export function prepareGroundContact(actor){
 const token=actor.getActiveTokens?.(true,true)?.find(t=>t.object?.controlled)??actor.getActiveTokens?.(true,true)?.[0];
 if(actor.rollOptions?.all)actor.rollOptions.all['kpa:immovable-ground-contact']=grounded(actor,token);
}
export function installLegendProtection({step}){
 Hooks.on('preCreateItem',(item,_data,options)=>{tagEternalGrantSource(item);adaptImmovable(item);if(preventProne(item,options,step)===false)return false;return reduceCreatedCondition(item);});
 Hooks.on('preUpdateItem',reduceUpdatedCondition);
 Hooks.on('preUpdateToken',(token,change,operation)=>{if((operation.forcedMovement===true||operation.movement?.forced===true)&&grounded(token.actor,token))return false;});
 Hooks.on('updateToken',(token,change)=>{if(hasImmovable(token.actor)&&['elevation','movementAction','statuses'].some(k=>Object.hasOwn(change,k)))token.actor.reset();});
}
