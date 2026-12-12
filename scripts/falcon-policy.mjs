import {MODULE_ID as ID} from './settings.mjs';
import {integration} from './bridge.mjs';
export const FALCON={name:'Falcon Swoop',img:'modules/karses-pf2e-automations/icons/falcon-swoop.svg',feat:'DUpcEx0yMHGSU6o5',effect:'FalconSwoopFx001'};
export const falconFeat=actor=>(actor?.itemTypes?.feat??[]).find(i=>(i.slug??i.system?.slug)==='falcon-swoop'||String(i.sourceId??i._stats?.compendiumSource??'').endsWith('.'+FALCON.feat));
export const falconEffects=actor=>(actor?.itemTypes?.effect??[]).filter(i=>!i.isExpired&&(i.getFlag?.(ID,'customContentKey')==='falcon-swoop-effect'||i.sourceId===falconEffectUUID));
export const falconEffectUUID='Compendium.'+ID+'.homebrew.Item.'+FALCON.effect;
export const hasFlySpeed=actor=>{const speeds=actor?.system?.movement?.speeds;if(speeds)return Number(speeds.fly?.value??speeds.fly?.total??speeds.fly)>0;return (actor?.system?.attributes?.speed?.otherSpeeds??[]).some(s=>s.type==='fly'&&Number(s.total??s.value)>0);};
export function targetBodyTop(token){
 const shared=integration()?.tokenBody?.(token);if(Number.isFinite(shared?.top))return shared.top;
 const scope='multi-point-token-vision',size=token.actor?.system?.traits?.size?.value??token.actor?.size;
 const custom=token.getFlag?.(scope,'dimensions3D')?.height??token.actor?.getFlag?.(scope,'dimensions3D')?.height;
 const height=Number(custom)>0?Number(custom):({tiny:1.5,sm:3,small:3,med:5,medium:5,lg:10,large:10,huge:15,grg:20,gargantuan:20}[size]??5);
 return Number.isFinite(token.elevation)?token.elevation+height:NaN;
}
const doc=t=>t?.document??t;
export function falconPosition(source,target,item,actor){
 source=doc(source);target=doc(target);
 if(!source||!target||source.parent?.uuid!==target.parent?.uuid)return {valid:false,reason:'Select one target in the same scene.'};
 const aLevel=source.level?.id??source.level,bLevel=target.level?.id??target.level;
 if(aLevel&&bLevel&&aLevel!==bLevel)return {valid:false,reason:'Falcon Swoop requires a target on the same scene level.'};
 const distance=source.object?.distanceTo?.(target.object);
 if(!Number.isFinite(distance))return {valid:false,reason:'Native token distance is unavailable.'};
 const ranged=item?.isRanged===true;
 const limit=ranged?Number(item.range?.increment??item.system?.range?.increment):Number(actor?.getReach?.({action:'attack',weapon:item}));
 if(!Number.isFinite(limit)||limit<=0)return {valid:false,reason:ranged?'This Strike has no usable range increment.':'Strike reach is unavailable.'};
 if(distance>limit)return {valid:false,reason:ranged?'Falcon Swoop requires the first range increment.':'The target is beyond this Strike’s reach.'};
 const above=Number.isFinite(source.elevation)&&source.elevation>targetBodyTop(target);
 return {valid:true,above,distance};
}
export function falconEffectData(template,source){
 const data=template.toObject?template.toObject():structuredClone(template);delete data._id;
 data.system.duration.value=game.combat?.started?0:1;
 data.system.start={value:game.time.worldTime,initiative:game.combat?.combatant?.initiative??null};
 data.system.context={origin:{actor:source.actor.uuid,token:source.uuid,item:falconFeat(source.actor)?.uuid??null,spellcasting:null,rollOptions:[]},target:null,roll:null};
 return data;
}
export function falconCompendiumItem(){
 return {_id:FALCON.effect,_key:'!items!'+FALCON.effect,name:'Effect: Falcon Swoop',type:'effect',img:FALCON.img,
 _stats:{compendiumSource:falconEffectUUID},flags:{[ID]:{customContentKey:'falcon-swoop-effect'}},
 system:{slug:'effect-falcon-swoop',description:{value:'<p>Readies the Strike during @UUID[Compendium.pf2e.feats-srd.Item.'+FALCON.feat+']. Fly twice manually. The next Strike must be in reach or the first ranged increment; its target is Off-Guard only when attacked from above. The effect ends after that Strike or at the end of your turn.</p>'},
 level:{value:10},duration:{value:0,unit:'rounds',expiry:'turn-end',sustained:false},start:{value:0,initiative:null},tokenIcon:{show:true},
 publication:{title:'Karses PF2e Automations; Pathfinder Howl of the Wild',license:'ORC',remaster:true},traits:{value:[]},
 rules:[{key:'RollOption',domain:'strike-attack-roll',option:'falcon-swoop',removeAfterRoll:true},
 {key:'EphemeralEffect',selectors:['strike-attack-roll'],predicate:['falcon-swoop:from-above'],uuid:'Compendium.pf2e.conditionitems.Item.AJh5ex99aV6VTggg'}]}};
}
