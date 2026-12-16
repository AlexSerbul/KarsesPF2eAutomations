import {MODULE_ID as ID} from './settings.mjs';
export const REGEN_ID='RegenSuppress001';
export const REGEN_UUID='Compendium.'+ID+'.homebrew.Item.'+REGEN_ID;
export function regenerationEffect(){return {_id:REGEN_ID,_key:'!items!'+REGEN_ID,name:'Effect: Regeneration Suppressed',type:'effect',img:'icons/svg/blood.svg',_stats:{compendiumSource:REGEN_UUID},flags:{[ID]:{regenerationSuppression:[]}},system:{slug:'kpa-regeneration-suppressed',description:{value:'<p>Matching damage temporarily suppresses the affected regeneration. The automation removes this hidden marker after the end of the creature’s next turn, or after 6 seconds outside an encounter.</p>'},level:{value:1},duration:{value:-1,unit:'unlimited',expiry:null,sustained:false},start:{value:0,initiative:null},tokenIcon:{show:false},rules:[],traits:{value:[]},publication:{title:'Karses PF2e Automations',license:'ORC',remaster:true}}};}
export const regenerationMarker=item=>Array.isArray(item?.getFlag?.(ID,'regenerationSuppression'));
export function regenerationRules(actor){return (actor?.rules??[]).filter(rule=>rule.key==='FastHealing'&&rule.type==='regeneration'&&!rule.ignored&&!rule.item?.isExpired&&rule.deactivatedBy?.length&&rule.test?.()!==false);}
export const ruleRef=rule=>({item:rule.item.id,index:rule.sourceIndex});
export function regenerationSourceExists(actor,ref){const item=actor.items?.get?.(ref.item),rule=item?.system?.rules?.[ref.index];return item?rule?.key==='FastHealing'&&rule.type==='regeneration':(actor.rules??[]).some(r=>r.key==='FastHealing'&&r.type==='regeneration'&&r.item.id===ref.item&&r.sourceIndex===ref.index);}
const same=(a,b)=>a.item===b.item&&a.index===b.index;
export function suppressionEnd(actor,combat=game.combat){
 const turn=combat?.turns?.findIndex(c=>c.actor?.uuid===actor.uuid)??-1;
 return {time:game.time.worldTime+6,...(combat?.started&&turn>=0?{combat:combat.uuid,round:combat.round+(turn<=combat.turn?1:0),turn}:{})};
}
export function suppressionExpired(end,combat=game.combat){
 if(end.combat&&combat?.uuid===end.combat&&combat.started)return combat.round>end.round||combat.round===end.round&&combat.turn>end.turn;
 return game.time.worldTime>=end.time;
}
export function regenerationSuppressed(rule){return (rule.actor?.itemTypes?.effect??[]).some(item=>regenerationMarker(item)&&(item.getFlag(ID,'regenerationSuppression')??[]).some(entry=>same(entry.source,ruleRef(rule))&&!suppressionExpired(entry.end)));}

/** Ask native IWR predicates and values whether a qualifying instance can deal damage.
 * Native applyDamage remains authoritative for the final HP/temp HP/stamina change.
 * Unsupported damage redirections are deliberately not inferred as their original type.
 */
export function disablingInstances(actor,params){
 const roll=params?.damage;if(!Array.isArray(roll?.instances)||!(roll.total>0))return [];
 const options=Array.from(params.rollOptions??[]),iwr=params.skipIWR!==true&&params.final!==true&&game.pf2e?.settings?.iwr!==false;
 return roll.instances.filter(instance=>{
  if(!(instance.total>0)||instance.persistent&&!instance.options?.evaluatePersistent)return false;
  if(!iwr)return true;
  if(actor.isAffectedBy?.(instance.type)===false)return false;
  const description=new Set([...(instance.formalDescription??[]),...options]);
  const bypass=roll.options?.bypass;
  if(bypass?.immunity?.redirect?.length||bypass?.resistance?.redirect?.length)return false;
  const immunities=actor.attributes?.immunities??[],resistances=actor.attributes?.resistances??[],weaknesses=actor.attributes?.weaknesses??[];
  if(immunities.some(i=>!['critical-hits','precision'].includes(i.type)&&i.test(description)))return false;
  const critImmune=roll.options?.degreeOfSuccess===3&&immunities.some(i=>i.type==='critical-hits'&&i.test(description));
  let total=critImmune?(instance.critImmuneTotal??0):instance.total;
  const precision=Math.floor((instance.componentTotal?.('precision')??0)/(critImmune?2:1));
  if(immunities.some(i=>i.type==='precision'))total-=precision;
  if(total<=0)return false;
  const weakness=Math.max(0,...weaknesses.filter(w=>w.test(description)).map(w=>w.value));
  const resistance=Math.max(0,...resistances.filter(r=>(r.test(description)||r.type==='precision'&&precision>0||r.type==='critical-hits'&&roll.options?.degreeOfSuccess===3)&&!(bypass?.resistance?.ignore??[]).some(ignore=>{
   const match=new r.constructor({type:ignore.type,value:0});return match.test(description)&&(ignore.max==null||r.value<=ignore.max);
  })).map(r=>Math.min(r.getDoubledValue?.(description)??r.value,r.type==='precision'?precision:r.type==='critical-hits'?Math.max(0,instance.total-(instance.critImmuneTotal??instance.total)):Infinity)));
  return total+weakness>resistance;
 });
}
export function disablingSources(actor,params){
 const rules=regenerationRules(actor);if(!rules.length)return [];
 const instances=disablingInstances(actor,params);
 const options=new Set(params.rollOptions??[]);
 return rules.filter(rule=>instances.some(instance=>rule.deactivatedBy.some(type=>type===instance.type||instance.formalDescription?.has('damage:material:'+type)||instance.formalDescription?.has('damage:trait:'+type)||['item:trait:','origin:action:trait:','damage:trait:'].some(prefix=>options.has(prefix+type))))).map(ruleRef);
}
export const actualRegenerationDamage=message=>{const p=message.flags?.pf2e;return p?.context?.type==='damage-taken'&&p.appliedDamage&&!p.appliedDamage.isHealing&&!p.appliedDamage.isReverted&&(p.appliedDamage.updates??[]).some(u=>['system.attributes.hp.value','system.attributes.hp.temp','system.attributes.hp.sp.value'].includes(u.path)&&u.value>0);};
