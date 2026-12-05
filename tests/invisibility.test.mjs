import {test} from "node:test";
import assert from "node:assert/strict";
import {invisibilityEffect, endHostileInvisibility} from "../scripts/invisibility.mjs";

const ID = "karses-pf2e-automations";

test("only low-rank module spell effects end after a hostile action", async () => {
  const effects = [2, 4].map(rank => {const data = invisibilityEffect(rank); return {...data, id: String(rank), getFlag: (id, key) => data.flags[id]?.[key]};});
  effects.push({id: "manual", getFlag: () => null});
  const removed = [];
  const actor = {itemTypes: {effect: effects}, async deleteEmbeddedDocuments(type, ids) {removed.push(...ids);}};
  await endHostileInvisibility(actor);
  assert.deepEqual(removed, ["2"]);
  assert.equal(effects[1].flags[ID].invisibilitySpell.rank, 4);
});

import {installInvisibility} from '../scripts/invisibility.mjs';
for(const [spell,ranks] of [['invisibility',[2,3,4,7]],['disappearance',[8,9,10]]])for(const rank of ranks)test(spell+' cast '+rank+' applies once to exactly the selected target',async()=>{
 const hooks=new Map(),items=[],users=Object.assign([{id:'gm',isGM:true}],{activeGM:{id:'gm'}});
 globalThis.game={user:users[0],users,settings:{get:(_ns,key)=>{assert.equal(key,'invisibilityEnabled');return true;}}};globalThis.Hooks={on:(name,fn)=>{const list=hooks.get(name)??[];list.push(fn);hooks.set(name,list);}};globalThis.ui={notifications:{warn(){}}};
 const target={uuid:'token',actor:{isOfType:()=>true,itemTypes:{effect:items},async createEmbeddedDocuments(_t,data){items.push(...data.map(i=>({...i,getFlag:(ns,key)=>i.flags?.[ns]?.[key]})));}}};globalThis.fromUuid=async()=>target;
 const message={author:users[0],actor:{uuid:'Actor.caster'},id:'cast',uuid:'ChatMessage.cast',item:{type:'spell',slug:spell,rank},rolls:[],flags:{pf2e:{origin:{castRank:rank}},[ID]:{nativeSpellCast:{slug:spell,rank,actor:'Actor.caster',targets:['token']}}},getFlag(ns,key){return this.flags[ns]?.[key];},async setFlag(ns,key,val){this.flags[ns]??={};this.flags[ns][key]=val;},updateSource(change){for(const [path,value] of Object.entries(change)){this.flags[ID]??={};this.flags[ID][path.split('.').at(-1)]=value;}}};
 game.user.targets=new Set([{document:target}]);installInvisibility();for(const fn of hooks.get('preCreateChatMessage')??[])await fn(message);for(const fn of hooks.get('createChatMessage'))await fn(message);
 assert.equal(items.length,1);assert.equal(items[0].system.level.value,rank);assert.equal(items[0].flags[ID].invisibilitySpell.endsOnHostileAction,spell==='invisibility'&&rank<4);
 for(const fn of hooks.get('createChatMessage'))await fn(message);assert.equal(items.length,1);
});
