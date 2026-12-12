import {MODULE_ID as ID} from './settings.mjs';
import {optionRef} from './guiding-policy.mjs';
import {featFor,hp} from './legend-policy.mjs';
/** One GM-only control; never infer damage from a successful attack roll. */
export function strikeFallbackButton(message,html,{kind,label,apply,hitChoice=false}){
 const root=html?.querySelector?html:html?.[0];
 if(!game.user.isGM||message.flags?.pf2e?.context?.type!=='attack-roll'||!root||root.querySelector('[data-kpa-strike-fallback="'+kind+'"]'))return;
 const button=document.createElement('button');button.type='button';button.dataset.kpaStrikeFallback=kind;button.textContent=label;let busy=false;
 button.addEventListener('click',async event=>{
  event.preventDefault();event.stopPropagation();if(busy||!game.user.isGM)return;busy=true;button.disabled=true;
  try{
   const result=await foundry.applications.api.DialogV2.wait({window:{title:label},rejectClose:false,
    content:'<p>GM correction for this Strike. This does not change the attack roll or deal damage.</p>'+(hitChoice?'<label>Resolve as <select name="degree"><option value="2">Hit</option><option value="3" '+(message.rolls?.[0]?.degreeOfSuccess===3?'selected':'')+'>Critical hit</option></select></label>':'')+'<label><input type="checkbox" name="damage"> This Strike actually dealt damage to the foe</label>',
    buttons:[{action:'apply',label:'Apply effects',callback:(_event,_button,dialog)=>({degree:hitChoice?Number(dialog.element.querySelector('[name=degree]').value):2,damage:dialog.element.querySelector('[name=damage]').checked})},{action:'cancel',label:'Cancel',callback:()=>null}]});
   if(result)await apply(result);
  }catch(error){ui.notifications.warn(error.message);}finally{busy=false;button.disabled=false;}
 });
 (root.querySelector('.message-content')??root).append(button);
}
export function renderGuidingFallback(message,html,request){
 const id=optionRef(message.flags?.pf2e?.context?.options,'kpa:guiding-source:');if(!id)return;
 return strikeFallbackButton(message,html,{kind:'guiding',label:'Force apply Guiding Shot effects',hitChoice:true,apply:result=>request({op:'force',id,message:message.id,...result})});
}
export function renderOblivionFallback(message,html,request){
 const actor=message.actor;if(!actor||!featFor(actor,'fight-through-oblivion')||hp(actor)!==0||!actor.getFlag?.(ID,'oblivion')?.active)return;
 if(!message.flags?.pf2e?.context?.options?.includes('action:strike'))return;
 return strikeFallbackButton(message,html,{kind:'oblivion',label:'Force resolve Fight Through Oblivion',apply:result=>{
  if(!result.damage)throw Error('Fight Through Oblivion requires a Strike that actually damaged a foe.');
  return request({op:'oblivion-strike',message:message.id,damage:true});
 }});
}
