import {test} from 'node:test';import assert from 'node:assert/strict';import {installMirrorCasting} from '../scripts/mirror-image.mjs';
const ID='karses-pf2e-automations';
test('Mirror Image casts apply the native three-image effect once and recasts reset the existing effect',async()=>{
 const hooks=new Map(),effects=[];globalThis.Hooks={on:(name,fn)=>{const list=hooks.get(name)??[];list.push(fn);hooks.set(name,list);}};
 const actor={uuid:'Actor.pc',isOwner:true,itemTypes:{effect:effects},async createEmbeddedDocuments(_type,docs){for(const data of docs)effects.push({...data,getFlag(ns,key){return this.flags[ns]?.[key];},async update(change){for(const [path,value] of Object.entries(change)){const parts=path.split('.');let target=this;for(const part of parts.slice(0,-1))target=target[part]??={};target[parts.at(-1)]=value;}}});}};
 globalThis.game={user:{id:'owner'},settings:{get:()=>true},time:{worldTime:10}};
 globalThis.fromUuid=async uuid=>{assert.equal(uuid,'Compendium.pf2e.spell-effects.Item.0PO5mFRhh9HxGAtv');return {toObject:()=>({name:'Spell Effect: Mirror Image',type:'effect',system:{slug:'spell-effect-mirror-image',badge:{type:'counter',value:3},duration:{value:1,unit:'minutes'},rules:[]}})};};
 globalThis.ui={notifications:{error:assert.fail}};installMirrorCasting();
 const message=id=>({id,uuid:'ChatMessage.'+id,item:{actor},getFlag:()=>({slug:'mirror-image',spell:'Spell.mirror',actor:actor.uuid,rank:2})});
 for(const fn of hooks.get('createChatMessage')){await fn(message('one'),{},'owner');await fn(message('one'),{},'owner');}
 assert.equal(effects.length,1);assert.equal(effects[0].system.badge.value,3);effects[0].system.badge.value=1;
 for(const fn of hooks.get('createChatMessage'))await fn(message('two'),{},'owner');
 assert.equal(effects.length,1);assert.equal(effects[0].system.badge.value,3);assert.equal(effects[0].getFlag(ID,'mirrorCast'),'ChatMessage.two');
});
