import {MODULE_ID as ID} from './settings.mjs';
import {chainMethod} from './wrappers.mjs';
import {ART_FLAG,ART_KEYS,artRules,artSignature,mayConfigureArt,validateArtRules,winningAppearance} from './token-art-rules.mjs';
import {installTokenArtUI} from './token-art-ui.mjs';
const prepared=new WeakMap(),displayed=new WeakMap(),installed=new WeakSet();
const signatureOf=token=>JSON.stringify([artSignature(token.texture),token.ring?.subject?.texture]);
export function prepareTokenArt(token){
 const rules=artRules(token);if(!Array.isArray(rules)||!rules.length){prepared.delete(token);return;}
 const base=Object.fromEntries(ART_KEYS.map(key=>[key,token.texture?.[key]]));
 const result=winningAppearance(rules,token.actor,base);prepared.set(token,result);
 if(result.rule){for(const key of ART_KEYS)token.texture[key]=result.texture[key];if(token.ring?.enabled&&token.ring.subject)token.ring.subject.texture=result.rule.image;}
}
export function wrapArtPreparation(original){return function(...args){const result=original.apply(this,args);prepareTokenArt(this);return result;};}
export function rememberDisplayedArt(object){displayed.set(object,{signature:signatureOf(object.document),rule:prepared.get(object.document)?.rule??null,managed:artRules(object.document).length>0});}
/** Feed the ordinary native Token Image animation pipeline. No document writes or movement. */
export function wrapArtUpdate(original){return function(changed={},options={},...args){
 let separate=null;
 const token=this.document,current=prepared.get(token),previous=displayed.get(this),managed=!!current||previous?.managed;
 if(managed){
  const signature=signatureOf(token),rule=current?.rule??null;
  if((rule||previous?.rule)&&changed.texture?.animation){changed={...changed,texture:{...changed.texture}};delete changed.texture.animation;}
  if(previous&&previous.signature!==signature&&(rule||previous.rule)){
   const transition=rule??previous.rule,animation=transition?.transition==='animated'?{duration:transition.duration,transition:transition.animation}:{duration:0};
   const target={texture:Object.fromEntries(ART_KEYS.map(k=>[k,token.texture[k]]))};
   if(token.ring?.enabled)target.ring={subject:{texture:token.ring.subject.texture}};
   const artOptions={...animation,name:'kpa-token-art-'+token.uuid};
   if(['x','y','elevation','width','height','rotation'].some(key=>Object.hasOwn(changed,key))&&typeof this.animate==='function'){
    separate={target,options:artOptions};changed={...changed};
    if(changed.texture){changed.texture={...changed.texture};for(const key of ART_KEYS)delete changed.texture[key];}
   }else{
    changed={...changed,texture:{...changed.texture,...target.texture},...(target.ring?{ring:{...changed.ring,subject:{...changed.ring?.subject,...target.ring.subject}}}:{})};
    options={...options,animate:true,animation:{...options.animation,...artOptions}};
   }
  }
  displayed.set(this,{signature,rule,managed:!!current});
 }
 const result=original.call(this,changed,options,...args);
 if(separate)Promise.resolve(this.animate(separate.target,separate.options)).catch(e=>console.warn(ID+' | Token artwork transition',e));
 return result;
};}
const pathValue=(data,path)=>{const parts=path.split('.');for(let i=parts.length;i>0;i--){const prefix=parts.slice(0,i).join('.');if(Object.hasOwn(data,prefix))return parts.slice(i).reduce((v,key)=>v?.[key],data[prefix]);}return undefined;};
export function guardArtEdit(token,change,user){
 const path='flags.'+ID+'.'+ART_FLAG,value=pathValue(change,path),remove=pathValue(change,'flags.'+ID+'.-='+ART_FLAG);
 const partial=Object.keys(change).some(key=>key.startsWith(path+'.'));
 const removingNamespace=pathValue(change,'flags.-='+ID)!==undefined||pathValue(change,'flags.'+ID)===null||change.flags===null;
 if(value===undefined&&remove===undefined&&!partial&&!(artRules(token).length&&removingNamespace))return;
 if(!mayConfigureArt(token,user))return false;
 if(partial){globalThis.ui?.notifications?.warn('Update the complete token image rule list.');return false;}
 if(value!==undefined)try{validateArtRules(value);}catch(error){globalThis.ui?.notifications?.warn(error.message);return false;}
}
export function installTokenArt(){
 if(installed.has(Hooks))return;installed.add(Hooks);
 installTokenArtUI();
 const refreshActors=new Set();let pending=false;
 const schedule=actor=>{
  if(!actor)return;refreshActors.add(actor.uuid);if(pending)return;pending=true;
  queueMicrotask(()=>{pending=false;const actors=new Set(refreshActors);refreshActors.clear();
   for(const token of canvas.scene?.tokens??[]){if(!actors.has(token.actor?.uuid)||!artRules(token).length&&!displayed.get(token.object)?.managed)continue;
    const object=token.object,moving=object?.movementAnimationPromise??object?.animation;
    const pose=moving?{x:token.x,y:token.y,elevation:token.elevation,rotation:token.rotation}:null;
    token.reset();if(pose)Object.assign(token,pose);
    if(object&&!object.destroyed)object._onUpdate({}, {},game.user.id);
   }
  });
 };
 Hooks.once('ready',()=>{
  chainMethod(CONFIG.Token.documentClass.prototype,'prepareData','CONFIG.Token.documentClass.prototype.prepareData',wrapArtPreparation,'WRAPPER');
  chainMethod(CONFIG.Token.objectClass.prototype,'_onUpdate','CONFIG.Token.objectClass.prototype._onUpdate',wrapArtUpdate,'WRAPPER');
 });
 Hooks.on('canvasInit',()=>{for(const token of canvas.scene?.tokens??[])if(artRules(token).length)token.reset();});
 Hooks.on('drawToken',rememberDisplayedArt);
 Hooks.on('preUpdateToken',(token,change,_options,userId)=>guardArtEdit(token,change,game.users.get(userId)??game.user));
 Hooks.on('preUpdateActor',(actor,change,_options,userId)=>{const value=pathValue(change,'prototypeToken');
  const flat=Object.fromEntries(Object.entries(change).filter(([key])=>key.startsWith('prototypeToken.')).map(([key,v])=>[key.slice(15),v]));
  return guardArtEdit(actor.prototypeToken,value??flat,game.users.get(userId)??game.user);
 });
 Hooks.on('updateActor',(actor,change)=>{if(Object.keys(change).some(k=>/^(system\.attributes\.hp(\.|$)|prototypeToken(\.|$)|statuses$)/.test(k))||change.system?.attributes?.hp!==undefined)schedule(actor);});
 for(const event of ['createItem','updateItem','deleteItem'])Hooks.on(event,item=>{if(['effect','condition'].includes(item.type))schedule(item.actor);});
 for(const event of ['createActiveEffect','updateActiveEffect','deleteActiveEffect'])Hooks.on(event,effect=>schedule(effect.parent));
}
