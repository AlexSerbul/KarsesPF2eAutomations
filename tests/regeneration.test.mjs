import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regenerationEffect,regenerationRules,disablingSources,suppressionEnd,suppressionExpired,regenerationSuppressed} from '../scripts/regeneration-policy.mjs';
import {RegenerationService,wrapRegenerationDamage,wrapRegenerationHealth,captureRegenerationDamage,wrapRegenerationTurn,installRegeneration} from '../scripts/regeneration.mjs';
const ID='karses-pf2e-automations';
function fixture(){
 let serial=0;const gm={id:'gm',isGM:true},owner={id:'owner',isGM:false},docs=new Map();
 globalThis.game={time:{worldTime:0},combat:null,user:gm,pf2e:{settings:{iwr:true}}};
 const actor={uuid:'Actor.troll',rules:[],itemTypes:{effect:[]},attributes:{immunities:[],resistances:[],weaknesses:[]},isAffectedBy:()=>true,testUserPermission:u=>u?.id==='owner',
 async createEmbeddedDocuments(_type,list){return list.map(data=>{const item={...structuredClone(data),id:'fx'+ ++serial,getFlag(ns,key){return this.flags?.[ns]?.[key];},async setFlag(ns,key,value){this.flags[ns][key]=structuredClone(value);}};this.itemTypes.effect.push(item);return item;});},
 async deleteEmbeddedDocuments(_type,ids){this.itemTypes.effect=this.itemTypes.effect.filter(e=>!ids.includes(e.id));}};
 const rule={key:'FastHealing',type:'regeneration',deactivatedBy:['fire','acid'],sourceIndex:0,item:{id:'regen'},actor,test:()=>true};actor.rules.push(rule);docs.set(actor.uuid,actor);
 globalThis.fromUuid=async uuid=>docs.get(uuid)??(uuid.includes('.homebrew.')?{toObject:regenerationEffect}:null);
 const instance=(type,total=5,extra={})=>({type,total,persistent:false,options:{},formalDescription:new Set(['damage','damage:type:'+type]),...extra});
 const damage=(instances=[instance('fire')],extra={})=>({damage:{instances,total:instances.reduce((n,i)=>n+i.total,0),options:{}},rollOptions:new Set(),...extra});
 const message=(sources=[{item:'regen',index:0}],extra={})=>({uuid:'ChatMessage.'+ ++serial,author:owner,flags:{pf2e:{context:{type:'damage-taken'},appliedDamage:{uuid:actor.uuid,isHealing:false,updates:[{path:'system.attributes.hp.value',value:5}]}},[ID]:{regenerationDamage:{sources,end:suppressionEnd(actor)}}},getFlag(ns,key){return this.flags?.[ns]?.[key];},...extra});
 class IWR{constructor({type,value}){this.type=type;this.value=value;}test(options){return this.type==='all-damage'||options.has('damage:type:'+this.type);}getDoubledValue(){return this.value;}}
 return {actor,rule,gm,owner,instance,damage,message,IWR,service:new RegenerationService()};
}
test('only active structured regeneration responds; fast healing and wrong damage remain untouched',()=>{
 const f=fixture();assert.deepEqual(disablingSources(f.actor,f.damage()),[{item:'regen',index:0}]);assert.deepEqual(disablingSources(f.actor,f.damage([f.instance('cold')])),[]);
 f.rule.type='fast-healing';assert.equal(regenerationRules(f.actor).length,0);f.rule.type='regeneration';f.rule.test=()=>false;assert.deepEqual(disablingSources(f.actor,f.damage()),[]);
 f.rule.test=()=>true;f.rule.item.isExpired=true;assert.deepEqual(disablingSources(f.actor,f.damage()),[]);
});
test('native IWR predicates prevent fully resisted/immune fire from suppressing regeneration in a mixed hit',()=>{
 const f=fixture();f.actor.attributes.resistances=[new f.IWR({type:'fire',value:5})];assert.deepEqual(disablingSources(f.actor,f.damage([f.instance('slashing',20),f.instance('fire',5)])),[]);
 assert.equal(disablingSources(f.actor,f.damage([f.instance('fire',6)])).length,1);
 f.actor.attributes.immunities=[new f.IWR({type:'fire'})];assert.deepEqual(disablingSources(f.actor,f.damage([f.instance('fire',100)])),[]);
 f.actor.attributes.immunities=[];f.actor.attributes.weaknesses=[new f.IWR({type:'fire',value:3})];assert.equal(disablingSources(f.actor,f.damage([f.instance('fire',3)])).length,1);
});
test('native doubled resistance, resistance bypass and disabled IWR are respected',()=>{
 const f=fixture();const resistance=new f.IWR({type:'fire',value:3});resistance.getDoubledValue=()=>6;f.actor.attributes.resistances=[resistance];assert.deepEqual(disablingSources(f.actor,f.damage()),[]);
 const params=f.damage();params.damage.options.bypass={resistance:{ignore:[{type:'fire',max:3}]}};assert.equal(disablingSources(f.actor,params).length,1);
 assert.equal(disablingSources(f.actor,f.damage(undefined,{skipIWR:true})).length,1);
});
test('unapplied persistent riders do not suppress; an actual persistent tick does',()=>{
 const f=fixture();const i=f.instance('acid',6,{persistent:true});assert.deepEqual(disablingSources(f.actor,f.damage([i])),[]);i.options.evaluatePersistent=true;assert.equal(disablingSources(f.actor,f.damage([i])).length,1);
 assert.deepEqual(disablingSources(f.actor,{damage:6}),[]);assert.deepEqual(disablingSources(f.actor,f.damage([f.instance('fire',0)])),[]);
});
test('special immunity, precision immunity and unsupported redirects do not invent damaging instances',()=>{
 const f=fixture();f.actor.attributes.immunities=[new f.IWR({type:'critical-hits'})];f.actor.attributes.immunities[0].test=()=>true;const critical=f.damage([f.instance('fire',5,{critImmuneTotal:0})]);critical.damage.options.degreeOfSuccess=3;assert.deepEqual(disablingSources(f.actor,critical),[]);
 f.actor.attributes.immunities=[new f.IWR({type:'precision'})];f.actor.attributes.immunities[0].test=()=>true;assert.deepEqual(disablingSources(f.actor,f.damage([f.instance('fire',5,{componentTotal:()=>5})])),[]);
 f.actor.attributes.immunities=[];const params=f.damage();params.damage.options.bypass={immunity:{redirect:[{from:'fire',to:'cold'}]}};assert.deepEqual(disablingSources(f.actor,params),[]);
});
test('separate regeneration sources and qualifying materials are tracked independently',()=>{
 const f=fixture();f.actor.rules.push({...f.rule,item:{id:'silver-regen'},deactivatedBy:['silver']});const i=f.instance('slashing');i.formalDescription.add('damage:material:silver');assert.deepEqual(disablingSources(f.actor,f.damage([i])),[{item:'silver-regen',index:0}]);
});
test('damage before the target turn expires after that turn; damage on its turn waits for its next turn',()=>{
 const f=fixture(),other={actor:{uuid:'Actor.other'}};game.combat={uuid:'Combat.test',started:true,round:2,turn:0,turns:[other,{actor:f.actor},other]};
 const before=suppressionEnd(f.actor);assert.equal(before.round,2);game.combat.turn=1;assert.equal(suppressionExpired(before),false);const during=suppressionEnd(f.actor);assert.equal(during.round,3);
 game.combat.turn=2;assert.equal(suppressionExpired(before),true);assert.equal(suppressionExpired(during),false);game.combat.round=3;game.combat.turn=1;assert.equal(suppressionExpired(during),false);game.combat.turn=2;assert.equal(suppressionExpired(during),true);
});
test('outside combat suppression lasts six seconds',()=>{const f=fixture(),end=suppressionEnd(f.actor);game.time.worldTime=5;assert.equal(suppressionExpired(end),false);game.time.worldTime=6;assert.equal(suppressionExpired(end),true);});
test('hidden compendium marker never changes source regeneration or creates duplicate effects',async()=>{
 const f=fixture(),original=JSON.stringify(f.rule.item),m=f.message();await f.service.receive(m);await f.service.receive(m);assert.equal(f.actor.itemTypes.effect.length,1);assert.equal(f.actor.itemTypes.effect[0].system.tokenIcon.show,false);assert.equal(f.actor.itemTypes.effect[0].getFlag(ID,'regenerationSuppression').length,1);assert.equal(regenerationSuppressed(f.rule),true);assert.equal(JSON.stringify(f.rule.item),original);
});
test('another hit refreshes suppression, and undo removes only that hit',async()=>{
 const f=fixture(),first=f.message();await f.service.receive(first);game.time.worldTime=4;const second=f.message();await f.service.receive(second);await f.service.undo(second);assert.equal(regenerationSuppressed(f.rule),true);
 game.time.worldTime=6;await f.service.expire();assert.equal(regenerationSuppressed(f.rule),false);assert.equal(f.actor.itemTypes.effect.length,0);
});
test('repeated hits extend suppression without duplicating the hidden marker',async()=>{
 const f=fixture();await f.service.receive(f.message());game.time.worldTime=4;await f.service.receive(f.message());game.time.worldTime=6;await f.service.expire();assert.equal(regenerationSuppressed(f.rule),true);assert.equal(f.actor.itemTypes.effect.length,1);game.time.worldTime=10;await f.service.expire();assert.equal(f.actor.itemTypes.effect.length,0);
});
test('forged, fully absorbed, healing and reverted messages cannot create suppression',async()=>{
 const f=fixture();for(const change of ['unowned','absorbed','healing','reverted']){const m=f.message();if(change==='unowned')m.author={id:'stranger'};if(change==='absorbed')m.flags.pf2e.appliedDamage.updates=[];if(change==='healing')m.flags.pf2e.appliedDamage.isHealing=true;if(change==='reverted')m.flags.pf2e.appliedDamage.isReverted=true;await f.service.receive(m);}assert.equal(f.actor.itemTypes.effect.length,0);
});
test('the native regeneration turn card is suppressed while unrelated fast healing still runs',async()=>{
 const f=fixture();await f.service.receive(f.message());let cards=0;const wrapped=wrapRegenerationTurn(()=>++cards);await wrapped.call(f.rule,{event:'turn-start'});assert.equal(cards,0);await wrapped.call({...f.rule,type:'fast-healing'},{event:'turn-start'});assert.equal(cards,1);game.time.worldTime=6;await wrapped.call(f.rule,{event:'turn-start'});assert.equal(cards,2);
});
test('native applied damage is captured exactly once; raw rolls and failed application produce no marker request',async()=>{
 const f=fixture();let calls=0,captured;const wrapped=wrapRegenerationDamage(async function(){calls++;const m=f.message();m.flags[ID]={};m.updateSource=patch=>{captured=patch['flags.'+ID+'.regenerationDamage'];};captureRegenerationDamage(m);});await wrapped.call(f.actor,f.damage());assert.equal(calls,1);assert.deepEqual(captured.sources,[{item:'regen',index:0}]);
 captured=null;captureRegenerationDamage(f.message());assert.equal(captured,null);await wrapped.call(f.actor,f.damage([f.instance('cold')]));assert.equal(captured,null);
});
test('damage at zero HP uses native post-IWR amount even when the HP delta is zero',async()=>{
 const f=fixture();let captured;const health=wrapRegenerationHealth(()=>({totalApplied:8}));const wrapped=wrapRegenerationDamage(async function(){health.call(this);const m=f.message();m.flags.pf2e.appliedDamage.updates=[];m.updateSource=patch=>{captured=patch['flags.'+ID+'.regenerationDamage'];};captureRegenerationDamage(m);});await wrapped.call(f.actor,f.damage());assert.equal(captured.applied,8);const m=f.message();m.flags.pf2e.appliedDamage.updates=[];m.flags[ID].regenerationDamage=captured;await f.service.receive(m);assert.equal(regenerationSuppressed(f.rule),true);
});
test('native zero damage after hardness does not capture a suppression request',async()=>{
 const f=fixture();let captured=false;const health=wrapRegenerationHealth(()=>({totalApplied:0}));const wrapped=wrapRegenerationDamage(async function(){health.call(this);const m=f.message();m.flags.pf2e.appliedDamage.updates=[];m.updateSource=()=>{captured=true;};captureRegenerationDamage(m);});await wrapped.call(f.actor,f.damage());assert.equal(captured,false);
});
test('cleanup removes references to deleted regeneration abilities and preserves other sources',async()=>{
 const f=fixture();await f.service.receive(f.message());f.actor.rules=[];await f.service.expire();assert.equal(f.actor.itemTypes.effect.length,0);
});
test('temporarily inapplicable regeneration retains suppression until its actual expiry',async()=>{const f=fixture();await f.service.receive(f.message());f.rule.ignored=true;await f.service.expire();assert.equal(f.actor.itemTypes.effect.length,1);f.rule.ignored=false;assert.equal(regenerationSuppressed(f.rule),true);});
test('per-actor damage serialization keeps concurrent native receipt scopes separate and recovers after failure',async()=>{
 const f=fixture(),seen=[];const wrapped=wrapRegenerationDamage(async function(params){await Promise.resolve();if(params.fail)throw Error('cancelled');const m=f.message();m.updateSource=patch=>seen.push(patch['flags.'+ID+'.regenerationDamage']);captureRegenerationDamage(m);});
 await Promise.all([wrapped.call(f.actor,f.damage()),wrapped.call(f.actor,{...f.damage(),fail:true}).catch(()=>{}),wrapped.call(f.actor,f.damage([f.instance('acid')]))]);assert.equal(seen.length,2);assert.ok(seen.every(r=>r.sources.length===1));
});
test('installed native adapters capture applied damage, suppress the healing card, and restore it on expiry',async()=>{
 const f=fixture(),hooks=new Map();globalThis.Hooks={on:(key,fn)=>{hooks.set(key,[...(hooks.get(key)??[]),fn]);},once:(key,fn)=>{hooks.set(key,[...(hooks.get(key)??[]),fn]);}};
 let cards=0;class FastHealing{onUpdateEncounter(){cards++;}}
 class NPC{calculateHealthDelta(){return {totalApplied:5};}async applyDamage(){this.calculateHealthDelta();const m=f.message();m.flags[ID]={};m.updateSource=patch=>{m.flags[ID].regenerationDamage=patch['flags.'+ID+'.regenerationDamage'];};for(const fn of hooks.get('preCreateChatMessage')??[])fn(m);for(const fn of hooks.get('createChatMessage')??[])await fn(m);return this;}}
 Object.setPrototypeOf(f.actor,NPC.prototype);game.actors=[f.actor];game.scenes=[];game.users={activeGM:f.gm};game.pf2e.RuleElements={all:{FastHealing},builtin:{FastHealing}};globalThis.CONFIG={PF2E:{Actor:{documentClasses:{npc:NPC}}}};
 installRegeneration();for(const fn of hooks.get('ready'))await fn();await f.actor.applyDamage(f.damage());assert.equal(f.actor.itemTypes.effect.length,1);await FastHealing.prototype.onUpdateEncounter.call(f.rule,{event:'turn-start'});assert.equal(cards,0);
 game.time.worldTime=6;for(const fn of hooks.get('updateWorldTime'))await fn();assert.equal(f.actor.itemTypes.effect.length,0);await FastHealing.prototype.onUpdateEncounter.call(f.rule,{event:'turn-start'});assert.equal(cards,1);
});
