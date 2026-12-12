import {MODULE_ID as ID} from './settings.mjs';
import {escapeHTML as escape} from './ui.mjs';
import {ART_FLAG,artRules,mayConfigureArt,effectIdentity,transitionTypes} from './token-art-rules.mjs';
const option=(value,label,current)=>'<option value="'+escape(value)+'" '+(value===current?'selected':'')+'>'+escape(label)+'</option>';
const number=(key,label,value)=>'<label>'+label+'<input data-art-field="'+key+'" type="number" step="any" value="'+(Number.isFinite(value)?value:'')+'" placeholder="Inherit base"></label>';
export const artRuleName=(rule,index)=>rule.name?.trim()||'Rule '+(index+1);
export function ruleEditorHTML(rule,index,actor,{open=false}={}){
 const conditionTypes=globalThis.CONFIG?.PF2E?.conditionTypes??{};
 const conditions=Object.entries(conditionTypes).map(([key,label])=>option(key,game.i18n.localize(label),rule.condition)).join('');
 const effects=new Map((actor?.itemTypes?.effect??[]).map(e=>[effectIdentity(e),e.name]));
 if(rule.effect&&!effects.has(rule.effect))effects.set(rule.effect,rule.effectLabel||rule.effect);
 return '<details class="kpa-art-rule" data-art-rule="'+escape(rule.id)+'" '+(open?'open':'')+'><summary><button type="button" class="kpa-art-name" data-art-action="rename" title="Click to rename">'+escape(artRuleName(rule,index))+'</button><input data-art-field="name" data-art-name-input aria-label="Rule name" maxlength="120" value="'+escape(rule.name??'')+'" hidden><span class="kpa-art-order"><button type="button" data-art-action="up" aria-label="Move rule up">↑</button><button type="button" data-art-action="down" aria-label="Move rule down">↓</button><button type="button" data-art-action="delete">Delete</button></span></summary><div class="kpa-art-body">'+
 '<label>Trigger<select data-art-field="trigger">'+[['condition','Active condition'],['effect','Active spell effect'],['hp','HP below threshold']].map(([v,l])=>option(v,l,rule.trigger)).join('')+'</select></label>'+
 '<label data-art-section="condition">Condition<select data-art-field="condition">'+option('','Choose a condition',rule.condition)+conditions+'</select></label>'+
 '<div data-art-section="effect"><label>Spell effect<select data-art-field="effect">'+option('','Choose an actor effect or drop one below',rule.effect)+[...effects].map(([v,l])=>option(v,l,rule.effect)).join('')+'</select></label><div class="kpa-art-drop" data-art-drop>Drop a spell effect here (matches its persistent identifier)</div></div>'+
 '<div data-art-section="hp" class="kpa-art-grid"><label>Threshold type<select data-art-field="hpMode">'+option('percent','% of maximum HP',rule.hpMode)+option('fixed','Fixed HP',rule.hpMode)+'</select></label>'+number('threshold','Below',rule.threshold)+'</div>'+
 '<label>Replacement image<div class="kpa-art-path"><input data-art-field="image" type="text" value="'+escape(rule.image)+'"><button type="button" data-art-action="browse" aria-label="Browse images"><i class="fa-solid fa-file-image"></i></button></div></label>'+
 '<div class="kpa-art-grid">'+number('scale','Artwork scale',rule.scale)+number('offsetX','X offset (% of image width)',rule.offsetX)+number('offsetY','Y offset (% of image height)',rule.offsetY)+'</div>'+
 '<div class="kpa-art-grid"><label>Transition<select data-art-field="transition">'+option('instant','Instant',rule.transition)+option('animated','Animated',rule.transition)+'</select></label><label>Animation type<select data-art-field="animation">'+transitionTypes().map(type=>option(type,type,rule.animation)).join('')+'</select></label>'+number('duration','Duration (seconds)',rule.duration/1000)+'</div></div></details>';
}
export function readEditorRules(root,draft){
 const byId=new Map(draft.map(rule=>[rule.id,rule]));
 return [...root.querySelectorAll('[data-art-rule]')].map(row=>{
  const rule={...byId.get(row.dataset.artRule)};
  for(const input of row.querySelectorAll('[data-art-field]')){
   const key=input.dataset.artField;
   rule[key]=['scale','offsetX','offsetY','threshold','duration'].includes(key)?input.value.trim()===''?null:Number(input.value):input.value;
  }
  rule.duration=rule.duration==null?NaN:rule.duration*1000;
  const effect=row.querySelector('[data-art-field=effect]');rule.effectLabel=effect?.selectedOptions?.[0]?.textContent??rule.effectLabel;
  return rule;
 });
}
export function mountTokenArtEditor(root,token){
 if(!mayConfigureArt(token))throw Error('You do not have permission to configure these token image rules.');
 let draft=structuredClone(artRules(token));const expanded=new Set();
 const sections=()=>{for(const row of root.querySelectorAll('[data-art-rule]')){const type=row.querySelector('[data-art-field=trigger]').value;for(const part of row.querySelectorAll('[data-art-section]'))part.hidden=part.dataset.artSection!==type;}};
 const sync=()=>{root.querySelector('[data-art-value]').value=JSON.stringify(draft);};
 const paint=()=>{for(const row of root.querySelectorAll('[data-art-rule]')){if(row.open)expanded.add(row.dataset.artRule);else expanded.delete(row.dataset.artRule);}root.querySelector('[data-art-list]').innerHTML=draft.map((r,i)=>ruleEditorHTML(r,i,token.actor??token.parent,{open:expanded.has(r.id)})).join('')||'<p>No rules. This token uses its normal appearance.</p>';sections();sync();};
 paint();
  root.addEventListener('change',()=>{draft=readEditorRules(root,draft);sections();sync();});
  root.addEventListener('click',event=>{
   const button=event.target.closest('[data-art-action]');if(!button)return;event.preventDefault();event.stopPropagation();draft=readEditorRules(root,draft);
   const action=button.dataset.artAction,row=button.closest('[data-art-rule]'),index=draft.findIndex(r=>r.id===row?.dataset.artRule);
   if(action==='rename'){const input=row.querySelector('[data-art-name-input]');input.dataset.previousName=draft[index].name??'';input.hidden=false;button.hidden=true;input.value=artRuleName(draft[index],index);input.focus();input.select();return;}
   if(action==='add'){const id=foundry.utils.randomID();expanded.add(id);draft.push({id,trigger:'condition',condition:'',effect:'',effectLabel:'',hpMode:'percent',threshold:50,image:'',scale:null,offsetX:null,offsetY:null,transition:'instant',animation:'fade',duration:500});}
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
  const finishName=(input,cancel=false)=>{const row=input.closest('[data-art-rule]'),index=draft.findIndex(r=>r.id===row.dataset.artRule);if(cancel)input.value=input.dataset.previousName??'';input.value=input.value.trim();draft=readEditorRules(root,draft);row.querySelector('[data-art-action=rename]').textContent=artRuleName(draft[index],index);input.hidden=true;row.querySelector('[data-art-action=rename]').hidden=false;sync();};
  root.addEventListener('focusout',event=>{if(event.target.matches('[data-art-name-input]')&&!event.target.hidden)finishName(event.target);});
  root.addEventListener('keydown',event=>{if(!event.target.matches('[data-art-name-input]')||!['Enter','Escape'].includes(event.key))return;event.preventDefault();event.stopPropagation();const row=event.target.closest('[data-art-rule]');finishName(event.target,event.key==='Escape');row.querySelector('[data-art-action=rename]').focus();});
  root.addEventListener('dragover',event=>{if(event.target.closest('[data-art-drop]'))event.preventDefault();});
  root.addEventListener('drop',async event=>{
   const box=event.target.closest('[data-art-drop]');if(!box)return;event.preventDefault();event.stopPropagation();
   try{const data=JSON.parse(event.dataTransfer.getData('text/plain')),effect=await fromUuid(data.uuid);
    if(effect?.type!=='effect'||!effect.testUserPermission(game.user,'OBSERVER'))throw Error('Drop an accessible PF2e spell effect.');
    draft=readEditorRules(root,draft);const rule=draft.find(r=>r.id===box.closest('[data-art-rule]').dataset.artRule);if(!rule)return;rule.effect=effectIdentity(effect);rule.effectLabel=effect.name;paint();
   }catch(e){ui.notifications.warn(e.message);}
  });

}
export function renderTokenArtSettings(app,html){
 const root=html?.querySelector?html:html?.[0],token=app.document??app.token;
 if(!root||!mayConfigureArt(token)||root.querySelector('[data-kpa-art-config]'))return;
 // Navigation links also have data-tab="appearance". Only append to the tab body.
 const appearance=root.querySelector('.tab[data-tab="appearance"]')??root.querySelector('section[data-tab="appearance"]');
 if(!appearance)return;
 const section=document.createElement('details');section.className='kpa-art-config';section.dataset.kpaArtConfig='';
 section.innerHTML='<summary>Advanced Token Image Settings</summary><section class="kpa-art-editor"><p>First matching rule wins. Blank scale/offset fields inherit the base appearance. Save with Update Token.</p><input type="hidden" data-art-value data-dtype="JSON" name="flags.'+ID+'.'+ART_FLAG+'"><div data-art-list></div><button type="button" data-art-action="add">Add rule</button></section>';
 appearance.append(section);mountTokenArtEditor(section.querySelector('.kpa-art-editor'),token);
}
export function installTokenArtUI(){
 Hooks.on('renderTokenConfig',renderTokenArtSettings);Hooks.on('renderPrototypeTokenConfig',renderTokenArtSettings);
}
