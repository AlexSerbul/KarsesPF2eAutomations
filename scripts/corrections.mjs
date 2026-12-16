import {escapeHTML} from './ui.mjs';

export const degrees=['Critical failure','Failure','Success','Critical success'];
export const validDegree=value=>Number.isInteger(value)&&value>=0&&value<=3;
export function degreeField(name,label,selected){
 const choices=degrees.map((text,i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+text+'</option>');
 return '<label>'+escapeHTML(label)+' <select name="'+name+'">'+(!validDegree(selected)?'<option value="" selected>Choose a result</option>':'')+choices.join('')+'</select></label>';
}
export function correctionButton(message,html,{kind,label,run}){
 const root=html?.querySelector?html:html?.[0];
 if(!game.user.isGM||!root||root.querySelector('[data-kpa-strike-fallback="'+kind+'"]'))return;
 const button=document.createElement('button');
 button.type='button';button.dataset.kpaStrikeFallback=kind;button.textContent=label;
 let busy=false;
 button.addEventListener('click',async event=>{
  event.preventDefault();event.stopPropagation();
  if(busy||!game.user.isGM)return;
  busy=true;button.disabled=true;
  try{
   if(message.id&&game.messages?.get(message.id)!==message)throw Error('Use the current roll card.');
   await run();
  }catch(error){ui.notifications.warn(error.message);}finally{busy=false;button.disabled=false;}
 });
 (root.querySelector('.message-content')??root).append(button);
}
export function degreeCorrection(message,html,{kind,label,rows,apply}){
 if(!rows?.length)return;
 correctionButton(message,html,{kind,label,run:async()=>{
  const values=await foundry.applications.api.DialogV2.wait({window:{title:label},rejectClose:false,
   content:'<p>Replace the automated effects for this roll. The original dice stay unchanged.</p>'+rows.map((r,i)=>degreeField('degree'+i,r.name,r.degree)).join('<br>'),
   buttons:[{action:'apply',label:'Apply effects',callback:(_event,_button,d)=>rows.map((_,i)=>parseInt(d.element.querySelector('[name=degree'+i+']').value,10))},{action:'cancel',label:'Cancel',callback:()=>null}]});
  if(!values)return;
  if(!values.every(validDegree))throw Error('Choose a result for each target.');
  await apply(values);
 }});
}
