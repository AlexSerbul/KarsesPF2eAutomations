import {MODULE_ID as ID} from './settings.mjs';
export const ART_FLAG='tokenImageRules';
export const ART_KEYS=['src','scaleX','scaleY','anchorX','anchorY'];
export const artRules=token=>token?.getFlag?.(ID,ART_FLAG)??token?.flags?.[ID]?.[ART_FLAG]??[];
export const artSignature=texture=>JSON.stringify(ART_KEYS.map(key=>texture?.[key]));
export function mayConfigureArt(token,user=game.user){
 if(user?.isGM)return true;
 if(!(Number(user?.role)>=(globalThis.CONST?.USER_ROLES?.TRUSTED??2)))return false;
 if(typeof token?.canUserModify==='function')return !!token.canUserModify(user,'update');
 const actor=token?.actor??(token?.parent?.documentName==='Actor'?token.parent:null);
 return !!actor?.testUserPermission?.(user,'OWNER')&&(user.hasPermission?.('TOKEN_CONFIGURE')??user.can?.('TOKEN_CONFIGURE')??false);
}
export const effectIdentity=item=>item.sourceId??item._stats?.compendiumSource??item.flags?.core?.sourceId??item.uuid;
export function ruleMatches(rule,actor){
 if(!actor)return false;
 if(rule.trigger==='condition')return !!actor.hasCondition?.(rule.condition);
 if(rule.trigger==='effect')return (actor.itemTypes?.effect??[]).some(effect=>!effect.isExpired&&!effect.system?.expired&&effect.active!==false&&(effect.uuid===rule.effect||effectIdentity(effect)===rule.effect));
 if(rule.trigger==='hp'){
  const hp=actor.hitPoints??actor.system?.attributes?.hp;
  if(!Number.isFinite(hp?.value)||!Number.isFinite(rule.threshold))return false;
  if(rule.hpMode==='percent')return Number.isFinite(hp.max)&&hp.max>0&&hp.value/hp.max*100<rule.threshold;
  return hp.value<rule.threshold;
 }
 return false;
}
/** One winner owns every controlled field; never merge lower-priority rules. */
export function winningAppearance(rules,actor,base){
 const rule=Array.isArray(rules)?rules.find(rule=>typeof rule?.image==='string'&&rule.image.trim()&&ruleMatches(rule,actor)):null;
 if(!rule)return {rule:null,texture:{...base}};
 const texture={...base,src:rule.image};
 if(Number.isFinite(rule.scale)&&rule.scale>0){texture.scaleX=Math.sign(base.scaleX||1)*rule.scale;texture.scaleY=Math.sign(base.scaleY||1)*rule.scale;}
 // Offsets are percentages of the artwork's own width/height, not grid movement.
 if(Number.isFinite(rule.offsetX))texture.anchorX=(base.anchorX??.5)-rule.offsetX/100;
 if(Number.isFinite(rule.offsetY))texture.anchorY=(base.anchorY??.5)-rule.offsetY/100;
 return {rule,texture};
}
export function transitionTypes(){return Object.values(globalThis.foundry?.canvas?.rendering?.filters?.TextureTransitionFilter?.TYPES??{FADE:'fade'});}
export function validateArtRules(rules){
 if(!Array.isArray(rules)||rules.length>100)throw Error('Use at most 100 token image rules.');
 const ids=new Set(),types=transitionTypes();
 return rules.map(rule=>{
  if(typeof rule.id!=='string'||!rule.id||ids.has(rule.id))throw Error('Each rule needs a unique identifier.');ids.add(rule.id);
  if(rule.name!==undefined&&(typeof rule.name!=='string'||rule.name.length>120))throw Error('Rule names must be at most 120 characters.');
  if(!['condition','effect','hp'].includes(rule.trigger))throw Error('Choose a condition, spell effect or HP trigger.');
  if(typeof rule.image!=='string'||!rule.image.trim()||rule.image.length>4096||/^(javascript|data):/i.test(rule.image.trim()))throw Error('Choose a valid replacement image path.');
  if(rule.trigger==='condition'&&(typeof rule.condition!=='string'||!rule.condition))throw Error('Choose a condition.');
  if(rule.trigger==='effect'&&(typeof rule.effect!=='string'||!rule.effect))throw Error('Choose a specific spell effect.');
  if(rule.trigger==='hp'&&(!['fixed','percent'].includes(rule.hpMode)||!Number.isFinite(rule.threshold)||rule.threshold<0||rule.hpMode==='percent'&&rule.threshold>100))throw Error('Enter a valid HP threshold (0–100 for percent).');
  for(const key of ['scale','offsetX','offsetY'])if(rule[key]!=null&&(!Number.isFinite(rule[key])||key==='scale'&&rule[key]<=0))throw Error('Use a positive scale and numeric offsets, or leave them blank.');
  if(!['instant','animated'].includes(rule.transition)||!types.includes(rule.animation)||!Number.isFinite(rule.duration)||rule.duration<0||rule.duration>30000)throw Error('Choose a supported transition and duration (0–30 seconds).');
  return {id:rule.id,...(rule.name?.trim()?{name:rule.name.trim()}:{}),trigger:rule.trigger,condition:rule.condition??'',effect:rule.effect??'',effectLabel:String(rule.effectLabel??''),hpMode:rule.hpMode??'percent',threshold:rule.threshold??50,image:rule.image.trim(),scale:rule.scale??null,offsetX:rule.offsetX??null,offsetY:rule.offsetY??null,transition:rule.transition,animation:rule.animation,duration:rule.duration};
 });
}
export async function saveArtRules(token,rules){
 if(!mayConfigureArt(token))throw Error('You do not have permission to configure these token image rules.');
 const clean=validateArtRules(rules);
 if(token.documentName==='Token'||token.parent?.documentName==='Scene')return token.update({['flags.'+ID+'.'+ART_FLAG]:clean});
 const actor=token.actor??token.parent;
 if(actor?.documentName!=='Actor')throw Error('Token configuration unavailable.');
 return actor.update({['prototypeToken.flags.'+ID+'.'+ART_FLAG]:clean});
}
