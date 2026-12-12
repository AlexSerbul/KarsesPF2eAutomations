import {chainMethod} from './wrappers.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {falconFeat} from './falcon-policy.mjs';
import {guidingFeat} from './guiding-policy.mjs';
const pending=new Map();
/** Activate on the initiating client, never when a chat card is rendered or replayed. */
export function wrapFeatUse(original){return async function(event,options={}){
 const actor=this.actor,action=actor?.isOwner&&(falconFeat(actor)?.id===this.id?'falconSwoop':guidingFeat(actor,'guiding-shot')?.id===this.id?'guidingShot':null);
 if(!action||options.create===false||options.kpaReferenceOnly)return original.call(this,event,options);
 const key=actor.uuid+'|'+action;if(pending.has(key))return pending.get(key);
 const task=(async()=>{const use=()=>game.modules.get(ID)?.api?.[action]?.useForActor(actor);if(action==='falconSwoop')await use();const message=await original.call(this,event,options);if(message&&action!=='falconSwoop')await use();return message;})();
 pending.set(key,task);try{return await task;}finally{pending.delete(key);}
};}
export function installFeatUse(){Hooks.once('ready',()=>{
 const proto=CONFIG.PF2E.Item.documentClasses.feat?.prototype;if(proto)chainMethod(proto,'toMessage','CONFIG.PF2E.Item.documentClasses.feat.prototype.toMessage',wrapFeatUse);
});}
