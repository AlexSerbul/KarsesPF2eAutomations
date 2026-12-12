import {MODULE_ID as ID} from './settings.mjs';
export const LEGEND_FEATS={
 bodyguard:'hLchognQOno3KWr1','fight-through-oblivion':'fwdnRUW6TVwjiAoq','eternal-legend-dedication':'ZI7WQ1en8s5VG6fk',
 'immovable-object':'R8MaoG7CzHZmQYtM','eyes-that-see-eternity':'vJupczSgvEfQKA2L','unstoppable-force':'6xLDfQYA1pHzGRG2'};
export const LEGEND_EFFECTS={eternal:'EternalLegend001',eyes:'EyesEternityFx01',oblivion:'FightOblivion001',cooldown:'UnstopCooldown01',stance:'ImmovableObjFx01'};
export const EFFECT_UUID=key=>'Compendium.'+ID+'.homebrew.Item.'+LEGEND_EFFECTS[key];
export const featFor=(actor,slug)=>(actor?.itemTypes?.feat??[]).find(i=>(i.slug??i.system?.slug)===slug||String(i.sourceId??i._stats?.compendiumSource??'').endsWith('.'+LEGEND_FEATS[slug]));
export const isEffect=(effect,key)=>effect.getFlag?.(ID,'legendEffect')===key||String(effect.sourceId??effect._stats?.compendiumSource??'')===EFFECT_UUID(key);
export const effectFor=(actor,key)=>(actor?.itemTypes?.effect??[]).find(i=>!i.isExpired&&!i.system?.expired&&isEffect(i,key));
export const CONDITION_CHOICES=['clumsy','drained','enfeebled'];
export const legendCondition=actor=>effectFor(actor,'eternal')?.getFlag?.(ID,'legendCondition');
export const conditionValue=(actor,slug)=>Number(actor?.getCondition?.(slug)?.value??actor?.system?.attributes?.[slug]?.value??0);
export const hp=actor=>Number(actor?.hitPoints?.value??actor?.system?.attributes?.hp?.value??0);
export const mythicBonus=(level,pwol=false)=>10+(pwol?0:level);
export function hasImmovable(actor){return (actor?.itemTypes?.effect??[]).some(i=>!i.isExpired&&(isEffect(i,'stance')||String(i.sourceId??i._stats?.compendiumSource??'').endsWith('.sgRIIdKNXbBAv4dk')||['stance-immovable-object','immovable-object'].includes(i.slug??i.system?.slug)));}
export function grounded(actor,token){
 if(!hasImmovable(actor))return false;
 const sourceRule=(actor?.itemTypes?.effect??[]).flatMap(e=>e.system?.rules??[]).find(r=>r.option==='immovable-object:grounded');
 const disabled=sourceRule?.value===false||actor?.rollOptions?.all?.['immovable-object:grounded']===false;
 const movement=token?.movementAction??token?.movement?.action;
 const airborne=[...(actor?.statuses??[]),...(token?.statuses??[])].some(s=>['flying','hovering','fly','hover','falling'].includes(s));
 return !disabled&&!airborne&&!['fly','hover','fall','swim','climb','burrow'].includes(movement);
}
export function reducedCondition(value){return Math.max(0,Number(value)-1);}
export function counteractResult(degree,rank,targetRank){return degree===3?targetRank<=rank+3:degree===2?targetRank<=rank+1:degree===1?targetRank<rank:false;}
export function chosenConditionSource(item,condition){
 if(!condition||!item)return false;
 const text=item.system?.description?.value??'';
 const ids={clumsy:'i3OJZU2nk64Df3xm',drained:'4D2KBtexWXa6oUMR',enfeebled:'MIRkyAjyBeXivMa7'};
 return new RegExp('@UUID\\[Compendium\\.pf2e\\.conditionitems\\.Item\\.(?:'+condition+'|'+ids[condition]+')\\]','i').test(text);
}
export function makeLegendEffect(key,choice){
 const names={eternal:'Effect: Eternal Legend',eyes:'Effect: Eyes That See Eternity',oblivion:'Effect: Fight Through Oblivion',cooldown:'Cooldown: Unstoppable Force',stance:'Stance: Immovable Object'};
 const descriptions={eternal:'Your chosen condition is reduced by 1 when gained. Successes against an effect imposing it become critical successes.',eyes:'Truesight within 60 feet and mythic proficiency for Perception for 1 minute. Use the GM counteract prompt to see through illusion, morph or polymorph effects; this does not end those effects.',oblivion:'At 0 HP you remain conscious and immune to damage and ordinary healing. Damage a foe with a Strike to recover 4d8+30 HP. At the end of each of your turns at 0 HP increase Wounded; at Wounded 4 lose Wounded, fall unconscious and gain Dying.',cooldown:'Unstoppable Force cannot be activated again until this 10-minute cooldown expires.',stance:'While grounded, resist forced movement and Prone. A prevented prone effect allows a free Step. The Grounded toggle supports unusual floors/elevations; flight and hover disable protection.'};
 const duration=key==='eternal'?{value:1,unit:'days'}:key==='eyes'?{value:1,unit:'minutes'}:key==='cooldown'?{value:10,unit:'minutes'}:key==='stance'?{value:-1,unit:'encounter'}:{value:-1,unit:'unlimited'};
 const rules=key==='eyes'?[{key:'Sense',selector:'truesight',acuity:'precise',range:60},{key:'FlatModifier',selector:'perception',slug:'eyes-eternity-mythic',label:'Mythic proficiency',type:'proficiency',value:mythicBonus(0),force:true}]:
 key==='oblivion'?[]:key==='stance'?[{key:'RollOption',domain:'all',option:'immovable-object:grounded',label:'Immovable Object: grounded',toggleable:true,value:true},{key:'Immunity',type:'prone',predicate:['kpa:immovable-ground-contact','immovable-object:grounded']}]:[];
 return {_id:LEGEND_EFFECTS[key],_key:'!items!'+LEGEND_EFFECTS[key],name:names[key],type:'effect',img:key==='eternal'?'icons/svg/upgrade.svg':'icons/svg/aura.svg',
 _stats:{compendiumSource:EFFECT_UUID(key)},flags:{[ID]:{legendEffect:key,...(choice?{legendCondition:choice}:{})}},
 system:{slug:'kpa-'+key,description:{value:'<p>'+descriptions[key]+'</p>'},level:{value:1},duration:{...duration,expiry:key==='eternal'?'turn-start':null,sustained:false},start:{value:0,initiative:null},tokenIcon:{show:key!=='eternal'},rules,traits:{value:[]},publication:{title:'Karses PF2e Automations / Pathfinder War of Immortals',license:'ORC',remaster:true}}};
}
export const legendCompendiumItems=()=>Object.keys(LEGEND_EFFECTS).map(key=>makeLegendEffect(key));
export function runtimeEffect(template,actor,{choice,source}={}){
 const data=template.toObject?template.toObject():structuredClone(template);delete data._id;delete data._key;
 data.flags??={};data.flags[ID]??={};if(choice)data.flags[ID].legendCondition=choice;
 data.system.start={value:game.time.worldTime,initiative:game.combat?.combatant?.initiative??null};
 data.system.context={origin:{actor:actor.uuid,token:source?.uuid??null,item:null,spellcasting:null,rollOptions:[]},target:null,roll:null};
 if(['cooldown','oblivion'].includes(data.flags[ID].legendEffect))data.img=source?.texture?.src??actor.prototypeToken?.texture?.src??actor.img??data.img;
 if(data.flags[ID].legendEffect==='eyes')data.system.rules.find(r=>r.type==='proficiency').value=mythicBonus(actor.level,game.pf2e.settings.variants?.pwol?.enabled??false);
 return data;
}
