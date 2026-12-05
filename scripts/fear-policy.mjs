import {degreeOfSuccess} from './rules.mjs';
export const FEAR_ACTIONS={
  'disturbing-knowledge':{name:'Disturbing Knowledge',img:'modules/karses-pf2e-automations/icons/disturbing-knowledge.svg',skill:'occultism',rank:3,cost:2,immunity:86400,feat:'hkSuxXOc9qBleJbd',traits:['emotion','fear','mental']},
  'scare-to-death':{name:'Scare to Death',img:'modules/karses-pf2e-automations/icons/scare-to-death.svg',skill:'intimidation',rank:4,cost:1,immunity:60,feat:'mZttsiWl1ql5NvrH',traits:['emotion','fear','incapacitation']}
};
const outcomes=['criticalFailure','failure','success','criticalSuccess'];
export function actionFeat(actor,action){
  const config=FEAR_ACTIONS[action];if(!actor||!config)return null;
  const items=actor.isOfType?.('character')?actor.itemTypes?.feat:[...(actor.itemTypes?.feat??[]),...(actor.itemTypes?.action??[])];
  return (items??[]).find(item=>(item.slug??item.system?.slug)===action||String(item.sourceId??item._stats?.compendiumSource??'').endsWith('.'+config.feat))??null;
}
export function fearOutcome(action,degree,fortitude){
  if(action==='disturbing-knowledge')return degree===3?{frightened:1,timed:'confused'}:degree===2?{frightened:1}:degree===0?{selfFrightened:1}:{};
  return degree===3?fortitude===undefined?{fortitude:true}:fortitude===0?{dead:true}:{frightened:2,timed:'fleeing'}:degree===2?{frightened:2}:degree===1?{frightened:1}:{};
}
export function sharedDegree(roll,dc,adjustments={}){
  const natural=roll.naturalResult??roll.dice?.find(die=>die.faces===20)?.results?.find(result=>result.active!==false)?.result;
  if(!Number.isFinite(natural))throw Error('Native d20 result unavailable');
  const degree=degreeOfSuccess(roll.total,dc,natural);
  for(const key of ['all',...outcomes]){const change=adjustments[key];if(!change?.amount||!change.label||key!=='all'&&outcomes.indexOf(key)!==degree)continue;
    if(degree===3&&change.amount===1||degree===0&&change.amount===-1)continue;
    return typeof change.amount==='number'?Math.max(0,Math.min(3,degree+change.amount)):outcomes.indexOf(change.amount);
  }return degree;
}

export function sharesLanguage(source,target){const list=actor=>Array.from(actor.languages??actor.system?.details?.languages?.value??[]).filter(value=>typeof value==='string'&&value);const a=list(source),b=list(target);return !!a.length&&!!b.length&&(a.includes('all')||b.includes('all')||a.some(value=>b.includes(value)));}
