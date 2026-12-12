import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FALCON,falconFeat,falconEffects,falconPosition,falconCompendiumItem,falconEffectUUID,hasFlySpeed} from '../scripts/falcon-policy.mjs';
import {useFalconForActor,wrapFalconStrike,prepareFalconStrikes} from '../scripts/falcon-swoop.mjs';
import {actionDragData,actionMacroDocuments} from '../scripts/action-shortcuts.mjs';
const ID='karses-pf2e-automations';
function fixture(){
 const items=new Map(),effects=[],warnings=[];
 const actor={uuid:'Actor.a',isOwner:true,items,itemTypes:{feat:[{id:'feat',slug:'falcon-swoop',uuid:'Actor.a.Item.feat'}],effect:effects},
 system:{attributes:{speed:{otherSpeeds:[{type:'fly',total:30}]}},actions:[]},getReach:()=>10,
 async createEmbeddedDocuments(_type,data){return data.map((d,n)=>{const e={...d,id:'effect'+n,getFlag:(id,key)=>d.flags?.[id]?.[key]};items.set(e.id,e);effects.push(e);return e;});},
 async deleteEmbeddedDocuments(_type,ids){for(const id of ids){items.delete(id);const n=effects.findIndex(e=>e.id===id);if(n>=0)effects.splice(n,1);}}};
 const scene={uuid:'Scene.s'},source={uuid:'Scene.s.Token.a',actor,elevation:10,parent:scene,object:{distanceTo:()=>5}},target={uuid:'Scene.s.Token.t',elevation:0,parent:scene,object:{}};
 globalThis.canvas={scene:{tokens:[source]},tokens:{controlled:[{document:source}]}};
 globalThis.game={time:{worldTime:100},combat:{started:true,combatant:{initiative:20}},user:{targets:new Set([{document:target}])}};
 globalThis.fromUuid=async uuid=>uuid===falconEffectUUID?falconCompendiumItem():uuid===source.uuid?source:null;
 globalThis.ui={notifications:{warn:m=>warnings.push(m),info:()=>{}}};
 return {actor,source,target,items,effects,warnings};
}
test('Falcon Swoop requires the actual feat and a current prepared fly Speed',async()=>{
 const f=fixture();assert.ok(falconFeat(f.actor));assert.ok(hasFlySpeed(f.actor));
 f.actor.itemTypes.feat=[];await assert.rejects(useFalconForActor(f.actor),/does not have/);
 f.actor.itemTypes.feat=[{sourceId:'Compendium.pf2e.feats-srd.Item.'+FALCON.feat}];assert.ok(falconFeat(f.actor));
 f.actor.system.attributes.speed.otherSpeeds=[];await assert.rejects(useFalconForActor(f.actor),/fly Speed/);assert.equal(f.effects.length,0);
});
test('repeated/concurrent activation creates one compendium-sourced current-turn effect',async()=>{
 const f=fixture();await Promise.all([useFalconForActor(f.actor),useFalconForActor(f.actor)]);
 assert.equal(f.effects.length,1);assert.equal(f.effects[0]._stats.compendiumSource,falconEffectUUID);
 assert.equal(f.effects[0].system.context.origin.token,f.source.uuid);assert.equal(f.effects[0].system.duration.value,0);
 assert.equal(f.effects[0].system.duration.expiry,'turn-end');assert.equal(f.effects[0].system.start.initiative,20);
 await useFalconForActor(f.actor);assert.equal(f.effects.length,1);
});
test('native distance, melee reach, ranged first increment and relative elevation are checked at Strike time',()=>{
 const f=fixture(),melee={isRanged:false},ranged={isRanged:true,range:{increment:30}};
 assert.deepEqual(falconPosition(f.source,f.target,melee,f.actor),{valid:true,above:true,distance:5});
 f.source.elevation=0;assert.equal(falconPosition(f.source,f.target,melee,f.actor).above,false);
 f.source.elevation=-5;assert.equal(falconPosition(f.source,f.target,melee,f.actor).above,false);
 f.source.object.distanceTo=()=>30;assert.equal(falconPosition(f.source,f.target,ranged,f.actor).valid,true);
 f.source.object.distanceTo=()=>35;assert.equal(falconPosition(f.source,f.target,ranged,f.actor).valid,false);
 assert.equal(falconPosition(f.source,f.target,melee,f.actor).valid,false);
 f.source.object.distanceTo=()=>5;f.target.level='upstairs';f.source.level='ground';
 assert.equal(falconPosition(f.source,f.target,ranged,f.actor).valid,false);
});
test('above-only ephemeral native Off-Guard applies to the one Strike, retaining options and prompt',async()=>{
 const f=fixture();await useFalconForActor(f.actor);let params;
 const roll=wrapFalconStrike(async p=>{params=p;return {total:25};},f.actor,{isRanged:false});
 assert.ok(await roll({options:['other:feat'],skipDialog:true}));
 assert.ok(params.options.includes('falcon-swoop:from-above'));assert.ok(params.options.includes('other:feat'));
 assert.ok(params.options.includes('self:action:trait:flourish'));assert.equal(params.skipDialog,false);assert.equal(f.effects.length,0);
 const template=falconCompendiumItem(),rule=template.system.rules.find(r=>r.key==='EphemeralEffect');
 assert.deepEqual(rule.selectors,['strike-attack-roll']);assert.deepEqual(rule.predicate,['falcon-swoop:from-above']);
 assert.equal(rule.uuid,'Compendium.pf2e.conditionitems.Item.AJh5ex99aV6VTggg');
 assert.equal(f.target.actor,undefined,'no target actor is mutated or given a persistent condition');
});
test('level or lower Strike consumes the opportunity without granting Off-Guard',async()=>{
 const f=fixture();await useFalconForActor(f.actor);f.source.elevation=0;
 const roll=wrapFalconStrike(async p=>{assert.ok(!p.options.includes('falcon-swoop:from-above'));return {total:10};},f.actor,{isRanged:false});
 await roll({options:['falcon-swoop:from-above']});assert.equal(f.effects.length,0);
});
test('cancelled dialogs, previews and illegal range do not consume the effect',async()=>{
 const f=fixture();await useFalconForActor(f.actor);let calls=0;
 const roll=wrapFalconStrike(async()=>{calls++;return null;},f.actor,{isRanged:false});
 await roll();assert.equal(f.effects.length,1);
 await roll({getFormula:true});assert.equal(f.effects.length,1);
 f.source.object.distanceTo=()=>20;await roll();assert.equal(calls,2);assert.equal(f.effects.length,1);
 assert.match(f.warnings.at(-1),/reach/);
});
test('native auto-removal and concurrent pending Strikes do not delete unrelated effects or consume twice',async()=>{
 const f=fixture();await useFalconForActor(f.actor);f.items.set('unrelated',{id:'unrelated'});
 let finish;const roll=wrapFalconStrike(async()=>{await new Promise(r=>finish=r);await f.actor.deleteEmbeddedDocuments('Item',['effect0']);return {total:20};},f.actor,{isRanged:false});
 const first=roll(),second=roll();assert.equal(await second,null);await new Promise(r=>setTimeout(r,0));finish();await first;
 assert.ok(f.items.has('unrelated'));assert.equal(f.effects.length,0);
});
test('alternate usages and MAP variants wrap once and main aliases use the same wrapper',async()=>{
 const f=fixture();let calls=0;const original=async()=>{calls++;return {total:21};};
 const alt={item:{isRanged:true,range:{increment:30}},variants:[{roll:original}]};
 const strike={item:{isRanged:false},variants:[{roll:original},{roll:original}],roll:original,attack:original,altUsages:[alt]};
 f.actor.system.actions=[strike];prepareFalconStrikes(f.actor);const fn=strike.variants[0].roll;prepareFalconStrikes(f.actor);
 assert.equal(strike.variants[0].roll,fn);assert.equal(strike.roll,strike.attack);assert.equal(strike.roll,fn);
 await useFalconForActor(f.actor);await alt.variants[0].roll();assert.equal(calls,1);assert.equal(f.effects.length,0);
});
test('Falcon Swoop HUD drag and persistent shortcut call the same public action',async()=>{
 const f=fixture(),data=actionDragData('falcon-swoop',f.actor),macro=actionMacroDocuments().find(m=>m.name==='Falcon Swoop');
 assert.equal(data.fromSidebar.macroUUID,'Compendium.'+ID+'.action-macros.Macro.FalconSwoopMac01');
 assert.equal(macro._id.length,16);assert.equal(FALCON.effect.length,16);
 const calls=[],AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 await new AsyncFunction('actor','game','ui',macro.command)(f.actor,{modules:new Map([[ID,{api:{falconSwoop:{useForActor:a=>calls.push(a)}}}]])},ui);
 assert.deepEqual(calls,[f.actor]);
});

test('modern flight does not access the deprecated speed getter',()=>{const {actor}=fixture();actor.system.movement={speeds:{fly:{value:30}}};Object.defineProperty(actor.system.attributes,'speed',{get(){assert.fail('deprecated speed getter');}});assert.equal(hasFlySpeed(actor),true);actor.system.movement.speeds.fly.value=0;assert.equal(hasFlySpeed(actor),false);});
test('from above must clear the target body, including Huge and configured heights',()=>{const {actor,source,target}=fixture();target.actor={system:{traits:{size:{value:'huge'}}}};const weapon={isRanged:false};assert.equal(falconPosition(source,target,weapon,actor).above,false);source.elevation=15;assert.equal(falconPosition(source,target,weapon,actor).above,false);source.elevation=20;assert.equal(falconPosition(source,target,weapon,actor).above,true);target.getFlag=()=>({height:25});assert.equal(falconPosition(source,target,weapon,actor).above,false);});

test('a non-GM owner applies Falcon Swoop locally with no active GM or authority request',async()=>{const {actor,effects}=fixture();game.user.id='player';game.user.isGM=false;game.users={activeGM:null};await useFalconForActor(actor);assert.equal(effects.length,1);assert.equal(effects[0].getFlag(ID,'falconActivatedBy'),'player');});
