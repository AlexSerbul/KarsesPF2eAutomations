import {MODULE_ID as ID} from './settings.mjs';
import {guidingFeat,guidingSource} from './guiding-policy.mjs';
import {sourceForActor} from './action-shortcuts.mjs';
export const GUIDING_READY_UUID='Compendium.'+ID+'.homebrew.Item.GuidingReady0001';
export const guidingReady=actor=>(actor?.itemTypes?.effect??[]).filter(e=>!e.isExpired&&!e.system?.expired&&(e.getFlag?.(ID,'guidingReady')||e.sourceId===GUIDING_READY_UUID));
const preparing=new Map(),rolling=new Set();
export async function readyGuidingShot(actor){
 const source=sourceForActor(actor);actor=source?.actor;
 if(!actor?.isOwner||!guidingFeat(actor,'guiding-shot'))throw Error('Control a creature with Guiding Shot.');
 if(preparing.has(actor.uuid))return preparing.get(actor.uuid);
 const task=(async()=>{const existing=guidingReady(actor);if(existing.length)return existing[0];
 const template=await fromUuid(GUIDING_READY_UUID);if(!template)throw Error('Guiding Shot ready effect unavailable; reinstall Automations.');
 const data=template.toObject?template.toObject():structuredClone(template);delete data._id;
 data.system.start={value:game.time.worldTime,initiative:game.combat?.combatant?.initiative??null};
 data.system.duration={value:game.combat?.started?0:1,unit:'rounds',expiry:'turn-end',sustained:false};
 data.system.context={origin:{actor:actor.uuid,token:source.uuid,item:guidingFeat(actor,'guiding-shot').uuid??null,spellcasting:null,rollOptions:[]},target:null,roll:null};
 const [effect]=await actor.createEmbeddedDocuments('Item',[data]);ui.notifications.info('Guiding Shot ready for your next ranged Strike.');return effect;})();
 preparing.set(actor.uuid,task);try{return await task;}finally{preparing.delete(actor.uuid);}
}
export function wrapReadiedGuidingStrike(original,actor,item,request){return async function(params={}){
 const effects=guidingReady(actor);if(params.getFormula||params.createMessage===false||!item.isRanged||!effects.length)return original.call(this,params);
 if(rolling.has(actor.uuid)){ui.notifications.warn('Finish the pending Guiding Shot Strike first.');return null;}
 const source=sourceForActor(actor),target=params.target?.document??params.target??(game.user.targets.size===1?[...game.user.targets][0].document:null);
 if(!source||source.uuid!==effects[0].system.context?.origin?.token||!target?.actor){ui.notifications.warn('Control the creature that readied Guiding Shot and target one creature.');return null;}
 rolling.add(actor.uuid);let prepared;
 try{prepared=await request({op:'prepare',source:source.uuid,target:target.uuid,weapon:item.uuid});
 const options=new Set(params.options??[]);options.add(guidingSource(prepared.id));options.add('action:guiding-shot');options.add('self:action:trait:flourish');
 const result=await original.call(this,{...params,options:[...options]});
 if(result){const ids=effects.filter(e=>actor.items.has(e.id)).map(e=>e.id);if(ids.length)await actor.deleteEmbeddedDocuments('Item',ids);}else await request({op:'cancel',id:prepared.id});return result;
 }catch(error){if(prepared)await request({op:'cancel',id:prepared.id});throw error;}finally{rolling.delete(actor.uuid);}
};}
export function guidingReadyCompendiumItem(){return {_id:'GuidingReady0001',_key:'!items!GuidingReady0001',name:'Effect: Guiding Shot — Ready',type:'effect',img:'icons/skills/ranged/target-bullseye-arrow-yellow.webp',_stats:{compendiumSource:GUIDING_READY_UUID},flags:{[ID]:{guidingReady:true}},system:{slug:'guiding-shot-ready',description:{value:'<p>Your next ranged Strike is a Guiding Shot. Cancelling a roll or using a melee Strike does not spend this effect.</p>'},level:{value:2},duration:{value:0,unit:'rounds',expiry:'turn-end',sustained:false},start:{value:0,initiative:null},tokenIcon:{show:true},rules:[],traits:{value:[]},publication:{title:'Karses PF2e Automations / Pathfinder Battlecry!',license:'ORC',remaster:true}}};}
