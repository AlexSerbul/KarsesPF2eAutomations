import {test} from 'node:test';import assert from 'node:assert/strict';import {RetreatService,retreatEligible,installRetreat} from '../scripts/terrified-retreat.mjs';
const ID='karses-pf2e-automations';
test('Terrified Retreat requires feat, critical Demoralize success and a strictly lower-level target',()=>{
 const source={level:10,itemTypes:{feat:[{slug:'terrified-retreat'}]}};
 for(const d of [0,1,2])assert.equal(retreatEligible(source,{level:9},d),false);
 assert.equal(retreatEligible(source,{level:9},3),true);assert.equal(retreatEligible(source,{level:10},3),false);assert.equal(retreatEligible(source,{level:11},3),false);assert.equal(retreatEligible({...source,itemTypes:{feat:[]}},{level:9},3),false);
 assert.equal(retreatEligible({...source,itemTypes:{feat:[{name:'Renamed feat',sourceId:'Compendium.pf2e.feats-srd.Item.dc8X2Mbtwq6kGp7F'}]}},{level:9},3),true);
});
test('native Demoralize gets a durable correlation option without replacing its roll or native effects',()=>{
 const hooks=new Map();globalThis.Hooks={on:(name,fn)=>hooks.set(name,fn)};globalThis.foundry={utils:{randomID:()=> 'action'}};installRetreat();let updated;
 const message={actor:{itemTypes:{feat:[{slug:'terrified-retreat'}]}},flags:{pf2e:{context:{options:['action:demoralize']}}},updateSource:change=>updated=change};hooks.get('preCreateChatMessage')(message);assert.deepEqual(updated['flags.pf2e.context.options'],['action:demoralize','kpa:retreat:action']);
});
test('kept Demoralize reroll removes only addon Fleeing and can reapply it from a later critical success',async()=>{
 const records=[],applied=[],rolledBack=[];globalThis.game={users:[{id:'gm',isGM:true}],messages:{find:fn=>records.find(fn)}};
 const source={uuid:'actor',level:10,itemTypes:{feat:[{slug:'terrified-retreat'}]},testUserPermission:()=>true},target={uuid:'target',name:'Enemy',level:9};globalThis.fromUuid=async()=>target;
 globalThis.ChatMessage={create:async data=>{const doc={...data,id:'record',getFlag(ns,key){return this.flags[ns]?.[key];},async setFlag(ns,key,value){this.flags[ns][key]=value;}};records.push(doc);return doc;}};
 const service=new RetreatService({effects:{async rollback(r){rolledBack.push(r.mutations.length);r.mutations=[];},async apply(r,_s,_t,outcome){applied.push(outcome);r.mutations.push('own-fleeing');}}});
 const message=(id,degree)=>({id,actor:source,author:{isGM:true},flags:{pf2e:{context:{options:['action:demoralize','kpa:retreat:action'],target:{actor:'target'}}}},rolls:[{degreeOfSuccess:degree}],async update(){}});
 await service.resolve(message('initial',3));assert.deepEqual(applied,[{timed:'fleeing'}]);await service.resolve(message('kept-new',2));assert.equal(rolledBack.at(-1),1);assert.equal(records[0].getFlag(ID,'transaction').mutations.length,0);
 await service.resolve(message('another',3));assert.equal(applied.length,2);assert.equal(records.length,1);
});
