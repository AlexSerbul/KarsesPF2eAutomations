import {test} from 'node:test';import assert from 'node:assert/strict';import {actionDragData,actionMacroDocuments,actionMacroUUID} from '../scripts/action-shortcuts.mjs';import {sharesLanguage} from '../scripts/fear-policy.mjs';
test('both fear actions drag as native HUD macro shortcuts with persistent compendium UUIDs and distinct icons',()=>{
 const actor={uuid:'Actor.pc',isOfType:()=>true,itemTypes:{feat:[{slug:'disturbing-knowledge',uuid:'Actor.pc.Item.disturb'},{slug:'scare-to-death',uuid:'Actor.pc.Item.scare'}]}};
 const a=actionDragData('disturbing-knowledge',actor),b=actionDragData('scare-to-death',actor);assert.equal(a.type,'Item');assert.equal(a.actorUUID,actor.uuid);assert.equal(a.fromSidebar.type,'macro');assert.equal(a.fromSidebar.macroUUID,actionMacroUUID('disturbing-knowledge'));assert.notEqual(a.fromSidebar.img,b.fromSidebar.img);assert.match(b.fromSidebar.img,/scare-to-death\.svg$/);assert.throws(()=>actionDragData('scare-to-death',{...actor,itemTypes:{feat:[]}}),/must own/);
});
test('HUD macro execution passes the current HUD actor to the same automated action pipeline',async()=>{
 const actor={uuid:'Actor.pc'},calls=[],AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const game={modules:new Map([['karses-pf2e-automations',{api:{fearActions:{useForActor:async(...args)=>calls.push(args)}}}]])};
 const macros=actionMacroDocuments();assert.equal(macros.length,2);for(const macro of macros){assert.equal(macro._id.length,16);assert.match(macro._key,/^!macros!/);await new AsyncFunction('actor','game','ui',macro.command)(actor,game,{notifications:{warn:assert.fail}});}assert.deepEqual(calls.map(c=>c[0]),['disturbing-knowledge','scare-to-death']);assert.ok(calls.every(c=>c[1]===actor));
});
test('Scare to Death automatically finds any shared prepared language, including universal speech, without manual selection',()=>{
 assert.equal(sharesLanguage({languages:new Set(['draconic','common'])},{languages:new Set(['draconic'])}),true);assert.equal(sharesLanguage({languages:['common']},{languages:['elven']}),false);assert.equal(sharesLanguage({languages:['common']},{languages:['all']}),true);assert.equal(sharesLanguage({languages:[]},{languages:['all']}),false);assert.equal(sharesLanguage({system:{details:{languages:{value:['common']}}}},{languages:['common']}),true);
});
