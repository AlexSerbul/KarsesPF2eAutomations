import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trackSpellCasts} from '../scripts/spell-casts.mjs';
import {installInvisibility} from '../scripts/invisibility.mjs';
const ID='karses-pf2e-automations';
test('native actual-cast metadata is captured from the origin spell before message.actor is available',()=>{
 const hooks=new Map();globalThis.Hooks={on:(name,fn)=>hooks.set(name,fn)};
 const spell={uuid:'Actor.caster.Item.spell',id:'spell',name:'Invisibility',slug:'invisibility',type:'spell',rank:2,actor:{uuid:'Actor.caster',isOwner:true}};
 globalThis.game={actors:new Map(),user:{targets:new Set([{document:{uuid:'Token.target'}}])}};globalThis.fromUuidSync=()=>spell;
 trackSpellCasts({matches:s=>s.slug==='invisibility'});
 const message={rolls:[],flags:{pf2e:{origin:{uuid:spell.uuid,castRank:4,rollOptions:['origin:action:slug:cast-a-spell']}}},updateSource:change=>{message.snapshot=change['flags.'+ID+'.nativeSpellCast'];}};
 hooks.get('preCreateChatMessage')(message);assert.equal(message.snapshot.rank,4);assert.deepEqual(message.snapshot.targets,['Token.target']);
 const ordinary={...message,flags:{pf2e:{origin:{uuid:spell.uuid,castRank:4,rollOptions:[]}}},snapshot:null};hooks.get('preCreateChatMessage')(ordinary);assert.equal(ordinary.snapshot,null);
});
for(const rank of [2,4,7])test('dragged Invisibility uses native chat effect level '+rank+' over the base origin spell rank',()=>{
 const hooks=new Map();globalThis.Hooks={on:(name,fn)=>{const list=hooks.get(name)??[];list.push(fn);hooks.set(name,list);}};
 globalThis.game={user:{isGM:true},users:{activeGM:{id:'gm'}}};globalThis.fromUuidSync=()=>({rank:2});installInvisibility();
 const changes={};const item={type:'effect',system:{level:{value:rank},context:{origin:{item:'Spell.base'}}},getFlag:(_id,key)=>key==='invisibilitySpell'?{rank:2,endsOnHostileAction:true}:null,updateSource:data=>Object.assign(changes,data)};
 hooks.get('preCreateItem')[0](item);assert.equal(changes['system.level.value'],rank);
 assert.equal(changes['system.duration'].value,rank>=4?1:10);assert.equal(changes['flags.'+ID+'.invisibilitySpell'].endsOnHostileAction,rank<4);
});

test('a native cast missing its pre-create snapshot applies from the published late cast update',async()=>{
 const hooks=new Map(),gm={id:'gm',isGM:true,targets:new Set([{document:{uuid:'Token.target'}}])},effects=[];
 const caster={uuid:'Actor.caster',isOwner:true,itemTypes:{effect:[]}},target={actor:{isOfType:()=>true,itemTypes:{effect:effects},createEmbeddedDocuments:async(_type,docs)=>{effects.push(...docs);}}};
 globalThis.Hooks={on:(name,fn)=>{const list=hooks.get(name)??[];list.push(fn);hooks.set(name,list);}};
 globalThis.game={user:gm,users:Object.assign([gm],{activeGM:gm}),actors:[],items:[],settings:{get:()=>true}};
 globalThis.fromUuid=async uuid=>uuid==='Token.target'?target:caster;
 let serial=0;class Spell {
 constructor(){Object.assign(this,{uuid:'Spell.invisibility',id:'spell',actor:caster,slug:'invisibility',type:'spell',rank:2});}
 prepareDerivedData(){}
 async toMessage(){const message={id:'cast'+(++serial),uuid:'ChatMessage.cast'+serial,actor:caster,item:this,author:gm,flags:{pf2e:{origin:{castRank:4}}},getFlag(ns,key){return this.flags[ns]?.[key];},async setFlag(ns,key,value){this.flags[ns]??={};this.flags[ns][key]=value;if(key==='nativeSpellCast')for(const fn of hooks.get('updateChatMessage')??[])await fn(this);}};
 for(const fn of hooks.get('createChatMessage')??[])await fn(message);return message;}
 }
 globalThis.CONFIG={PF2E:{Item:{documentClasses:{spell:Spell}}}};installInvisibility();for(const fn of hooks.get('ready'))await fn();
 const spell=new Spell();await spell.toMessage();assert.equal(effects.length,0);
 await spell.toMessage(null,{actualCast:true,data:{castRank:4}});assert.equal(effects.length,1);assert.equal(effects[0].system.level.value,4);assert.equal(effects[0].system.duration.value,1);
});

test('PF2e 7.12.2 spell cards retain the pre-split automatic effect snapshot without newer cast markers',()=>{
 const hooks=new Map();globalThis.Hooks={on:(name,fn)=>hooks.set(name,fn)};
 const spell={type:'spell',slug:'invisibility',id:'spell',uuid:'Actor.caster.Item.spell',rank:4,actor:{uuid:'Actor.caster',isOwner:true}};
 globalThis.game={system:{version:'7.12.2'},user:{targets:new Set()},actors:new Map()};globalThis.fromUuidSync=()=>spell;
 trackSpellCasts({matches:s=>s.slug==='invisibility'});const message={item:spell,rolls:[],flags:{pf2e:{origin:{uuid:spell.uuid,castRank:4,rollOptions:['origin:item:type:spell']}}},updateSource:change=>{message.snapshot=change['flags.'+ID+'.nativeSpellCast'];}};
 hooks.get('preCreateChatMessage')(message);assert.equal(message.snapshot.rank,4);assert.equal(message.snapshot.slug,'invisibility');
});
