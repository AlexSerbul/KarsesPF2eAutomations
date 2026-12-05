import {test} from 'node:test';import assert from 'node:assert/strict';import {nativeSense,mutualPerception,hearing} from '../scripts/bridge.mjs';
test('standalone sensory checks use observer-specific native modes, not globally visible GM tokens',async()=>{
 globalThis.game={modules:new Map()};let tested=[];globalThis.CONFIG={Canvas:{detectionModes:{basicSight:{testVisibility(source,_config,test){tested.push([source,test.object]);return source.clear;}},hearing:{testVisibility(source){return source.audible;}}}}};
 const a={actor:{hasCondition:()=>false},detectionModes:[{id:'basicSight',enabled:true},{id:'hearing',enabled:true}],object:{vision:{clear:true,audible:false},center:{x:0,y:0}}},b={actor:{hasCondition:()=>false},detectionModes:[{id:'basicSight',enabled:true}],object:{vision:{clear:true},center:{x:10,y:0}}};
 assert.equal(await mutualPerception(a,b),true);assert.equal((await hearing(a,b)).reachable,false);b.object.vision.clear=false;assert.equal(await mutualPerception(a,b),false);assert.equal(tested[0][0],a.object.vision);assert.equal(nativeSense({object:{}},b),false);
});
