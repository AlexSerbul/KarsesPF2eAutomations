import {escapeHTML as escape} from './ui.mjs';
import {artRules,mayConfigureArt,effectIdentity,saveArtRules,transitionTypes} from './token-art-rules.mjs';
const editors=new WeakMap();
const option=(value,label,current)=>'<option value="'+escape(value)+'" '+(value===current?'selected':'')+'>'+escape(label)+'</option>';
const number=(key,label,value)=>'<label>'+label+'<input data-art-field="'+key+'" type="number" step="any" value="'+(Number.isFinite(value)?value:'')+'" placeholder="Inherit base"></label>';
export function ruleEditorHTML(rule,index,actor){
 const conditionTypes=globalThis.CONFIG?.PF2E?.conditionTypes??{};
 const conditions=Object.entries(conditionTypes).map(([key,label])=>option(key,game.i18n.localize(label),rule.condition)).join('');
 const effects=new Map((actor?.itemTypes?.effect??[]).map(e=>[effectIdentity(e),e.name]));
 if(rule.effect&&!effects.has(rule.effect))effects.set(rule.effect,rule.effectLabel||rule.effect);
 return '<fieldset data-art-rule="'+escape(rule.id)+'"><legend>Rule '+(index+1)+'</legend><div class="kpa-art-order"><button type="button" data-art-action="up" aria-label="Move rule up">↑</button><button type="button" data-art-action="down" aria-label="Move rule down">↓</button><button type="button" data-art-action="delete">Delete</button></div>'+
 '<label>Trigger<select data-art-field="trigger">'+[['condition','Active condition'],['effect','Active spell effect'],['hp','HP below threshold']].map(([v,l])=>option(v,l,rule.trigger)).join('')+'</select></label>'+
 '<label data-art-section="condition">Condition<select data-art-field="condition">'+option('','Choose a condition',rule.condition)+conditions+'</select></label>'+
 '<div data-art-section="effect"><label>Spell effect<select data-art-field="effect">'+option('','Choose an actor effect or drop one below',rule.effect)+[...effects].map(([v,l])=>option(v,l,rule.effect)).join('')+'</select></label><div class="kpa-art-drop" data-art-drop>Drop a spell effect here (matches its persistent identifier)</div></div>'+
 '<div data-art-section="hp" class="kpa-art-grid"><label>Threshold type<select data-art-field="hpMode">'+option('percent','% of maximum HP',rule.hpMode)+option('fixed','Fixed HP',rule.hpMode)+'</select></label>'+number('threshold','Below',rule.threshold)+'</div>'+
 '<label>Replacement image<div class="kpa-art-path"><input data-art-field="image" type="text" value="'+escape(rule.image)+'"><button type="button" data-art-action="browse" aria-label="Browse images"><i class="fa-solid fa-file-image"></i></button></div></label>'+
 '<div class="kpa-art-grid">'+number('scale','Artwork scale',rule.scale)+number('offsetX','X offset (% of image width)',rule.offsetX)+number('offsetY','Y offset (% of image height)',rule.offsetY)+'</div>'+
 '<div class="kpa-art-grid"><label>Transition<select data-art-field="transition">'+option('instant','Instant',rule.transition)+option('animated','Animated',rule.transition)+'</select></label><label>Animation type<select data-art-field="animation">'+transitionTypes().map(type=>option(type,type,rule.animation)).join('')+'</select></label>'+number('duration','Duration (seconds)',rule.duration/1000)+'</div></fieldset>';
}
export function readEditorRules(root,draft){
 return [...root.querySelectorAll('[data-art-rule]')].map(row=>{
  const rule={...draft.find(r=>r.id===row.dataset.artRule)};
  for(const input of row.querySelectorAll('[data-art-field]')){
   const key=input.dataset.artField;
   rule[key]=['scale','offsetX','offsetY','threshold','duration'].includes(key)?input.value.trim()===''?null:Number(input.value):input.value;
  }
  rule.duration=rule.duration==null?NaN:rule.duration*1000;
  const effect=row.querySelector('[data-art-field=effect]');rule.effectLabel=effect?.selectedOptions?.[0]?.textContent??rule.effectLabel;
  return rule;
 });
}
export async function openTokenArtEditor(token){
 if(!mayConfigureArt(token))throw Error('You do not have permission to configure these token image rules.');
 const existing=editors.get(token);if(existing){existing.bringToFront?.();return existing;}
 let draft=structuredClone(artRules(token)),root;
 const dialog=new foundry.applications.api.DialogV2({window:{title:'Advanced Token Image Settings',resizable:true},position:{width:680},form:{closeOnSubmit:false},content:'<section class="kpa-art-editor"><p>First matching rule wins. Blank scale/offset fields inherit the base appearance. Changes affect artwork only.</p><div data-art-list></div><button type="button" data-art-action="add">Add rule</button></section>',buttons:[{action:'save',label:'Save rules',default:true,callback:async()=>{try{draft=readEditorRules(root,draft);await saveArtRules(token,draft);await dialog.close();}catch(e){ui.notifications.warn(e.message);}}},{action:'cancel',label:'Cancel',callback:()=>dialog.close()}]});
 const sections=()=>{for(const row of root.querySelectorAll('[data-art-rule]')){const type=row.querySelector('[data-art-field=trigger]').value;for(const part of row.querySelectorAll('[data-art-section]'))part.hidden=part.dataset.artSection!==type;}};
 const paint=()=>{root.querySelector('[data-art-list]').innerHTML=draft.map((r,i)=>ruleEditorHTML(r,i,token.actor??token.parent)).join('')||'<p>No rules. This token uses its normal appearance.</p>';sections();};
 dialog.addEventListener('render',()=>{
  root=dialog.element.querySelector('.kpa-art-editor');paint();
  root.addEventListener('change',sections);
  root.addEventListener('click',event=>{
   const button=event.target.closest('[data-art-action]');if(!button)return;event.preventDefault();event.stopPropagation();draft=readEditorRules(root,draft);
   const action=button.dataset.artAction,row=button.closest('[data-art-rule]'),index=draft.findIndex(r=>r.id===row?.dataset.artRule);
   if(action==='add')draft.push({id:foundry.utils.randomID(),trigger:'condition',condition:'',effect:'',effectLabel:'',hpMode:'percent',threshold:50,image:'',scale:null,offsetX:null,offsetY:null,transition:'instant',animation:'fade',duration:500});
   else if(action==='delete')draft.splice(index,1);
   else if(action==='up'&&index>0)[draft[index-1],draft[index]]=[draft[index],draft[index-1]];
   else if(action==='down'&&index<draft.length-1)[draft[index+1],draft[index]]=[draft[index],draft[index+1]];
   else if(action==='browse'){
    const Picker=foundry.applications.apps?.FilePicker?.implementation??globalThis.FilePicker?.implementation??globalThis.FilePicker;
    if(!Picker){ui.notifications.warn('Native file picker unavailable; paste an image path.');return;}
    const id=draft[index].id;new Picker({type:'imagevideo',current:draft[index].image,callback:path=>{draft=readEditorRules(root,draft);const target=draft.find(r=>r.id===id);if(target){target.image=path;paint();}}}).render(true);return;
   }
   paint();
  });
  root.addEventListener('dragover',event=>{if(event.target.closest('[data-art-drop]'))event.preventDefault();});
  root.addEventListener('drop',async event=>{
   const box=event.target.closest('[data-art-drop]');if(!box)return;event.preventDefault();event.stopPropagation();
   try{const data=JSON.parse(event.dataTransfer.getData('text/plain')),effect=await fromUuid(data.uuid);
    if(effect?.type!=='effect'||!effect.testUserPermission(game.user,'OBSERVER'))throw Error('Drop an accessible PF2e spell effect.');
    draft=readEditorRules(root,draft);const rule=draft.find(r=>r.id===box.closest('[data-art-rule]').dataset.artRule);if(!rule)return;rule.effect=effectIdentity(effect);rule.effectLabel=effect.name;paint();
   }catch(e){ui.notifications.warn(e.message);}
  });
 },{once:true});
 editors.set(token,dialog);dialog.addEventListener('close',()=>editors.delete(token),{once:true});
 return dialog.render({force:true});
}
export function installTokenArtUI(){
 const render=(app,html)=>{
  const root=html?.querySelector?html:html?.[0],token=app.document??app.token;
  if(!root||!mayConfigureArt(token)||root.querySelector('[data-kpa-art-config]'))return;
  const appearance=root.querySelector('[data-tab="appearance"]')??root.querySelector('.standard-form')??root.querySelector('form')??root;
  const button=document.createElement('button');button.type='button';button.dataset.kpaArtConfig='';button.textContent='Advanced Token Image Settings';
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();openTokenArtEditor(token).catch(e=>ui.notifications.warn(e.message));});appearance.append(button);
 };
 Hooks.on('renderTokenConfig',render);Hooks.on('renderPrototypeTokenConfig',render);
}
