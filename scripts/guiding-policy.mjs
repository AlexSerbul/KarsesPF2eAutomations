import {MODULE_ID as ID} from './settings.mjs';
export const GUIDING_FEATS={'guiding-shot':'3OHdjgDGn4yzMD9b','targeting-strike':'drAXPlcNyrIdPm1L','fortunate-blow':'xdqSgSfybmBOCw5q'};
export const GUIDING_EFFECTS={guiding:'21pCT4n3Aixyvp4h',targeting:'VBsWZHdYymig9WsH',fortunate:'x9xNnTl1sRGCqthu'};
export const guidingFeat=(actor,slug)=>(actor?.itemTypes?.feat??[]).find(i=>(i.slug??i.system?.slug)===slug||String(i.sourceId??i._stats?.compendiumSource??'').endsWith('.'+GUIDING_FEATS[slug]));
export const guidingSource=id=>'kpa:guiding-source:'+id;
export const guidingUse=id=>'kpa:guiding-use:'+id;
export function optionRef(options,prefix){
 for(const option of options??[])if(option.startsWith(prefix))return option.slice(prefix.length);
}
export function actualGuidingDamage(message){const applied=message.flags?.pf2e?.appliedDamage;return message.flags?.pf2e?.context?.type==='damage-taken'&&applied&&!applied.isHealing&&(applied.updates??[]).some(u=>['system.attributes.hp.value','system.attributes.hp.temp'].includes(u.path)&&u.value>0);}
export function guidingAvailable(record,attacker,worldTime){return record.hit&&!record.expired&&attacker!==record.actor&&(record.combat||worldTime<record.start+6)&&(!record.baseUsed||record.damage&&!record.boostUsed&&(record.targeting||record.fortunate));}
export function guidingBenefits(records){return {bonus:Math.max(0,...records.filter(r=>!r.baseUsed).map(r=>r.critical?2:1)),fortune:records.some(r=>r.damage&&!r.boostUsed&&r.fortunate),precision:Math.max(0,...records.filter(r=>r.damage&&!r.boostUsed&&r.targeting).map(r=>r.intelligence))};}
export function guidingMarkerData(template,record){const data=template.toObject?template.toObject():structuredClone(template);delete data._id;data.system.rules=[];data.name='Effect: Guiding Shot'+(record.damage&&!record.boostUsed&&record.fortunate?' / Fortunate Blow':'')+(record.damage&&!record.boostUsed&&record.targeting?' / Targeting Strike':'');data.system.duration={value:-1,unit:'unlimited',expiry:null,sustained:false};data.system.context={origin:{actor:record.actor,token:record.source,item:null,spellcasting:null,rollOptions:[]},target:{actor:record.targetActor,token:record.target},roll:null};data.flags??={};data.flags[ID]={...data.flags[ID],guidingRecord:record.id};return data;}
export function targetingEffectData(template,record,lease){const data=template.toObject?template.toObject():structuredClone(template);delete data._id;data.system.context={origin:{actor:record.actor,token:record.source,item:null,spellcasting:null,rollOptions:[]},target:{actor:record.targetActor,token:record.target},roll:null};data.system.duration={value:1,unit:'minutes',expiry:'turn-start',sustained:false};data.system.start={value:game.time.worldTime,initiative:null};for(const rule of data.system.rules){if(rule.key==='TokenMark')rule.uuid=record.target;if(rule.key==='FlatModifier'){rule.value=record.intelligence;rule.predicate=[...(rule.predicate??[]),guidingUse(lease)];}}data.flags??={};data.flags[ID]={guidingPrecision:lease,guidingRecord:record.id};return data;}

/** Ignore unrelated chat/transport messages before scheduling GM transaction work. */
export function guidingMessage(message){for(const option of message?.flags?.pf2e?.context?.options??[])if(typeof option==='string'&&(option.startsWith('kpa:guiding-source:')||option.startsWith('kpa:guiding-use:')))return true;return false;}

// A lightweight roll option survives native replacement cards without creating
// a transaction, effect or extra chat message for every ordinary Strike.
export function missedGuidingStrike(message){
 const pf=message.flags?.pf2e,c=pf?.context;
 if(c?.type!=='attack-roll'||!c.options?.includes('action:strike')||!c.target?.token||
    !pf.origin?.uuid||!guidingFeat(message.actor,'guiding-shot'))return false;
 if(c.options.includes('item:melee')||c.options.includes('melee'))return false;
 return (message.actor.system?.actions??[]).some(base=>[base,...(base.altUsages??[])].some(
  s=>s.item?.uuid===pf.origin.uuid&&s.item.isRanged));
}
export function stampGuidingStrike(message){
 const c=message.flags?.pf2e?.context;
 if(!missedGuidingStrike(message)||c.isReroll||optionRef(c.options,'kpa:guiding-source:')||optionRef(c.options,'kpa:opening:'))return;
 const combat=game.combat?.started?game.combat:null;
 const stamp=[game.time.worldTime,combat?.id??'',combat?.round??'',combat?.turn??''].join(':');
 message.updateSource({'flags.pf2e.context.options':[...c.options,'kpa:opening:'+stamp]});
}
export function openingTime(message,source){
 const c=message.flags.pf2e.context,stamp=optionRef(c.options,'kpa:opening:');
 if(!stamp)throw Error('Original Strike timing unavailable. Use a newly rolled Strike.');
 const [time,id,round,turn]=stamp.split(':'),start=Number(time),combat=game.combat;
 if(!Number.isFinite(start)||start>game.time.worldTime)throw Error('Invalid Strike timing.');
 if(!id){
  if(game.time.worldTime>=start+6)throw Error('This Strike has expired.');
  return {start,combat:null,round:null,turn:null};
 }
 const index=combat?.turns?.findIndex(t=>t.token?.uuid===source)??-1;
 const elapsed=combat?.round-Number(round);
 if(!combat?.started||combat.id!==id||index<0||elapsed<0||elapsed>1||
    elapsed===0&&(combat.turn<Number(turn)||index>Number(turn)&&combat.turn>=index)||
    elapsed===1&&(index>Number(turn)||combat.turn>=index))throw Error('This Strike has expired.');
 return {start,combat:id,round:Number(round),turn:Number(turn)};
}
