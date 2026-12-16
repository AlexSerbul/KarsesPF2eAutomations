import {correctionButton,degreeField,validDegree} from './corrections.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {optionRef,missedGuidingStrike} from './guiding-policy.mjs';
import {featFor,hp} from './legend-policy.mjs';
/** One GM-only control; never infer damage from a successful attack roll. */
export function strikeFallbackButton(message,html,{kind,label,apply,hitChoice=false}){
 if(message.flags?.pf2e?.context?.type!=='attack-roll')return;
 return correctionButton(message,html,{kind,label,run:async()=>{
   const result=await foundry.applications.api.DialogV2.wait({window:{title:label},rejectClose:false,
    content:'<p>GM correction for this Strike. This does not change the attack roll or deal damage.</p>'+(hitChoice?degreeField('degree','Resolve as',message.rolls?.[0]?.degreeOfSuccess):'')+'<label><input type="checkbox" name="damage"> This Strike actually dealt damage to the foe</label>',
    buttons:[{action:'apply',label:'Apply effects',callback:(_event,_button,dialog)=>({degree:hitChoice?parseInt(dialog.element.querySelector('[name=degree]').value,10):2,damage:dialog.element.querySelector('[name=damage]').checked})},{action:'cancel',label:'Cancel',callback:()=>null}]});
   if(!result)return;
   if(!validDegree(result.degree)||result.degree<2&&result.damage)throw Error('Confirm damage only on a hit.');
   await apply(result);
 }});
}
export function renderGuidingFallback(message,html,request){
 const id=optionRef(message.flags?.pf2e?.context?.options,'kpa:guiding-source:');if(!game.user.isGM||!id&&(!optionRef(message.flags?.pf2e?.context?.options,'kpa:opening:')||!missedGuidingStrike(message)))return;
 return strikeFallbackButton(message,html,{kind:'guiding',label:'Force apply Guiding Shot effects',hitChoice:true,apply:result=>request({op:'force',id,message:message.id,...result})});
}
export function renderOblivionFallback(message,html,request){
 if(!message.flags?.pf2e?.context?.options?.includes('action:strike'))return;
 const actor=message.actor;if(!actor||!featFor(actor,'fight-through-oblivion')||hp(actor)!==0||!actor.getFlag?.(ID,'oblivion')?.active)return;
 return strikeFallbackButton(message,html,{kind:'oblivion',label:'Force resolve Fight Through Oblivion',apply:result=>{
  if(!result.damage)throw Error('Fight Through Oblivion requires a Strike that actually damaged a foe.');
  return request({op:'oblivion-strike',message:message.id,damage:true});
 }});
}
