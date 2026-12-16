import {renderGuidingFallback} from './strike-fallbacks.mjs';
import {readyGuidingShot,wrapReadiedGuidingStrike} from './guiding-ready.mjs';
import {compatibleEffect} from './compat-effects.mjs';
import {chainMethod} from './wrappers.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {GuidingService} from './guiding-service.mjs';
import {stampGuidingStrike,guidingFeat,guidingSource,guidingUse,optionRef,targetingEffectData,guidingMessage} from './guiding-policy.mjs';
import {sourceForActor,actionDragData} from './action-shortcuts.mjs';
import {escapeHTML as escape} from './ui.mjs';
const guidingClones=new WeakSet();
const tokenUUID=token=>token?.uuid??token;
const currentTarget=context=>context.target?.token;
export const guidingDamageOptions=options=>Array.from(options??[]).filter(o=>/^kpa:guiding-(source|use|precision|origin):/.test(o));
export function matchingGuidingCheck(actor,item,target,messages){
 const list=Array.isArray(messages)?messages:Array.from(messages);
 const start=Math.max(0,list.length-30);
 for(let i=list.length-1;i>=start;i--){
  const message=list[i],pf=message.flags?.pf2e;
  if(pf?.context?.type==='attack-roll' && pf.origin?.uuid===item.uuid &&
     pf.context.target?.token===tokenUUID(target) && message.actor?.uuid===actor.uuid)return message;
 }
}
export function wrapGuidingRoll(original,request){return async function(check,context={},event,callback){
 const options=new Set(context.options??[]);if(optionRef(options,'kpa:guiding-source:'))context={...context,skipDialog:false};
 if(context.type!=='attack-roll'||context.isReroll||context.createMessage===false)return original.call(this,check,context,event,callback);
 const source=context.origin?.token??context.token,target=currentTarget(context),targetActor=context.target?.actor??target?.actor;
 if(!source||!target||!(targetActor?.itemTypes?.effect??[]).some(i=>i.getFlag?.(ID,'guidingRecord')))return original.call(this,check,context,event,callback);
 const claim=await request({op:'reserve',source:tokenUUID(source),target:tokenUUID(target)});if(!claim)return original.call(this,check,context,event,callback);
 options.add(guidingUse(claim.id));if(claim.precision&&claim.precisionOrigin){options.add('kpa:guiding-precision:'+claim.precision);options.add('kpa:guiding-origin:'+claim.precisionOrigin);}
 if(claim.bonus)check.push(new game.pf2e.Modifier({slug:'guiding-shot',label:'Guiding Shot',modifier:claim.bonus,type:'circumstance'}));
 const next={...context,options};if(claim.fortune){if(next.rollTwice==='keep-lower')options.add('fortune');else next.rollTwice='keep-higher';}
 let completed=false;
 try{return await original.call(this,check,next,event,async(roll,outcome,message,...args)=>{completed=true;await request({op:'finish',id:claim.id,message:message.id});return callback?.(roll,outcome,message,...args);});}
 finally{if(!completed)await request({op:'finish',id:claim.id});}
 };}
const isOwnDamage=options=>guidingDamageOptions(options).length>0;
export function wrapGuidingStrikeDamage(original,actor,item){return async function(params={}){const target=params.target?.document??params.target??[...game.user.targets][0]?.document,context=params.checkContext??matchingGuidingCheck(actor,item,target,game.messages.contents)?.flags.pf2e.context,extra=guidingDamageOptions(context?.options);return original.call(this,{...params,checkContext:context,options:new Set([...(params.options??[]),...extra])});};}
// Precision exists only in this attack's contextual clone. No lingering actor
// effect can leak the benefit onto a later Strike or damage roll.
export async function guidingDamageClone(actor,context,target){const options=guidingDamageOptions(context?.options),precision=Number(optionRef(options,'kpa:guiding-precision:')),origin=optionRef(options,'kpa:guiding-origin:'),lease=optionRef(options,'kpa:guiding-use:');if(!precision||!origin||!lease||!target)return null;const source=await fromUuid(origin),template=await compatibleEffect('targeting');if(!source?.actor||!template)return null;
 const record={id:lease,actor:source.actor.uuid,source:origin,target:tokenUUID(target),targetActor:target.actor?.uuid??null,intelligence:precision};const clone=actor.getContextualClone([...actor.getRollOptions(['all']),...options],[targetingEffectData(template,record,lease)]);guidingClones.add(clone);return clone;
}
const strikeDamageWrapped=new WeakSet(),readiedWrapped=new WeakSet();let strikeRequest=null;
export function prepareGuidingStrikes(actor){
 if(strikeRequest)for(const base of actor.system?.actions??[])for(const attack of [base,...(base.altUsages??[])]){const replacements=new Map();for(const variant of attack.variants??[]){const fn=variant.roll;if(typeof fn!=='function'||readiedWrapped.has(fn))continue;const next=replacements.get(fn)??wrapReadiedGuidingStrike(fn,actor,attack.item,strikeRequest);readiedWrapped.add(next);variant.roll=next;replacements.set(fn,next);}for(const key of ['roll','attack'])if(replacements.has(attack[key]))attack[key]=replacements.get(attack[key]);}
for(const strike of actor.system?.actions??[]){for(const attack of [strike,...(strike.altUsages??[])])for(const method of ['damage','critical']){const fn=attack[method];if(typeof fn!=='function'||strikeDamageWrapped.has(fn))continue;const wrapped=async function(params={}){if(guidingClones.has(actor))return fn.call(this,params);const target=params.target?.document??params.target??[...game.user.targets][0]?.document,context=params.checkContext??matchingGuidingCheck(actor,attack.item,target,game.messages.contents)?.flags.pf2e.context;if(!isOwnDamage(context?.options))return fn.call(this,params);const clone=await guidingDamageClone(actor,context,target);if(clone){const copied=(clone.system.actions??[]).flatMap(a=>[a,...(a.altUsages??[])]).find(a=>a.item.uuid===attack.item.uuid&&a.item.isMelee===attack.item.isMelee);if(copied?.[method])return copied[method]({...params,checkContext:context,options:new Set([...(params.options??[]),...guidingDamageOptions(context.options)])});}return wrapGuidingStrikeDamage(fn,actor,attack.item).call(this,params);};strikeDamageWrapped.add(wrapped);attack[method]=wrapped;}}
}
const clonedDamage=new WeakSet();
export function wrapGuidingSpellDamage(original){return async function(event,...args){if(clonedDamage.has(this))return original.call(this,event,...args);const target=[...game.user.targets][0]?.document,context=matchingGuidingCheck(this.actor,this,target,game.messages.contents)?.flags.pf2e.context,clone=await guidingDamageClone(this.actor,context,target);if(!clone)return original.call(this,event,...args);const item=new this.constructor(this.toObject(),{parent:clone});clonedDamage.add(item);return item.rollDamage(event,...args);};}
export function installGuidingShot(){const service=new GuidingService();let queue=Promise.resolve();const enqueue=fn=>{const next=queue.catch(()=>{}).then(fn);queue=next.catch(e=>ui.notifications.error(e.message));return next;},activeGM=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;
 const request=installGMRequests({requestFlag:'guidingRequest',replyType:'guiding-result',label:'Guiding Shot',handle:(payload,user)=>enqueue(async()=>{if(payload.op==='force')return service.force(payload,user);if(payload.op==='prepare')return service.prepare(payload,user);if(payload.op==='reserve')return service.reserve(payload,user);if(payload.op==='finish')return service.finish(payload,user);if(payload.op==='cancel')return service.cancel(payload.id,user);throw Error('Invalid Guiding Shot request');})});
 strikeRequest=request;
 Hooks.on('preCreateChatMessage',stampGuidingStrike);
 const resolve=message=>{if(!activeGM()||!guidingMessage(message))return;return enqueue(async()=>{const lease=optionRef(message.flags?.pf2e?.context?.options,'kpa:guiding-use:');if(lease&&message.flags?.pf2e?.context?.type==='attack-roll')await service.finish({id:lease,message:message.id},message.author);await service.resolve(message);});};
 Hooks.on('createChatMessage',resolve);Hooks.on('updateChatMessage',(message,change)=>{if(Object.hasOwn(change,'rolls'))resolve(message);if((change['flags.pf2e.appliedDamage.isReverted']||change.flags?.pf2e?.appliedDamage?.isReverted)&&activeGM()&&guidingMessage(message))enqueue(()=>service.undoDamage(message));});
 Hooks.on('renderChatMessageHTML',(message,html)=>{if(message.getFlag(ID,'guidingTransaction'))(html?.[0]??html).hidden=true;else renderGuidingFallback(message,html,request);});
 for(const hook of ['updateCombat','deleteCombat','updateWorldTime'])Hooks.on(hook,()=>{if(activeGM()&&service.stores.size)return enqueue(()=>service.expire(game.combat));});
 Hooks.once('ready',()=>{if(activeGM()){service.restore(game.messages.contents);enqueue(()=>service.expire(game.combat));}chainMethod(game.pf2e.Check,'roll','game.pf2e.Check.roll',original=>wrapGuidingRoll(original,request));const classes=CONFIG.PF2E.Actor.documentClasses;for(const kind of ['character','npc']){const proto=classes[kind]?.prototype;if(!proto)continue;chainMethod(proto,'prepareData',`CONFIG.PF2E.Actor.documentClasses.${kind}.prototype.prepareData`,original=>function(...args){const result=original.apply(this,args);prepareGuidingStrikes(this);return result;},'WRAPPER');}const actors=new Set(game.actors);for(const token of canvas.scene?.tokens??[])if(token.actor)actors.add(token.actor);for(const actor of actors)prepareGuidingStrikes(actor);const Spell=CONFIG.PF2E.Item.documentClasses.spell;chainMethod(Spell.prototype,'rollDamage','CONFIG.PF2E.Item.documentClasses.spell.prototype.rollDamage',wrapGuidingSpellDamage);});
 const useForActor=async actor=>{try{return await readyGuidingShot(actor);}catch(error){ui.notifications.warn(error.message);return null;}};
 Hooks.on('renderSkillsSidebarPF2eHUD',(app,html)=>{const root=html?.nodeType===1?html:html?.[0];if(!root||!guidingFeat(app.actor,'guiding-shot')||root.querySelector('[data-kpa-guiding-shot]'))return;const header=root.querySelector('header');if(!header)return;const row=document.createElement('div');row.className='item action';row.dataset.kpaGuidingShot='';row.draggable=true;row.innerHTML='<div class="image"><img src="icons/skills/ranged/target-bullseye-arrow-yellow.webp" alt=""></div><div class="name"><a role="button" tabindex="0">Guiding Shot <span class="action-glyph">1</span></a></div>';row.addEventListener('dragstart',event=>{event.stopPropagation();event.dataTransfer.setData('text/plain',JSON.stringify(actionDragData('guiding-shot',app.actor)));});let busy=false;const use=async event=>{event.preventDefault();event.stopPropagation();if(busy)return;busy=true;try{await useForActor(app.actor);}finally{busy=false;}};row.querySelector('a').addEventListener('click',use);row.querySelector('a').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))use(e);});header.before(row);});const module=game.modules.get(ID);module.api={...module.api,guidingShot:{useForActor}};
}
