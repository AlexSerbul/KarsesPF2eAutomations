import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MODULE_ID as ID} from '../scripts/settings.mjs';
import {ART_FLAG,mayConfigureArt,winningAppearance,validateArtRules,saveArtRules,ruleMatches} from '../scripts/token-art-rules.mjs';
import {wrapArtPreparation,wrapArtUpdate,rememberDisplayedArt,guardArtEdit,installTokenArt} from '../scripts/token-art.mjs';
import {readEditorRules,ruleEditorHTML,installTokenArtUI,mountTokenArtEditor,artRuleName} from '../scripts/token-art-ui.mjs';
const base={src:'normal.webp',scaleX:-.8,scaleY:1.2,anchorX:.5,anchorY:.4};
const rule=(id,extra={})=>({id,trigger:'hp',hpMode:'percent',threshold:50,condition:'',effect:'',effectLabel:'',image:id+'.webp',scale:null,offsetX:null,offsetY:null,transition:'animated',animation:'fade',duration:600,...extra});
function fixture(){
 const gm={id:'gm',isGM:true,role:4},owner={id:'owner',role:2},player={id:'player',role:1};
 globalThis.CONST={USER_ROLES:{TRUSTED:2}};globalThis.game={user:gm,users:new Map([[gm.id,gm],[owner.id,owner],[player.id,player]]),i18n:{localize:v=>v}};
 globalThis.CONFIG={PF2E:{conditionTypes:{prone:'Prone',unconscious:'Unconscious'}}};
 const actor={uuid:'Actor.a',documentName:'Actor',system:{attributes:{hp:{value:20,max:100}}},itemTypes:{effect:[]},hasCondition:slug=>actor.itemTypes.condition?.some(c=>c.slug===slug&&c.active!==false)??false};
 const token={uuid:'Scene.s.Token.a',documentName:'Token',parent:{documentName:'Scene'},actor,flags:{[ID]:{[ART_FLAG]:[]}},_source:{texture:{...base},x:100,y:200,width:1,height:1},texture:{...base},x:100,y:200,width:1,height:1,elevation:0,rotation:0,
  canUserModify:user=>user.id==='owner'||user.isGM,update:async patch=>{token.patch=patch;}};
 const prepare=wrapArtPreparation(function(){this.texture={...this._source.texture};if(this.ring)this.ring=structuredClone(this._source.ring);return this;});
 token.reset=()=>prepare.call(token);const calls=[];
 const object={document:token,_onUpdate:wrapArtUpdate(function(change,options){calls.push({change,options});}),destroyed:false};token.object=object;
 return {token,actor,object,calls,gm,owner,player,prepare};
}
test('acceptance: polymorph wins above low HP, ending it reveals low HP, healing to threshold restores all base fields',()=>{
 const f=fixture();f.token.flags[ID][ART_FLAG]=[rule('polymorph',{trigger:'effect',effect:'Compendium.test.effects.Item.form',scale:2,offsetX:15,offsetY:-10}),rule('hurt',{offsetX:5})];
 f.actor.itemTypes.effect=[{uuid:'Actor.a.Item.copy',sourceId:'Compendium.test.effects.Item.form'}];
 const source=structuredClone(f.token._source);f.token.reset();rememberDisplayedArt(f.object);assert.equal(f.token.texture.src,'polymorph.webp');assert.equal(f.token.texture.scaleX,-2);assert.equal(f.token.texture.anchorX,.35);
 f.actor.itemTypes.effect=[];f.token.reset();f.object._onUpdate({},{});assert.equal(f.token.texture.src,'hurt.webp');assert.equal(f.token.texture.scaleX,base.scaleX);assert.equal(f.token.texture.scaleY,base.scaleY);assert.equal(f.token.texture.anchorY,base.anchorY);
 f.actor.system.attributes.hp.value=50;f.token.reset();f.object._onUpdate({},{});assert.deepEqual(f.token.texture,base);assert.deepEqual(f.token._source,source);assert.equal(f.calls.length,2);assert.equal(f.calls[0].options.animation.duration,600);
 assert.ok(f.calls.every(({change})=>!['x','y','width','height','elevation'].some(key=>key in change)));
});
test('permissions: trusted native owner yes, another owner no, regular player no, GM any; no permission escalation',async()=>{
 const f=fixture(),rules=[rule('hurt')];assert.equal(mayConfigureArt(f.token,f.owner),true);assert.equal(mayConfigureArt(f.token,{id:'other',role:2}),false);assert.equal(mayConfigureArt(f.token,f.player),false);assert.equal(mayConfigureArt(f.token,f.gm),true);assert.equal(mayConfigureArt(f.token,{id:'owner'}),false);
 game.user=f.owner;await saveArtRules(f.token,rules);assert.deepEqual(f.token.patch['flags.'+ID+'.'+ART_FLAG],validateArtRules(rules));game.user={id:'other',role:2};await assert.rejects(saveArtRules(f.token,rules));game.user=f.player;await assert.rejects(saveArtRules(f.token,rules));
});
test('native token permission denial is respected even when actor ownership is present',()=>{
 const f=fixture();f.token.actor.testUserPermission=()=>true;f.token.canUserModify=()=>false;assert.equal(mayConfigureArt(f.token,f.owner),false);
});
test('regular players cannot edit, delete or replace the rules namespace; unrelated flags are unaffected',()=>{
 const f=fixture();f.token.flags[ID][ART_FLAG]=[rule('hurt')];for(const patch of [{['flags.'+ID+'.'+ART_FLAG]:[]},{flags:{[ID]:{['-='+ART_FLAG]:null}}},{['flags.-='+ID]:null},{flags:{[ID]:null}},{flags:null}])assert.equal(guardArtEdit(f.token,patch,f.player),false);
 assert.equal(guardArtEdit(f.token,{flags:{[ID]:{other:'unchanged'}}},f.player),undefined);assert.equal(guardArtEdit(f.token,{['flags.'+ID+'.'+ART_FLAG]:[rule('hurt')]},f.owner),undefined);
});
test('no lower rule contributes fields; priority reorder and effect removal select a complete appearance',()=>{
 const f=fixture(),a=rule('first'),b=rule('second',{scale:4,offsetX:70});
 assert.deepEqual(winningAppearance([a,b],f.actor,base).texture,{...base,src:'first.webp'});assert.equal(winningAppearance([b,a],f.actor,base).texture.scaleX,-4);
 f.actor.itemTypes.condition=[{slug:'prone',active:false}];assert.equal(ruleMatches(rule('prone',{trigger:'condition',condition:'prone'}),f.actor),false);f.actor.itemTypes.condition[0].active=true;assert.equal(ruleMatches(rule('prone',{trigger:'condition',condition:'prone'}),f.actor),true);
});
test('effects match persistent source identity, not names; expired/inactive effects do not match',()=>{
 const f=fixture(),effectRule=rule('form',{trigger:'effect',effect:'Compendium.test.effects.Item.form'});const effect={name:'Renamed Form',_stats:{compendiumSource:effectRule.effect}};f.actor.itemTypes.effect=[effect];assert.equal(ruleMatches(effectRule,f.actor),true);effect.isExpired=true;assert.equal(ruleMatches(effectRule,f.actor),false);effect.isExpired=false;effect.active=false;assert.equal(ruleMatches(effectRule,f.actor),false);effect.active=true;effect._stats.compendiumSource='Other';effect.name='form';assert.equal(ruleMatches(effectRule,f.actor),false);
});
test('fixed and percent thresholds are strict, use max HP, and never add temporary HP or match invalid data',()=>{
 const f=fixture();f.actor.system.attributes.hp={value:20,max:40,temp:100};assert.equal(ruleMatches(rule('half'),f.actor),false);assert.equal(ruleMatches(rule('hp',{hpMode:'fixed',threshold:21}),f.actor),true);assert.equal(ruleMatches(rule('hp',{hpMode:'fixed',threshold:20}),f.actor),false);f.actor.system.attributes.hp.max=0;assert.equal(ruleMatches(rule('half'),f.actor),false);
});
test('initial scene appearance and identical rules do not animate; real changes do; instant does not stop movement',()=>{
 const f=fixture();f.token.flags[ID][ART_FLAG]=[rule('hurt')];f.token.reset();rememberDisplayedArt(f.object);f.object._onUpdate({name:'rename'},{custom:true});assert.equal(f.calls[0].options.animation,undefined);
 f.token.flags[ID][ART_FLAG]=[rule('same',{image:'hurt.webp'})];f.token.reset();f.object._onUpdate({},{});assert.equal(f.calls[1].options.animation,undefined);
 f.token.flags[ID][ART_FLAG]=[rule('different',{transition:'instant'})];f.token.reset();f.object._onUpdate({},{});assert.equal(f.calls[2].options.animate,true);assert.equal(f.calls[2].options.animation.duration,0);assert.ok(f.calls[2].options.animation.name.startsWith('kpa-token-art-'));
});
test('tokens without rules pass native data/options through unchanged; deleting all rules restores the source',()=>{
 const f=fixture(),change={x:101},options={animation:{duration:42}};f.token.reset();rememberDisplayedArt(f.object);f.object._onUpdate(change,options);assert.equal(f.calls[0].change,change);assert.equal(f.calls[0].options,options);
 f.token.flags[ID][ART_FLAG]=[rule('hurt')];f.token.reset();f.object._onUpdate({},{});f.token.flags[ID][ART_FLAG]=[];f.token.reset();f.object._onUpdate({},{});assert.deepEqual(f.token.texture,base);
});
test('dynamic rings use the winning artwork too, and restore their own subject on exit',()=>{
 const f=fixture();f.token._source.ring={enabled:true,subject:{texture:'ring-base.webp',scale:1}};f.token.ring=structuredClone(f.token._source.ring);f.token.flags[ID][ART_FLAG]=[rule('form')];f.token.reset();assert.equal(f.token.ring.subject.texture,'form.webp');rememberDisplayedArt(f.object);f.actor.system.attributes.hp.value=100;f.token.reset();f.object._onUpdate({},{});assert.equal(f.token.ring.subject.texture,'ring-base.webp');assert.equal(f.calls[0].change.ring.subject.texture,'ring-base.webp');assert.equal(f.token._source.ring.subject.texture,'ring-base.webp');
});
test('invalid image rules are rejected without writes and editor markup escapes image/effect labels',()=>{
 fixture();for(const extra of [{image:'javascript:alert(1)'},{scale:0},{threshold:101},{offsetX:NaN},{duration:30001},{animation:'unsupported'}])assert.throws(()=>validateArtRules([rule('bad',extra)]));
 const html=ruleEditorHTML(rule('safe',{image:'\"><script>bad</script>',effectLabel:'<b>bad</b>'}),0,{});assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('data-art-action="up"'));
});
test('prototype configuration saves only prototype flags through its owning actor',async()=>{
 const f=fixture();let patch;f.actor.update=async value=>{patch=value;};const prototype={parent:f.actor,actor:f.actor};game.user=f.gm;await saveArtRules(prototype,[rule('hurt')]);assert.deepEqual(Object.keys(patch),['prototypeToken.flags.'+ID+'.'+ART_FLAG]);
});
test('editor numeric blanks inherit base fields and duration converts seconds to milliseconds',()=>{
 fixture();const draft=[rule('one')],values={trigger:'hp',hpMode:'percent',threshold:'50',image:'hurt.webp',scale:'',offsetX:'0',offsetY:'-10',transition:'animated',animation:'fade',duration:'1.5'};
 const row={dataset:{artRule:'one'},querySelectorAll:()=>Object.entries(values).map(([key,value])=>({dataset:{artField:key},value})),querySelector:()=>null};
 const [result]=readEditorRules({querySelectorAll:()=>[row]},draft);assert.equal(result.scale,null);assert.equal(result.offsetX,0);assert.equal(result.offsetY,-10);assert.equal(result.duration,1500);
});

test('actor/effect hooks batch updates, preserve moving pose, initialize scenes without a transition, and install once',async()=>{
 const f=fixture(),hooks=new Map(),previous=globalThis.Hooks;globalThis.canvas={scene:{tokens:[f.token]}};
 globalThis.Hooks={on:(name,fn)=>{const list=hooks.get(name)??[];list.push(fn);hooks.set(name,list);},once:()=>{}};
 f.token.flags[ID][ART_FLAG]=[rule('hurt')];
 try{
  installTokenArt();installTokenArt();assert.equal(hooks.get('updateActor').length,1);assert.equal(hooks.get('renderTokenConfig').length,1);
  hooks.get('canvasInit')[0]();hooks.get('drawToken')[0](f.object);assert.equal(f.calls.length,0);
  f.actor.system.attributes.hp.value=100;f.object.movementAnimationPromise=Promise.resolve();f.token.x=123;f.token.y=234;
  const nativeReset=f.token.reset;let resets=0;f.token.reset=()=>{resets++;f.token.x=f.token._source.x;f.token.y=f.token._source.y;nativeReset();};
  hooks.get('updateActor')[0](f.actor,{'system.attributes.hp.value':100});hooks.get('updateActor')[0](f.actor,{'system.attributes.hp.value':100});await Promise.resolve();
  assert.equal(resets,1);assert.equal(f.token.x,123);assert.equal(f.token.y,234);assert.equal(f.token.texture.src,'normal.webp');assert.equal(f.calls.length,1);assert.equal(f.token._source.x,100);
  hooks.get('updateActor')[0](f.actor,{name:'new name'});await Promise.resolve();assert.equal(resets,1);
 }finally{globalThis.Hooks=previous;}
});

test('simultaneous native movement retains its own duration; the artwork animates only texture on an independent native channel',()=>{
 const f=fixture();f.token.flags[ID][ART_FLAG]=[rule('hurt')];f.token.reset();rememberDisplayedArt(f.object);f.actor.system.attributes.hp.value=100;f.token.reset();const animations=[];f.object.animate=(target,options)=>{animations.push({target,options});};
 const move={x:500,y:600},options={animation:{duration:2400,name:'movement'}};f.object._onUpdate(move,options);
 assert.equal(f.calls[0].options,options);assert.equal(f.calls[0].change.x,500);assert.equal(f.calls[0].change.y,600);assert.equal(animations.length,1);assert.deepEqual(Object.keys(animations[0].target),['texture']);assert.equal(animations[0].options.duration,600);assert.notEqual(animations[0].options.name,'movement');assert.equal(f.token._source.x,100);
});

test('native TokenConfig mounts one collapsed inline editor in the Appearance body, never navigation, respecting Trusted ownership',()=>{
 const f=fixture(),previous={Hooks:globalThis.Hooks,document:globalThis.document};const handlers=new Map(),listeners=new Map(),value={value:''},list={innerHTML:''};let added=0,section;
 const editor={querySelector:s=>s==='[data-art-value]'?value:s==='[data-art-list]'?list:null,querySelectorAll:()=>[],addEventListener:(name,fn)=>listeners.set(name,fn)};
 globalThis.Hooks={on:(name,fn)=>handlers.set(name,fn)};globalThis.document={createElement:tag=>{assert.equal(tag,'details');section={dataset:{},querySelector:s=>s==='.kpa-art-editor'?editor:null};return section;}};
 const root={querySelector:selector=>{assert.notEqual(selector,'[data-tab="appearance"]','do not select the nav link');return selector==='[data-kpa-art-config]'?added?{}:null:selector==='.tab[data-tab="appearance"]'?{append:()=>added++}:null;}};
 try{installTokenArtUI();game.user=f.player;handlers.get('renderTokenConfig')({document:f.token},root);assert.equal(added,0);assert.throws(()=>mountTokenArtEditor(editor,f.token));game.user={id:'other',role:2};handlers.get('renderTokenConfig')({document:f.token},root);assert.equal(added,0);game.user=f.owner;handlers.get('renderTokenConfig')({document:f.token},root);handlers.get('renderTokenConfig')({document:f.token},root);assert.equal(added,1);assert.equal(!!section.open,false);assert.match(section.innerHTML,/<summary>Advanced Token Image Settings<\/summary>/);assert.match(section.innerHTML,/data-dtype="JSON"/);assert.ok(section.innerHTML.includes('name="flags.'+ID+'.'+ART_FLAG+'"'));assert.deepEqual(JSON.parse(value.value),[]);assert.ok(listeners.has('drop'));
 f.token.flags[ID][ART_FLAG]=[rule('hurt')];added=0;handlers.get('renderPrototypeTokenConfig')({document:f.token},root);assert.deepEqual(JSON.parse(value.value),[rule('hurt')]);
 }finally{Object.assign(globalThis,previous);}
});

test('repeated native preparation does not accumulate offsets or overwrite another native Token Image rule when none of these rules match',()=>{
 const f=fixture();f.token.flags[ID][ART_FLAG]=[rule('hurt',{offsetX:10})];
 const native=wrapArtPreparation(function(){this.texture={...this._source.texture,src:'native-form.webp'};});
 native.call(f.token);assert.equal(f.token.texture.src,'hurt.webp');assert.equal(f.token.texture.anchorX,.4);native.call(f.token);assert.equal(f.token.texture.anchorX,.4);
 f.actor.system.attributes.hp.value=100;native.call(f.token);assert.equal(f.token.texture.src,'native-form.webp');assert.deepEqual(f.token._source.texture,base);
});

test('partial/flattened namespace edits cannot bypass rule permissions, and tokens without rules retain ordinary flag handling',()=>{
 const f=fixture();assert.equal(guardArtEdit(f.token,{flags:null},f.player),undefined);
 assert.equal(guardArtEdit(f.token,{['flags.'+ID]:{[ART_FLAG]:[rule('hurt')]}},f.player),false);
 assert.equal(guardArtEdit(f.token,{['flags.'+ID+'.'+ART_FLAG+'.0.image']:'other.webp'},f.player),false);
});

test('configured but unmatched rules preserve native Token Image transitions; active winners replace lower native transition metadata',()=>{
 const f=fixture();f.actor.system.attributes.hp.value=100;f.token.flags[ID][ART_FLAG]=[rule('hurt')];f.token.reset();rememberDisplayedArt(f.object);
 f.token.texture.src='native-polymorph.webp';const native={texture:{src:'native-polymorph.webp',animation:{duration:333}}},options={animate:true};f.object._onUpdate(native,options);assert.equal(f.calls[0].change,native);assert.equal(f.calls[0].options,options);
 f.actor.system.attributes.hp.value=20;f.token.reset();f.object._onUpdate({texture:{src:'hurt.webp',animation:{duration:999}}},{});assert.equal(f.calls[1].change.texture.animation,undefined);assert.equal(f.calls[1].options.animation.duration,600);
});

test('compact rule headers retain ordering controls outside the collapsed body and safely display optional names',()=>{
 fixture();const html=ruleEditorHTML(rule('hurt',{name:'<Hurt>'}),0,{}),summary=html.match(/<summary>(.*?)<\/summary>/s)[1];assert.match(html,/^<details class="kpa-art-rule"/);assert.doesNotMatch(html.split('>')[0],/\bopen\b/);assert.ok(summary.includes('&lt;Hurt&gt;'));for(const action of ['up','down','delete'])assert.ok(summary.includes('data-art-action="'+action+'"'));assert.ok(!summary.includes('data-art-field="trigger"'));assert.ok(html.includes('class="kpa-art-body"'));assert.match(ruleEditorHTML(rule('new'),0,{}, {open:true}).split('>')[0],/\bopen\b/);assert.equal(artRuleName({},1),'Rule 2');
});
test('optional rule names survive validation and native save without changing priority or matching behavior',async()=>{
 const f=fixture();const rules=[rule('first',{name:'  Injured  '}),rule('second')];const clean=validateArtRules(rules);assert.equal(clean[0].name,'Injured');assert.equal(clean[1].name,undefined);await saveArtRules(f.token,rules);assert.equal(f.token.patch['flags.'+ID+'.'+ART_FLAG][0].name,'Injured');assert.equal(winningAppearance(clean,f.actor,base).rule.id,'first');assert.throws(()=>validateArtRules([rule('bad',{name:'x'.repeat(121)})]));
});
test('clicking a rule name renames inline; Enter commits and Escape restores without submitting the token form',()=>{
 const f=fixture();f.token.flags[ID][ART_FLAG]=[rule('hurt')];const listeners={},value={value:''},list={innerHTML:''};let prevented=0;
 const row={dataset:{artRule:'hurt'},open:false,querySelectorAll:s=>s==='[data-art-field]'?[input,{dataset:{artField:'duration'},value:'.6'}]:[],querySelector:s=>s==='[data-art-field=trigger]'?{value:'hp'}:s==='[data-art-name-input]'?input:s==='[data-art-action=rename]'?button:null};
 const button={dataset:{artAction:'rename'},hidden:false,closest:s=>s==='[data-art-rule]'?row:button,focus(){}};
 const input={dataset:{artField:'name'},hidden:true,value:'',closest:()=>row,matches:s=>s==='[data-art-name-input]',focus(){},select(){}};
 const root={querySelector:s=>s==='[data-art-value]'?value:list,querySelectorAll:()=>[row],addEventListener:(name,fn)=>listeners[name]=fn};mountTokenArtEditor(root,f.token);
 const event=target=>({target,preventDefault(){prevented++;},stopPropagation(){}});listeners.click(event(button));assert.equal(input.hidden,false);assert.equal(button.hidden,true);input.value='Injured look';listeners.keydown({...event(input),key:'Enter'});assert.equal(JSON.parse(value.value)[0].name,'Injured look');assert.equal(button.textContent,'Injured look');assert.equal(input.hidden,true);assert.equal(row.open,false);
 listeners.click(event(button));input.value='Discard this';listeners.keydown({...event(input),key:'Escape'});assert.equal(JSON.parse(value.value)[0].name,'Injured look');assert.equal(prevented,4);
});
