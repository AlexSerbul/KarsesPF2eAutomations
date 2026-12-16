import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MODULE_ID as ID} from '../scripts/settings.mjs';
import {LEGEND_FEATS,makeLegendEffect,EFFECT_UUID,legendCompendiumItems,grounded,legendCondition,conditionValue,counteractResult,runtimeEffect} from '../scripts/legend-policy.mjs';
import {setEternalChoice,legendDailies,assignBodyguard,bodyguardChargeEffects,bodyguardAllies,bodyguardRow,restoreBodyguardSelection,processLegendDaily,nativeDailiesAPI,installLegendDailies,bodyguardPresentation,repairLegendPresentation} from '../scripts/legend-dailies.mjs';
import {wrapLegendCheck,reduceCreatedCondition,reduceUpdatedCondition,tagEternalGrantSource,preventProne,prepareGroundContact,adaptImmovable} from '../scripts/legend-protection.mjs';
import {reduceMemoryCondition,wrapOblivionDeath,wrapIgnoreTerrain,immovableStepMessage} from '../scripts/legend.mjs';
import {OblivionService,prepareOblivionHP,oblivionState,oblivionStrikeDamage,wrapOblivionDamage,installOblivion,wrapWorkbenchZeroHP,installWorkbenchOblivion,wrapWorkbenchHookOn,wrapWorkbenchHookOff} from '../scripts/oblivion.mjs';
import {activateEyes,activateUnstoppable,applyLegendEffect,nativeFreeAction} from '../scripts/legend-actions.mjs';
import {counteractStatistic,receiveGrant,verifiedTruesight,resolveEyesCounteract} from '../scripts/eyes-eternity.mjs';
import {actionMacroDocuments,actionDragData} from '../scripts/action-shortcuts.mjs';
const get=(o,p)=>p.split('.').reduce((v,k)=>v?.[k],o);
function set(o,p,value){const keys=p.split('.');let at=o;for(const key of keys.slice(0,-1))at=at[key]??={};at[keys.at(-1)]=value;}
function fixture(){
 let number=0;const docs=new Map(),cards=[],messages=new Map(),notices=[];
 function document(data,actor){
  const d=structuredClone(data);d.id=d._id??'item'+(++number);d.uuid=(actor?.uuid??'Item')+'.Item.'+d.id;d.actor=actor;d._stats??={};
  d.getFlag=(id,key)=>d.flags?.[id]?.[key];d.setFlag=async(id,key,v)=>set(d,'flags.'+id+'.'+key,structuredClone(v));
  d.updateSource=patch=>{for(const [k,v]of Object.entries(patch))set(d,k,structuredClone(v));};
  d.update=async patch=>{d.updateSource(patch);return d;};d.toObject=()=>{const {actor,...raw}=d;return JSON.parse(JSON.stringify(raw));};d.isOfType=(...types)=>types.includes(d.type);
  Object.defineProperty(d,'slug',{get:()=>d.system?.slug});Object.defineProperty(d,'value',{get:()=>d.system?.value?.value});
  docs.set(d.uuid,d);return d;
 }
 function actor(id,features=[]){
  const a={uuid:'Actor.'+id,id,name:id,flags:{},level:20,isOwner:true,statuses:new Set(),rollOptions:{all:{}},items:new Map(),itemTypes:{effect:[],condition:[],feat:[]},system:{details:{alliance:'party'},attributes:{hp:{value:30,max:100}},resources:{mythicPoints:{value:2,max:3}}},prototypeToken:{texture:{src:'token-'+id+'.webp'}}};
  a.getFlag=(id,key)=>a.flags[id]?.[key];a.setFlag=async(id,key,v)=>set(a,'flags.'+id+'.'+key,structuredClone(v));
  a.update=async patch=>{for(const[k,v]of Object.entries(patch))set(a,k,structuredClone(v));return a;};
  a.createEmbeddedDocuments=async(_type,data)=>data.map(raw=>{const d=document(raw,a);a.items.set(d.id,d);a.itemTypes[d.type].push(d);return d;});
  a.deleteEmbeddedDocuments=async(_type,ids)=>{for(const id of ids){const d=a.items.get(id);if(d){a.items.delete(id);a.itemTypes[d.type].splice(a.itemTypes[d.type].indexOf(d),1);}}};
  a.getCondition=slug=>a.itemTypes.condition.find(c=>c.slug===slug);a.hasCondition=slug=>!!a.getCondition(slug);
  a.increaseCondition=async(slug,{value=1}={})=>{const old=a.getCondition(slug);return old?old.update({'system.value.value':value}):(await a.createEmbeddedDocuments('Item',[{type:'condition',system:{slug,value:{value}}}]))[0];};
  a.testUserPermission=(user,level)=>user.isGM||user.id==='owner'&&a.isOwner;
  a.isAllyOf=b=>a.system.details.alliance===b.system.details.alliance;
  a.isEnemyOf=b=>a.system.details.alliance!==b.system.details.alliance;
  a.applyDamage=async({damage})=>a.update({'system.attributes.hp.value':Math.max(0,Math.min(a.hitPoints.max,a.hitPoints.value-damage))});
  Object.defineProperty(a,'hitPoints',{get:()=>a.system.attributes.hp});
  a.itemTypes.feat=features.map(slug=>document({type:'feat',_id:LEGEND_FEATS[slug],system:{slug},toMessage:null},a));
  for(const feat of a.itemTypes.feat)feat.toMessage=async()=>cards.push(feat.slug);
  a.getActiveTokens=()=>[a.token];docs.set(a.uuid,a);return a;
 }
 const a=actor('a',Object.keys(LEGEND_FEATS)),b=actor('b'),c=actor('c');
 const scene={id:'scene',uuid:'Scene.scene',tokens:[]};
 for(const who of [a,b,c]){who.token={uuid:scene.uuid+'.Token.'+who.id,id:who.id,actor:who,parent:scene,texture:{src:'scene-'+who.id+'.webp'},object:{controlled:who===a,distanceTo:()=>10}};docs.set(who.token.uuid,who.token);scene.tokens.push(who.token);}
 const gm={id:'gm',isGM:true,active:true},owner={id:'owner',isGM:false,active:true},users=[gm,owner];users.activeGM=gm;users.get=id=>users.find(u=>u.id===id);
 globalThis.game={user:gm,users,actors:[a,b,c],messages,time:{worldTime:50},combat:{started:true,combatant:{initiative:20}},pf2e:{settings:{variants:{pwol:{enabled:false}}},actions:new Map()},modules:new Map([[ID,{api:{}}]])};
 class NativeAction{constructor(data){Object.assign(this,data);}async use(options){cards.push({cost:this.cost,slug:this.slug,actors:options.actors.map(a=>a.uuid)});}}
 game.actors.party={members:[a,b,c]};
 game.pf2e.actions.set('step',new NativeAction({cost:1,name:'Step',description:'Step',slug:'step'}));game.pf2e.actions.set('stride',new NativeAction({cost:1,name:'Stride',description:'Stride',slug:'stride'}));
 globalThis.canvas={ready:true,scene,tokens:{controlled:[{document:a.token}]},perception:{update(){}}};
 globalThis.fromUuid=async uuid=>docs.get(uuid)??Object.keys({eternal:1,eyes:1,stance:1,cooldown:1,oblivion:1}).map(makeLegendEffect).find(t=>t._stats.compendiumSource===uuid);
 globalThis.foundry={utils:{randomID:()=>('random'+(++number))},applications:{api:{DialogV2:{confirm:async()=>true,wait:async()=>true}}}};
 globalThis.ui={notifications:{info:m=>notices.push(m),warn:m=>notices.push(m),error:m=>notices.push(m)}};
 globalThis.ChatMessage={getSpeaker:({actor})=>({actor:actor.id}),create:async data=>{const m={...data,id:'msg'+(++number),author:gm,getFlag:(id,key)=>m.flags?.[id]?.[key],setFlag:async(id,key,value)=>set(m,'flags.'+id+'.'+key,structuredClone(value)),update:async patch=>Object.assign(m,patch)};messages.set(m.id,m);return m;}};
 globalThis.Roll=class {constructor(formula){this.formula=formula;this.total=48;}async evaluate(){return this;}async toMessage(data){cards.push({formula:this.formula,...data});}};
 return {a,b,c,docs,cards,messages,document,notices,gm};
}
test('new compendium effects have stable IDs, native immunity/proficiency rules and bounded durations',()=>{
 const docs=legendCompendiumItems();assert.equal(docs.length,5);assert.ok(docs.every(d=>d._id.length===16));
 assert.deepEqual(makeLegendEffect('oblivion').system.rules,[]);
 assert.equal(makeLegendEffect('cooldown').system.duration.value,10);assert.equal(makeLegendEffect('cooldown').system.duration.unit,'minutes');
 assert.equal(makeLegendEffect('eyes').system.rules.find(r=>r.key==='Sense').range,60);
});
test('Eternal Legend daily refresh reuses one effect; changing the choice does not extend the day',async()=>{
 const {a}=fixture();await setEternalChoice(a,'clumsy',true);const effect=a.itemTypes.effect[0],id=effect.id;
 game.time.worldTime=100;await setEternalChoice(a,'drained');assert.equal(legendCondition(a),'drained');assert.equal(effect.system.start.value,50);
 await setEternalChoice(a,'enfeebled',true);assert.equal(effect.system.start.value,100);assert.equal(a.itemTypes.effect.length,1);assert.equal(effect.id,id);
 await assert.rejects(setEternalChoice(a,'frightened'),/Choose/);
});
test('Eternal Legend reduces only newly gained chosen conditions, without reducing removals or unrelated conditions',async()=>{
 const {a,document}=fixture();await setEternalChoice(a,'clumsy');
 const c=document({type:'condition',system:{slug:'clumsy',value:{value:2}}},a);reduceCreatedCondition(c);assert.equal(c.value,1);
 const one=document({type:'condition',system:{slug:'clumsy',value:{value:1}}},a);assert.equal(reduceCreatedCondition(one),false);
 const other=document({type:'condition',system:{slug:'enfeebled',value:{value:3}}},a);reduceCreatedCondition(other);assert.equal(other.value,3);
 const up={'system.value.value':4};reduceUpdatedCondition(c,up);assert.equal(up['system.value.value'],3);
 const down={'system.value.value':0};reduceUpdatedCondition(c,down);assert.equal(down['system.value.value'],0);
});
test('in-memory condition grants remember reduction at acquisition and do not regain a level when the daily choice changes',async()=>{
 const {a,document}=fixture();await setEternalChoice(a,'clumsy');
 const parent=document({type:'effect',system:{rules:[{key:'GrantItem',inMemoryOnly:true,uuid:'Compendium.pf2e.conditionitems.Item.i3OJZU2nk64Df3xm'}]}},a);
 tagEternalGrantSource(parent);assert.equal(parent.getFlag(ID,'eternalGrantedReduction').clumsy,true);
 await setEternalChoice(a,'drained');const child=document({type:'condition',system:{slug:'clumsy',value:{value:1}}},a);child.inMemoryOnly=true;child.appliedBy=parent;child.active=true;
 reduceMemoryCondition(child);assert.equal(child.value,0);assert.equal(child.active,false);
 const dynamic=document({type:'effect',system:{rules:[{key:'GrantItem',inMemoryOnly:true,predicate:['later'],uuid:'Compendium.pf2e.conditionitems.Item.4D2KBtexWXa6oUMR'}]}},a);
 tagEternalGrantSource(dynamic);assert.equal(dynamic.getFlag(ID,'eternalGrantedReduction'),undefined,'unknown delayed grants are not guessed');
});
test('selected-condition saves get the native success-to-critical-success adjustment without altering unrelated saves',async()=>{
 const {a,document}=fixture();await setEternalChoice(a,'drained');
 const item=document({type:'spell',system:{description:{value:'@UUID[Compendium.pf2e.conditionitems.Item.Drained]'}}});
 const wrapped=wrapLegendCheck((_check,c)=>c),context={type:'saving-throw',actor:a,origin:{item},options:[],dosAdjustments:[{adjustments:{criticalFailure:{amount:1,label:'native'}}}]};
 const next=wrapped({},context);assert.equal(next.dosAdjustments.at(-1).adjustments.success.amount,'criticalSuccess');assert.equal(next.dosAdjustments.length,2);assert.equal(context.dosAdjustments.length,1);
 assert.equal(wrapped({}, {...context,origin:{item:{system:{description:{value:'Clumsy'}}}}}).dosAdjustments.length,1);
});
test('Immovable Object protects only while grounded and respects the stance toggle, flight and hover',async()=>{
 const {a}=fixture();await applyLegendEffect(a,'stance',{source:a.token});
 assert.equal(grounded(a,a.token),true);prepareGroundContact(a);assert.equal(a.rollOptions.all['kpa:immovable-ground-contact'],true);
 a.token.statuses=new Set(['flying']);assert.equal(grounded(a,a.token),false);a.token.statuses.clear();
 a.token.movementAction='hover';assert.equal(grounded(a,a.token),false);delete a.token.movementAction;
 a.itemTypes.effect[0].system.rules[0].value=false;assert.equal(grounded(a,a.token),false);
});
for(const action of ['shove','reposition','trip'])test('Immovable Object turns successful '+action+' into native Failure while preserving critical failure',async()=>{
 const {a,b}=fixture();await applyLegendEffect(b,'stance',{source:b.token});
 const c=wrapLegendCheck((_check,c)=>c)({}, {type:'skill-check',actor:a,target:{actor:b,token:b.token},options:['action:'+action],dc:{value:30}});
 assert.equal(c.dosAdjustments[0].adjustments.success.amount,'failure');assert.equal(c.dosAdjustments[0].adjustments.criticalSuccess.amount,'failure');assert.equal(c.dosAdjustments[0].adjustments.criticalFailure,undefined);
 b.token.statuses=new Set(['flying']);assert.equal(wrapLegendCheck((_check,c)=>c)({}, {...c,dosAdjustments:[]}).dosAdjustments.length,0);
});
test('native stance effects are extended once, preserving unrelated rules, and prevented Prone offers one Step',async()=>{
 const {a,document}=fixture();const stance=document({type:'effect',_stats:{compendiumSource:'Compendium.pf2e.feat-effects.Item.sgRIIdKNXbBAv4dk'},system:{rules:[{key:'Note',text:'custom'}]}},a);
 adaptImmovable(stance);const count=stance.system.rules.length;adaptImmovable(stance);assert.equal(stance.system.rules.length,count);assert.equal(stance.system.rules[0].text,'custom');
 a.itemTypes.effect.push(stance);const prone=document({type:'condition',system:{slug:'prone'}},a),steps=[];
 assert.equal(preventProne(prone,{},(...args)=>steps.push(args)),false);assert.equal(steps.length,1);
 a.token.statuses=new Set(['flying']);assert.equal(preventProne(prone,{},()=>assert.fail()),undefined);
});
test('free Step/Stride use a native action instance with free cost and never mutate the registered actions',async()=>{
 const {a,cards}=fixture();await nativeFreeAction('step',a);await nativeFreeAction('stride',a);
 assert.deepEqual(cards.map(c=>c.cost),['free','free']);assert.equal(game.pf2e.actions.get('step').cost,1);
});

test('prevented Prone produces an attributed public notification without a player activation request',()=>{
 const {a}=fixture(),message=immovableStepMessage(a,'attempt');
 assert.deepEqual(message.whisper,[]);assert.equal(message.blind,false);
 assert.equal(message.speaker.actor,a.id);assert.match(message.content,/Step as a free action/);
 assert.equal(message.flags[ID].legendStep.user,undefined);
});

test('Oblivion death getter chains exactly once on every branch so libWrapper cannot unregister it',()=>{
 const {a,b}=fixture();let calls=0;
 const wrapped=wrapOblivionDeath(function(){calls++;assert.ok(this===a||this===b);return true;});
 assert.equal(wrapped.call(a),true);assert.equal(calls,1);
 a.system.attributes.hp.value=0;a.flags[ID]={oblivion:{active:true}};
 assert.equal(wrapped.call(a),false);assert.equal(calls,2);
 a.statuses.add('dead');assert.equal(wrapped.call(a),true);assert.equal(calls,3);
 assert.equal(wrapped.call(b),true);assert.equal(calls,4);
});
test('Bodyguard dailies reuse the native effect and replace only this guardian’s charge',async()=>{
 const {a,b,c,docs}=fixture();const template={type:'effect',_stats:{compendiumSource:'Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm'},system:{duration:{value:1,unit:'days'},rules:[{key:'EphemeralEffect',affects:'origin',selectors:['attack-roll']}]}};
 docs.set('Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm',template);
 await assignBodyguard({actor:a.uuid,charge:b.uuid},game.user);assert.equal(bodyguardChargeEffects(b,a.uuid).length,1);
 const effect=bodyguardChargeEffects(b,a.uuid)[0];assert.equal(effect.system.context.origin.actor,a.uuid);assert.equal(effect.system.rules[0].key,'EphemeralEffect');
 await assignBodyguard({actor:a.uuid,charge:b.uuid},game.user);assert.equal(bodyguardChargeEffects(b,a.uuid).length,1);
 await assignBodyguard({actor:a.uuid,charge:c.uuid},game.user);assert.equal(bodyguardChargeEffects(b,a.uuid).length,0);assert.equal(bodyguardChargeEffects(c,a.uuid).length,1);
 await assert.rejects(assignBodyguard({actor:a.uuid,charge:a.uuid},game.user),/active party/);
});
test('daily adapter uses the public two-routine Dailies schema and distinct ally selections',()=>{
 const {a,b}=fixture();const d=legendDailies(()=>{});assert.equal(d.length,2);assert.ok(d.every(x=>x.key.startsWith(ID+'.')&&typeof x.rows==='function'&&typeof x.process==='function'));
 assert.ok(bodyguardAllies(a).includes(b));assert.ok(d[0].rows(a)[0].options.every(o=>o.value!==a.uuid));
 assert.deepEqual(d[1].rows()[0].options.map(o=>o.value),['clumsy','drained','enfeebled']);
});
test('Eyes activation spends one Mythic Point once, uses native mythic Perception and creates the GM counteract card',async()=>{
 const {a,messages}=fixture();await activateEyes(a,a.token);await activateEyes(a,a.token);
 assert.equal(a.system.resources.mythicPoints.value,1);assert.equal(a.itemTypes.effect.length,1);
 assert.equal(a.itemTypes.effect[0].system.rules.find(r=>r.type==='proficiency').value,30);
 assert.ok([...messages.values()].some(m=>m.getFlag(ID,'eyesActor')===a.uuid));
 const data=runtimeEffect(makeLegendEffect('eyes'),a);game.pf2e.settings.variants.pwol.enabled=true;
 assert.equal(runtimeEffect(makeLegendEffect('eyes'),a).system.rules.find(r=>r.type==='proficiency').value,10);assert.equal(data.system.duration.value,1);
});
test('Eyes activation does not spend a point when its compendium effect is unavailable',async()=>{
 const {a}=fixture();const original=fromUuid;globalThis.fromUuid=async uuid=>uuid===EFFECT_UUID('eyes')?null:original(uuid);
 await assert.rejects(activateEyes(a,a.token),/unavailable/);assert.equal(a.system.resources.mythicPoints.value,2);
});
test('counteract uses native spellcasting when available, otherwise the best relevant prepared tradition skill',()=>{
 const {a}=fixture();const stat=(label,mod)=>({label,mod,check:{mod,roll(){}},clone(data){return {...this,cloned:data};}});
 const skills={arcana:stat('Arcana',25),religion:stat('Religion',29),occultism:stat('Occultism',31),nature:stat('Nature',28)};a.getStatistic=s=>skills[s];
 assert.equal(counteractStatistic(a,['arcane','divine']).label,'Religion');assert.equal(counteractStatistic(a,['arcane','divine','occult','primal']).label,'Occultism');
 assert.deepEqual(counteractStatistic(a,['primal']).cloned.domains,['counteract-check']);
 a.spellcasting={contents:[{tradition:'arcane',counteraction:stat('Native counteract',20)}]};assert.equal(counteractStatistic(a,['arcane','occult']).label,'Native counteract');
});
test('counteract rank limits follow all four native degrees',()=>{
 assert.equal(counteractResult(3,5,8),true);assert.equal(counteractResult(3,5,9),false);
 assert.equal(counteractResult(2,5,6),true);assert.equal(counteractResult(2,5,7),false);
 assert.equal(counteractResult(1,5,4),true);assert.equal(counteractResult(1,5,5),false);assert.equal(counteractResult(0,10,1),false);
});
test('verified Truesight grants require GM authorship and the current unexpired effect/source revision',async()=>{
 const {a,b,document}=fixture();await applyLegendEffect(a,'eyes',{source:a.token});
 const invisible=document({type:'effect',system:{slug:'kwm-invisibility'},_stats:{modifiedTime:20}},b);b.itemTypes.effect.push(invisible);
 const data={actor:a.uuid,eye:a.itemTypes.effect[0].uuid,effect:invisible.uuid,stamp:20,success:true};
 receiveGrant({author:{isGM:false},whisper:['gm'],getFlag:()=>data},{refresh:false});assert.equal(verifiedTruesight(a.token,b.token),false);
 receiveGrant({author:game.user,whisper:['gm'],getFlag:()=>data},{refresh:false});assert.equal(verifiedTruesight(a.token,b.token),true);
 invisible._stats.modifiedTime++;assert.equal(verifiedTruesight(a.token,b.token),false);invisible._stats.modifiedTime--;
 receiveGrant({author:game.user,whisper:['gm'],getFlag:()=>({...data,success:false})},{refresh:false});assert.equal(verifiedTruesight(a.token,b.token),false);
});
test('Unstoppable Force dismisses the stance once, posts a native free Stride and eruption, and installs a token-image cooldown',async()=>{
 const {a,cards}=fixture();await applyLegendEffect(a,'stance',{source:a.token});await activateUnstoppable(a,a.token);
 assert.equal(a.itemTypes.effect.some(e=>e.getFlag(ID,'legendEffect')==='stance'),false);
 const cd=a.itemTypes.effect.find(e=>e.getFlag(ID,'legendEffect')==='cooldown');assert.equal(cd.system.duration.value,10);assert.equal(cd.img,a.token.texture.src);
 assert.ok(cards.some(c=>c.slug==='stride'&&c.cost==='free'));assert.ok(cards.includes('unstoppable-force'));
 await applyLegendEffect(a,'stance',{source:a.token});await assert.rejects(activateUnstoppable(a,a.token),/cooldown/);
});
test('Unstoppable Force cancelled before Dismiss spends nothing; after Dismiss it retains its cooldown',async()=>{
 const {a,cards}=fixture();await applyLegendEffect(a,'stance',{source:a.token});foundry.applications.api.DialogV2.confirm=async()=>false;
 await activateUnstoppable(a,a.token);assert.equal(a.itemTypes.effect.length,1);
 foundry.applications.api.DialogV2.confirm=async()=>true;foundry.applications.api.DialogV2.wait=async()=>null;
 await activateUnstoppable(a,a.token);assert.equal(a.itemTypes.effect[0].getFlag(ID,'legendEffect'),'cooldown');assert.ok(!cards.includes('unstoppable-force'));
});
test('terrain adapter removes only native terrain difficulty while Unstoppable Force and the stance are active',async()=>{
 const {a}=fixture();const effects=[{name:'difficulty',difficulty:3},{name:'other',value:5},{name:'difficulty',difficulty:.5}];
 const wrapped=wrapIgnoreTerrain(()=>effects);assert.equal(wrapped(a.token,{}),effects);
 await applyLegendEffect(a,'stance',{source:a.token});assert.deepEqual(wrapped(a.token,{}),effects.slice(1));
});
test('Fight Through Oblivion begins only on an actual drop to zero, retains zero HP, and blocks ordinary healing',()=>{
 const {a}=fixture();const change={'system.attributes.hp.value':0};prepareOblivionHP(a,change);
 assert.equal(change.flags[ID].oblivion.active,true);assert.equal(change['system.attributes.hp.value'],0);
 a.flags[ID]={oblivion:change.flags[ID].oblivion};a.system.attributes.hp.value=0;
 const healing={system:{attributes:{hp:{value:20}}}};prepareOblivionHP(a,healing);assert.equal(healing.system.attributes.hp.value,0);
 const undo={'system.attributes.hp.value':30};prepareOblivionHP(a,undo,{damageUndo:true});assert.equal(undo['system.attributes.hp.value'],30);
 const dead=wrapOblivionDeath(()=>true);assert.equal(dead.call(a),false);a.statuses.add('dead');assert.equal(dead.call(a),true);
});
test('Fight Through Oblivion advances Wounded only at distinct turn ends, then clears Wounded and applies Unconscious/Dying at four',async()=>{
 const {a}=fixture(),service=new OblivionService();a.system.attributes.hp.value=0;await a.setFlag(ID,'oblivion',{active:true,generation:'one',wounded:0});
 await service.synchronize(a);assert.equal(a.itemTypes.effect[0].getFlag(ID,'legendEffect'),'oblivion');
 await service.endTurn(a,'r1');await service.endTurn(a,'r1');assert.equal(conditionValue(a,'wounded'),1);
 await service.endTurn(a,'r2');await service.endTurn(a,'r3');assert.equal(conditionValue(a,'wounded'),3);
 await service.endTurn(a,'r4');assert.equal(oblivionState(a).active,false);assert.equal(a.hasCondition('wounded'),false);assert.ok(a.hasCondition('unconscious'));assert.equal(conditionValue(a,'dying'),1);
});
test('Fight Through Oblivion healing requires applied foe Strike damage, not a hit roll, fully resisted damage or friendly damage',async()=>{
 const {a,b,docs,cards}=fixture(),service=new OblivionService();a.system.attributes.hp.value=0;b.system.details.alliance='opposition';
 await a.setFlag(ID,'oblivion',{active:true,generation:'one'});await service.synchronize(a);
 const item={uuid:'Actor.a.Item.weapon',isOfType:(...types)=>types.includes('weapon')};docs.set(item.uuid,item);
 const message=await ChatMessage.create({flags:{pf2e:{appliedDamage:{uuid:b.uuid,isHealing:false,updates:[{path:'system.attributes.hp.value',value:5}]},origin:{actor:a.uuid,uuid:item.uuid},context:{type:'damage-taken',options:['action:strike']}}}});
 assert.equal(oblivionStrikeDamage(message),true);assert.equal(oblivionStrikeDamage({flags:{pf2e:{...message.flags.pf2e,appliedDamage:{...message.flags.pf2e.appliedDamage,updates:[]}}}}),false);
 await service.damage(message);await service.damage(message);assert.equal(a.hitPoints.value,48);assert.equal(oblivionState(a).active,false);assert.equal(cards.filter(c=>c.formula==='4d8+30').length,1);
});
test('all five activated features share persistent HUD shortcut commands and check owned feats',async()=>{
 const {a}=fixture(),macros=actionMacroDocuments();assert.equal(macros.length,9);
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor,calls=[];
 game.modules.get(ID).api.legend={useForActor:(...args)=>calls.push(args)};
 for(const action of ['bodyguard','eternal-legend-dedication','immovable-object','eyes-that-see-eternity','unstoppable-force']){
  const drag=actionDragData(action,a),macro=macros.find(m=>drag.fromSidebar.macroUUID.endsWith('.'+m._id));
  assert.equal(macro._id.length,16);await new AsyncFunction('actor','game','ui',macro.command)(a,game,ui);
 }
 assert.equal(calls.length,5);assert.ok(calls.every(c=>c[1]===a));
});

test('daily integration uses the documented game.dailies API and registers only when ready',()=>{
 fixture();const previous=globalThis.Hooks;let ready,calls=0;
 game.dailies={api:{registerCustomDailies(rows){calls++;assert.equal(rows.length,2);}}};
 globalThis.Hooks={on(){},once:(name,fn)=>{assert.equal(name,'ready');ready=fn;}};
 try{assert.equal(nativeDailiesAPI(),game.dailies.api);installLegendDailies(async()=>{});assert.equal(calls,0);ready();ready();assert.equal(calls,1);}finally{globalThis.Hooks=previous;}
});
test('Truesight counteract resolves once and a kept failed reroll revokes its prior perception grant',async()=>{
 const {a,b,messages}=fixture();const eyes=await applyLegendEffect(a,'eyes');
 const store=await ChatMessage.create({flags:{[ID]:{eyesTransaction:{actor:a.uuid,eye:eyes.uuid,effect:b.uuid+'.Item.magic',stamp:1,rank:10,targetRank:10,dc:35}}}});
 const make=async(id,degree)=>{const m=await ChatMessage.create({flags:{pf2e:{context:{options:['kpa:eyes-counteract:'+store.id],dc:{value:35},outcome:degree===2?'success':'criticalFailure'}}}});m.rolls=[{degreeOfSuccess:degree,toJSON:()=>({degree})}];return m;};
 const first=await make('first',2);await resolveEyesCounteract(first);await resolveEyesCounteract(first);
 let grants=[...messages.values()].filter(m=>m.getFlag(ID,'truesightGrant'));assert.equal(grants.length,1);assert.equal(grants[0].getFlag(ID,'truesightGrant').success,true);
 const reroll=await make('reroll',0);await resolveEyesCounteract(reroll);grants=[...messages.values()].filter(m=>m.getFlag(ID,'truesightGrant'));assert.equal(grants.length,2);assert.equal(grants[1].getFlag(ID,'truesightGrant').success,false);
});

test('Bodyguard lists only the native active party: no world allies, other parties, scene duplicates, self or synthetic self',()=>{
 const {a,b,c}=fixture();game.actors.party.members=[a,b,b,{...a,uuid:'Scene.scene.Token.a.Actor.a'}];assert.deepEqual(bodyguardAllies(a).map(a=>a.uuid),[b.uuid]);
 b.testUserPermission=()=>false;assert.deepEqual(bodyguardAllies(a).map(a=>a.uuid),[b.uuid],'party membership does not require Observer ownership of the charge');
 assert.ok(game.actors.includes(c));game.actors.party=null;assert.deepEqual(bodyguardAllies(a),[]);assert.equal(legendDailies(()=>{})[0].condition(a),false);
});
test('Bodyguard rejects a charge outside the active party on GM before changing existing effects',async()=>{
 const {a,b,c}=fixture();game.actors.party.members=[a,b];await assert.rejects(assignBodyguard({actor:a.uuid,charge:c.uuid},game.user),/active party/);assert.equal(b.itemTypes.effect.length,0);assert.equal(c.itemTypes.effect.length,0);
});
test('accepting Bodyguard Dailies applies the native charge and settles its async routine with one success message',async()=>{
 const {a,b,docs}=fixture();docs.set('Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm',{type:'effect',_stats:{compendiumSource:'Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm'},system:{rules:[],duration:{value:1,unit:'days'}}});
 const messages=[],daily=legendDailies(packet=>assignBodyguard(packet,game.user))[0];let disabled=true;
 await Promise.all([daily.process({actor:a,rows:{charge:b.uuid},messages:{add:(group,data)=>messages.push({group,...data})}})]);disabled=false;
 assert.equal(disabled,false);assert.equal(bodyguardChargeEffects(b,a.uuid).length,1);assert.equal(a.getFlag(ID,'bodyguardCharge'),b.uuid);assert.deepEqual(messages,[{group:'routine',label:'Bodyguard',selected:b.name}]);
});
test('a rejected async daily no longer strands Accept; report failure without a false success entry',async()=>{
 const {a,b,notices}=fixture(),notes=[],success=[];const previous=console.error;console.error=()=>{};
 try{const daily=legendDailies(async()=>{throw Error('GM unavailable');})[0];await daily.process({actor:a,rows:{charge:b.uuid},messages:{add:(_,data)=>success.push(data),addRaw:text=>notes.push(text)}});assert.equal(success.length,0);assert.ok(notices.some(m=>m.includes('GM unavailable')));assert.ok(notes[0].includes('preparation failed'));}finally{console.error=previous;}
});
test('failed charge creation preserves the previous charge and its saved identity',async()=>{
 const {a,b,c,docs}=fixture();docs.set('Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm',{type:'effect',_stats:{compendiumSource:'Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm'},system:{rules:[],duration:{value:1,unit:'days'}}});
 await assignBodyguard({actor:a.uuid,charge:b.uuid},game.user);c.createEmbeddedDocuments=async()=>{throw Error('Document creation failed');};await assert.rejects(assignBodyguard({actor:a.uuid,charge:c.uuid},game.user),/creation failed/);assert.equal(bodyguardChargeEffects(b,a.uuid).length,1);assert.equal(a.getFlag(ID,'bodyguardCharge'),b.uuid);
});

test('a missing native Bodyguard effect reports its actual error and settles Dailies instead of rejecting Accept',async()=>{
 const {a,b,notices}=fixture(),previous=console.error;console.error=()=>{};let successful=0;
 try{await legendDailies(packet=>assignBodyguard(packet,game.user))[0].process({actor:a,rows:{charge:b.uuid},messages:{add:()=>successful++}});assert.equal(successful,0);assert.ok(notices.some(text=>text.includes('bodyguard effect is unavailable')));assert.equal(b.itemTypes.effect.length,0);}finally{console.error=previous;}
});
test('even an unresolved preparation operation is bounded and cannot keep Accept disabled indefinitely',async()=>{
 const {notices}=fixture(),previous=console.error;console.error=()=>{};
 try{await processLegendDaily('Bodyguard',{addRaw(){}},()=>new Promise(()=>{}),{timeout:5});assert.ok(notices.some(text=>text.includes('Could not confirm preparation')));}finally{console.error=previous;}
});

test('the previous charge is remembered across daily preparation and expiry, with a safe default if it leaves the party',async()=>{
 const {a,b,c}=fixture();await a.setFlag(ID,'bodyguardCharge',c.uuid);a.itemTypes.effect=[];
 let row=bodyguardRow(a);assert.equal(row.save,true);assert.equal(row.options[0].value,c.uuid);assert.ok(row.options.every(o=>o.value!==a.uuid));
 game.actors.party.members=[a,b];row=bodyguardRow(a);assert.deepEqual(row.options.map(o=>o.value),[b.uuid]);assert.equal(a.getFlag(ID,'bodyguardCharge'),c.uuid,'listing does not erase the stored identity');
});
test('native Dailies selection follows the last successful charge, including standalone changes, without touching other rows',async()=>{
 const {a,b,c}=fixture();await a.setFlag(ID,'bodyguardCharge',c.uuid);
 const select={dataset:{daily:'module.'+ID+'.bodyguard'},options:[{value:b.uuid},{value:c.uuid}],value:b.uuid},other={dataset:{daily:'some-other-daily'},options:[{value:b.uuid},{value:c.uuid}],value:b.uuid};
 const root={querySelectorAll:()=>[select,other]};restoreBodyguardSelection({actor:a},root);assert.equal(select.value,c.uuid);assert.equal(other.value,b.uuid);
 game.actors.party.members=[a,b];select.value=b.uuid;restoreBodyguardSelection({actor:a},root);assert.equal(select.value,b.uuid,'removed charges are not forced into the selector');
});

test('Bodyguard uses its persistent bundled effect when the installed system lacks it',async()=>{const {a,b,docs}=fixture();const {compatibilityCompendiumItems,compatibilitySources}=await import('../scripts/compat-effects.mjs');for(const data of compatibilityCompendiumItems())docs.set(data._stats.compendiumSource,data);await assignBodyguard({actor:a.uuid,charge:b.uuid},game.user);assert.equal(bodyguardChargeEffects(b,a.uuid).length,1);assert.equal(b.itemTypes.effect[0]._stats.compendiumSource,compatibilitySources('bodyguard')[1]);await assignBodyguard({actor:a.uuid,charge:b.uuid},game.user);assert.equal(b.itemTypes.effect.length,1);});

test('Workbench zero-HP handling is skipped only for the protected drop, not healing, other actors or unrelated updates',()=>{
 const {a,b}=fixture();b.itemTypes.feat=[];const seen=[],wrapped=wrapWorkbenchZeroHP(function(...args){seen.push(args);return 'native';});
 assert.equal(wrapped(a,{'system.attributes.hp.value':0}),undefined);assert.equal(seen.length,0);
 assert.equal(wrapped(b,{system:{attributes:{hp:{value:0}}}}),'native');
 assert.equal(wrapped(a,{'system.attributes.hp.value':20}),'native');assert.equal(wrapped(a,{name:'Changed'}),'native');assert.equal(seen.length,3);
 a.hasCondition=slug=>slug==='dying';assert.equal(wrapped(a,{'system.attributes.hp.value':0}),'native');
});
test('the known Workbench hook is adapted once without touching other listeners',()=>{
 fixture();game.modules.set('xdy-pf2e-workbench',{active:true});const other=()=>{},original=function(){return ['autoGainDyingAtZeroHP','npcMystifyAllPhysicalMagicalItems'];};
 const events=[{id:1,fn:other},{id:2,fn:original}];let next=3;globalThis.Hooks={events:{preUpdateActor:events},off(_name,id){const i=events.findIndex(e=>e.id===id);assert.ok(i>=0);events.splice(i,1);},on(_name,fn){events.push({id:next++,fn});}};
 installWorkbenchOblivion();installWorkbenchOblivion();assert.equal(events.length,2);assert.equal(events[0].fn,other);assert.notEqual(events[1].fn,original);
});
test('Oblivion blocks all native damage application while its marker exists, including untyped damage, without invalid Immunity rules',async()=>{
 const {a}=fixture();a.system.attributes.hp.value=0;await a.setFlag(ID,'oblivion',{active:true});await new OblivionService().synchronize(a);let called=0;
 const wrapped=wrapOblivionDamage(async function(){called++;return this;});await wrapped.call(a,{damage:50});await wrapped.call(a,{damage:-20});assert.equal(called,0);
 await wrapped.call(a,{damage:-20,kpaOblivionHealing:true});assert.equal(called,1);assert.deepEqual(a.itemTypes.effect[0].system.rules,[]);
 a.flags[ID].oblivion.active=false;await wrapped.call(a,{damage:50});assert.equal(called,2);
});
test('legacy invalid immunity is repaired and Wounded increases by one with native additive increaseCondition semantics',async()=>{
 const {a}=fixture(),service=new OblivionService();a.system.attributes.hp.value=0;await a.setFlag(ID,'oblivion',{active:true});await service.synchronize(a);const effect=a.itemTypes.effect[0];effect.system.rules=[{key:'Immunity',type:'all-damage'}];await service.synchronize(a);assert.deepEqual(effect.system.rules,[]);
 const native=a.increaseCondition;a.increaseCondition=async(slug,options={})=>{const current=a.getCondition(slug);if(current)return current.update({'system.value.value':current.value+(options.value??1)});return native(slug,options);};
 await service.endTurn(a,'one');await service.endTurn(a,'two');assert.equal(conditionValue(a,'wounded'),2);assert.equal(oblivionState(a).active,true);
});
test('Bodyguard and Eternal Legend keep effect-list artwork while hiding token icons, repairing only the broken Granted by link',async()=>{
 const {a,b,docs}=fixture();const {compatibilityCompendiumItems}=await import('../scripts/compat-effects.mjs');for(const data of compatibilityCompendiumItems())docs.set(data._stats.compendiumSource,data);
 await assignBodyguard({actor:a.uuid,charge:b.uuid},game.user);const charge=b.itemTypes.effect[0];assert.equal(charge.system.tokenIcon.show,false);assert.ok(charge.img);assert.ok(charge.system.description.value.includes('@UUID['+a.uuid+']'));
 await setEternalChoice(a,'clumsy');const eternal=a.itemTypes.effect[0];assert.equal(eternal.system.tokenIcon.show,false);assert.equal(eternal.img,'icons/svg/upgrade.svg');eternal.img='icons/svg/aura.svg';eternal.system.tokenIcon.show=true;await repairLegendPresentation(a);assert.equal(eternal.system.tokenIcon.show,false);assert.equal(eternal.img,'icons/svg/upgrade.svg');
 const patch=bodyguardPresentation({img:'custom.webp',system:{description:{value:'Custom description'}}},a);assert.equal(patch.img,undefined);assert.equal(patch['system.description.value'],undefined);
});

test('Workbench settings can remove and re-register the adapted callback without duplicate listeners',()=>{
 const entries=[],on=wrapWorkbenchHookOn((event,fn)=>{entries.push({event,fn});return entries.length;}),off=wrapWorkbenchHookOff((event,fn)=>{const i=entries.findIndex(e=>e.event===event&&e.fn===fn);assert.ok(i>=0);entries.splice(i,1);});
 const original=function(){return ['autoGainDyingAtZeroHP','npcMystifyAllPhysicalMagicalItems'];};on('preUpdateActor',original);const adapted=entries[0].fn;assert.notEqual(adapted,original);off('preUpdateActor',original);assert.equal(entries.length,0);on('preUpdateActor',original);assert.equal(entries.length,1);assert.equal(entries[0].fn,adapted);
});

test('Bodyguard Granted by links open the guardian actor, migrating owned-feat links without changing other references',()=>{
 const {a}=fixture(),feat=a.itemTypes.feat.find(f=>f.slug==='bodyguard');const text='<p>Granted by @UUID['+feat.uuid+']{Bodyguard}</p><p>Other: @UUID[Item.custom]</p>';
 const patch=bodyguardPresentation({img:'custom.webp',system:{description:{value:text}}},a);assert.equal(patch['system.description.value'],'<p>Granted by @UUID['+a.uuid+']</p><p>Other: @UUID[Item.custom]</p>');
 assert.equal(bodyguardPresentation({img:'custom.webp',system:{description:{value:patch['system.description.value']}}},a)['system.description.value'],undefined);
});

test('Oblivion does not enqueue unrelated chat messages or fully resisted/non-Strike damage',()=>{
 fixture();let queued=0;const handlers=new Map();globalThis.Hooks={on:(name,fn)=>handlers.set(name,fn),once(){}};installOblivion({enqueue(){queued++;}},()=>true);const receive=handlers.get('createChatMessage');
 receive({flags:{}});receive({flags:{pf2e:{context:{type:'attack-roll',options:['action:strike']}}}});receive({flags:{pf2e:{context:{type:'damage-taken',options:['action:strike']},appliedDamage:{isHealing:false,updates:[]}}}});assert.equal(queued,0);
 receive({flags:{pf2e:{context:{type:'damage-taken',options:['action:strike']},appliedDamage:{isHealing:false,updates:[{path:'system.attributes.hp.value',value:5}]}}}});assert.equal(queued,1);
});

test('GM-confirmed damaging Strike can resolve Oblivion once using the normal healing workflow',async()=>{
 const {a,b,docs,cards}=fixture(),service=new OblivionService();a.system.attributes.hp.value=0;b.system.details.alliance='opposition';await a.setFlag(ID,'oblivion',{active:true,generation:'force'});await service.synchronize(a);
 const weapon={uuid:'Actor.a.Item.weapon',isOfType:(...types)=>types.includes('weapon')};docs.set(weapon.uuid,weapon);
 const message=await ChatMessage.create({flags:{pf2e:{origin:{actor:a.uuid,uuid:weapon.uuid},context:{type:'attack-roll',options:['action:strike'],target:{actor:b.uuid}}}}});
 await service.forceStrike({message:message.id,damage:true},game.user);assert.equal(a.hitPoints.value,48);assert.equal(message.getFlag(ID,'oblivionForced'),'gm');assert.equal(oblivionState(a).active,false);
 await assert.rejects(service.forceStrike({message:message.id,damage:true},game.user),/unavailable/);assert.equal(cards.filter(c=>c.formula==='4d8+30').length,1);
});
test('Oblivion manual fallback requires GM authority and explicit actual-damage confirmation',async()=>{
 fixture();const service=new OblivionService();await assert.rejects(service.forceStrike({message:'unknown',damage:true},{isGM:false}),/GM/);await assert.rejects(service.forceStrike({message:'unknown',damage:false},{isGM:true}),/confirm/);
});
import {rollOwner,installOwnerPrompts} from '../scripts/owner-prompts.mjs';
import {rollEyesPrompt} from '../scripts/eyes-eternity.mjs';
test('owner prompts accept only GM-authored requests addressed to this owner',async()=>{
 const {a,gm}=fixture();a.isOwner=true;const owner=game.users.get('owner');game.user=owner;
 assert.equal(rollOwner(a),owner);owner.active=false;assert.equal(rollOwner(a),undefined);owner.active=true;
 let receive,count=0;globalThis.Hooks={on:(_,fn)=>receive=fn};
 installOwnerPrompts({save:()=>count++});
 const msg={author:gm,whisper:[owner.id],getFlag:()=>({user:owner.id,actor:a.uuid,kind:'save'})};
 await receive(msg,{},owner.id);await receive({...msg,author:owner},{},owner.id);assert.equal(count,0);
 await receive(msg,{},gm.id);assert.equal(count,1);
});
test('Truesight caster receives a blind roll without effect target or DC',async()=>{
 const {a}=fixture();a.isOwner=true;const eyes=await applyLegendEffect(a,'eyes');
 a.spellcasting={contents:[{tradition:'arcane',counteraction:{check:{roll:data=>data}}}]};
 const result=await rollEyesPrompt({eye:eyes.uuid,id:'tx',traditions:['arcane']},a);
 assert.equal(result.rollMode,'blindroll');assert.equal(result.skipDialog,false);assert.equal(result.dc,undefined);assert.equal(result.target,undefined);
});
test('player healing is applied once and only with a matching owner and ticket',async()=>{
 const {a,messages}=fixture(),service=new OblivionService();service.routeHealing=true;a.isOwner=true;a.system.attributes.hp.value=0;
 await a.setFlag(ID,'oblivion',{active:true,generation:'attack'});
 const message=await ChatMessage.create({flags:{}});await service.healAfterStrike(a,message);await service.healAfterStrike(a,message);
 const prompts=[...messages.values()].filter(m=>m.getFlag(ID,'ownerPrompt'));assert.equal(prompts.length,1);
 const plan=prompts[0].getFlag(ID,'ownerPrompt').plan;
 const reply={getFlag:()=>({actor:a.uuid,ticket:plan.ticket}),rolls:[{formula:'4d8 + 30',total:48}],author:game.user};
 await service.receiveHealing(reply);assert.equal(a.hitPoints.value,0);
 reply.author=game.users.get('owner');await service.receiveHealing(reply);await service.receiveHealing(reply);assert.equal(a.hitPoints.value,48);
});
