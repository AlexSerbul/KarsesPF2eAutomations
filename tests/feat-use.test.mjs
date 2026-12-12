import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wrapFeatUse} from '../scripts/feat-use.mjs';
import {compatibleEffect,compatibilitySources} from '../scripts/compat-effects.mjs';
for(const [slug,api] of [['falcon-swoop','falconSwoop'],['guiding-shot','guidingShot']])test(slug+' native activation runs on the owner once, preserving its chat card',async()=>{
 const actor={uuid:'Actor.a',isOwner:true,itemTypes:{feat:[]}},feat={id:'feat',slug,actor};actor.itemTypes.feat=[feat];let uses=0,cards=0,release;
 globalThis.game={modules:new Map([['karses-pf2e-automations',{api:{[api]:{useForActor:async actual=>{assert.equal(actual,actor);uses++;await new Promise(r=>release=r);}}}}]])};
 const message={id:'card'},wrapped=wrapFeatUse(async function(event,options){assert.equal(this,feat);cards++;return message;});
 const first=wrapped.call(feat),second=wrapped.call(feat);await new Promise(r=>setImmediate(r));assert.equal(uses,1);assert.equal(cards,slug==='falcon-swoop'?0:1);release();assert.equal(await first,message);assert.equal(await second,message);
 await wrapped.call(feat,null,{create:false});assert.equal(uses,1);assert.equal(cards,2);
 actor.isOwner=false;await wrapped.call(feat);assert.equal(uses,1);
});
test('unrelated feat cards do not activate automations',async()=>{const actor={isOwner:true,itemTypes:{feat:[]}},feat={id:'other',actor};globalThis.game={modules:{get(){assert.fail('unrelated activation');}}};assert.equal(await wrapFeatUse(async()=>42).call(feat),42);});
test('compatible effects prefer installed native content and fall back to persistent module compendium',async()=>{
 for(const kind of ['bodyguard','bodyguardPenalty','guiding','targeting','fortunate']){const [native,bundled]=compatibilitySources(kind),calls=[];globalThis.fromUuid=async uuid=>{calls.push(uuid);return uuid===native?{uuid}:null;};assert.equal((await compatibleEffect(kind)).uuid,native);assert.deepEqual(calls,[native]);globalThis.fromUuid=async uuid=>uuid===bundled?{uuid}:null;assert.equal((await compatibleEffect(kind)).uuid,bundled);}
});

test('Falcon Swoop is readied on the activating owner before any delegated chat-card operation',async()=>{const actor={uuid:'Actor.pc',isOwner:true,itemTypes:{feat:[]}},feat={id:'falcon',slug:'falcon-swoop',actor};actor.itemTypes.feat=[feat];const events=[];globalThis.game={user:{id:'player',isGM:false},modules:new Map([['karses-pf2e-automations',{api:{falconSwoop:{useForActor:async()=>events.push(game.user.id)}}}]])};await wrapFeatUse(async()=>{events.push('chat');return {};}).call(feat);assert.deepEqual(events,['player','chat']);});
