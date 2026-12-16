import {test} from 'node:test';import assert from 'node:assert/strict';
import {FearService,correlation,actionOption,saveOption,validateAction} from '../scripts/fear-actions.mjs';
const ID='karses-pf2e-automations';
function fixture(action='scare-to-death'){
 let serial=0,clock=1;const docs=new Map(),messages=new Map(),savePrompts=[];const owner={id:'player',active:true,isGM:false},gm={id:'gm',active:true,isGM:true};
 globalThis.fromUuid=async id=>docs.get(id);globalThis.foundry={utils:{randomID:()=>String(++serial)}};
 globalThis.game={messages,time:{worldTime:100},users:Object.assign([owner,gm],{activeGM:gm}),pf2e:{ConditionManager:{getCondition:slug=>({id:slug,img:'condition.svg',sourceId:'Compendium.pf2e.conditionitems.Item.'+slug})}}};globalThis.canvas={scene:{id:'scene'}};
 function actor(id){const a={uuid:id,itemTypes:{effect:[],feat:[{slug:action}]},items:new Map(),rank:4,modeOfBeing:'living',languages:['common'],_stats:{modifiedTime:0},system:{attributes:{immunities:[]}},
 isOfType:type=>['creature','character'].includes(type),testUserPermission:u=>u.id===owner.id,isAllyOf:()=>false,
 getStatistic:skill=>({rank:4,dc:{value:skill==='intimidation'?35:25},withRollOptions(){return this;}}),
 getCondition(slug){return [...this.items.values()].find(i=>i.slug===slug);},hasCondition(slug){return slug==='dead'?!!this.dead:!!this.getCondition(slug);},
 async increaseCondition(slug,{value,max=Infinity}){let i=this.getCondition(slug);if(!i){i=makeItem({system:{value:{value:0}},slug});this.items.set(i.id,i);}await i.update({'system.value.value':Math.min(max,i.value+value)});},
 async toggleStatusEffect(_slug,{active}){this.dead=active;this._stats.modifiedTime=++clock;},
 async createEmbeddedDocuments(_type,items){return items.map(data=>{const item=makeItem(data);this.items.set(item.id,item);this.itemTypes.effect.push(item);return item;});},
 async deleteEmbeddedDocuments(_type,ids){for(const id of ids)this.items.delete(id);this.itemTypes.effect=this.itemTypes.effect.filter(i=>!ids.includes(i.id));}};
 function makeItem(data){const i={...structuredClone(data),id:'item'+(++serial),_stats:{modifiedTime:++clock},get value(){return this.system.value?.value;},getFlag(ns,key){return this.flags?.[ns]?.[key];},async update(update){if('system.value.value'in update)this.system.value.value=update['system.value.value'];this._stats.modifiedTime=++clock;}};return i;}
 docs.set(id,a);return a;}
 function token(id){const t={uuid:id,name:id,parent:{id:'scene'},actor:actor(id+'actor'),object:{distanceTo:()=>25}};docs.set(id,t);return t;}
 const source=token('source'),target=token('target');
 globalThis.ChatMessage={create:async data=>{const m={...data,id:'message'+(++serial),getFlag(ns,key){return this.flags?.[ns]?.[key];},async setFlag(ns,key,val){this.flags??={};this.flags[ns]??={};this.flags[ns][key]=structuredClone(val);},async update(data){Object.assign(this,data);}};messages.set(m.id,m);return m;}};
 const service=new FearService({validate:async()=>({source,targets:[target],config:{traits:['fear'],immunity:action==='scare-to-death'?60:86400},penalty:0}),rollSave:async record=>savePrompts.push(structuredClone(record))});
 async function prepare(){return service.prepare({action,source:source.uuid,targets:[target.uuid]},owner);}
 function check(id,degree,{save=false,revision,reroll=false,keepTotal}={}){const total=keepTotal??[10,20,30,40][degree],m={id:'check'+(++serial),actor:save?target.actor:source.actor,author:save?gm:owner,flavor:'Native card',rolls:[{total,naturalResult:10,degreeOfSuccess:degree}],flags:{pf2e:{context:{dc:{value:save?35:25},isReroll:reroll,options:[save?saveOption(id,revision):actionOption(id),'action:'+action]}}},async update(data){this.flavor=data.flavor;}};messages.set(m.id,m);return m;}
 return {service,source,target,owner,gm,prepare,check,messages,savePrompts};
}
test('correlation survives PF2e kept reroll without copying module flags',()=>{assert.deepEqual(correlation({flags:{pf2e:{context:{options:['foo',actionOption('tx')]}}}}),{id:'tx',save:false});});
test('player check auto-resolves and Scare critical success prompts GM; normal Fortitude failure never kills',async()=>{
 const f=fixture(),{id}=await f.prepare(),check=f.check(id,3);await f.service.resolve(check);assert.equal(f.savePrompts.length,1);assert.equal(f.target.actor.hasCondition('dead'),false);
 const record=f.messages.get(id).getFlag(ID,'transaction'),save=f.check(id,1,{save:true,revision:record.revision});await f.service.resolve(save);
 assert.equal(f.target.actor.getCondition('frightened').value,2);assert.ok(f.target.actor.itemTypes.effect.some(i=>i.name.endsWith('fleeing')));assert.equal(f.target.actor.hasCondition('dead'),false);
 await f.service.resolve(save);assert.equal(f.target.actor.itemTypes.effect.filter(i=>i.name.endsWith('fleeing')).length,1);
});
test('Hero Point action reroll replaces previous effects and never duplicates immunity or accepts an obsolete save',async()=>{
 const f=fixture(),{id}=await f.prepare();await f.service.resolve(f.check(id,3));const original=f.messages.get(id).getFlag(ID,'transaction');
 await f.service.resolve(f.check(id,1,{save:true,revision:original.revision}));assert.equal(f.target.actor.getCondition('frightened').value,2);
 const kept=f.check(id,0,{reroll:true});await f.service.resolve(kept);assert.equal(f.target.actor.getCondition('frightened'),undefined);assert.equal(f.target.actor.itemTypes.effect.some(i=>i.name.endsWith('fleeing')),false);assert.equal(f.target.actor.itemTypes.effect.filter(i=>i.name.startsWith('Immunity:')).length,1);
 await f.service.resolve(f.check(id,0,{save:true,revision:original.revision}));assert.equal(f.target.actor.hasCondition('dead'),false);
});
test('kept-old reroll keeps the result; save reroll reverses its own death outcome',async()=>{
 const f=fixture(),{id}=await f.prepare();await f.service.resolve(f.check(id,3));const r=f.messages.get(id).getFlag(ID,'transaction');
 await f.service.resolve(f.check(id,0,{save:true,revision:r.revision}));assert.equal(f.target.actor.hasCondition('dead'),true);
 await f.service.resolve(f.check(id,2,{save:true,revision:r.revision,reroll:true}));assert.equal(f.target.actor.hasCondition('dead'),false);assert.equal(f.target.actor.getCondition('frightened').value,2);
 await f.service.resolve(f.check(id,3,{reroll:true,keepTotal:40}));assert.equal(f.savePrompts.length,2);assert.equal(f.target.actor.itemTypes.effect.filter(i=>i.name.startsWith('Immunity:')).length,1);
});
test('reroll rollback preserves unrelated higher frightened and only removes transaction-owned timed effects',async()=>{
 const f=fixture('disturbing-knowledge'),{id}=await f.prepare();await f.service.resolve(f.check(id,3));await f.target.actor.increaseCondition('frightened',{value:2});
 await f.service.resolve(f.check(id,1,{reroll:true}));assert.equal(f.target.actor.getCondition('frightened').value,3);assert.equal(f.target.actor.itemTypes.effect.some(i=>i.name.endsWith('confused')),false);
});
test('Disturbing Knowledge critical failure self-frightened is undone by a successful reroll',async()=>{
 const f=fixture('disturbing-knowledge'),{id}=await f.prepare();await f.service.resolve(f.check(id,0));assert.equal(f.source.actor.getCondition('frightened').value,1);
 await f.service.resolve(f.check(id,2,{reroll:true}));assert.equal(f.source.actor.getCondition('frightened'),undefined);assert.equal(f.target.actor.getCondition('frightened').value,1);
});
test('a forged different PC cannot resolve a prepared transaction and preparation stores DCs only in GM-whisper record',async()=>{
 const f=fixture(),prepared=await f.prepare();assert.deepEqual(Object.keys(prepared).sort(),['id','penalty']);const store=f.messages.get(prepared.id);assert.equal(store.blind,true);assert.deepEqual(store.whisper,['gm']);
 const m=f.check(prepared.id,3);m.author={id:'stranger',active:true};await f.service.resolve(m);assert.equal(f.savePrompts.length,0);
});
test('validation refuses missing feats before any player roll',async()=>{
 const f=fixture();f.source.actor.itemTypes.feat=[];await assert.rejects(validateAction({action:'scare-to-death',source:'source',targets:['target'],language:'common'},f.owner),/feat/);
});
import {rollPlayerAction,rollFearSave} from '../scripts/fear-hud.mjs';
test('the initial native roll prompt executes on the owning player client, includes the action reference and supports cancellation',async()=>{
 const f=fixture();game.user=f.owner;let args,who;f.source.actor.getStatistic=()=>({check:{roll:async data=>{who=game.user.id;args=data;return null;}}});
 const result=await rollPlayerAction({action:'scare-to-death',source:'source',targets:['target']},{id:'transaction',penalty:0});assert.equal(result,null);assert.equal(who,'player');assert.equal(args.skipDialog,false);assert.equal(args.dc.slug,'will');assert.ok(args.extraRollOptions.includes('kpa:action:transaction'));assert.equal(f.target.actor.items.size,0);
});
test('chat updates and volatile Roll serialization never repeat Scare saves or Disturbing Knowledge effects',async()=>{
 for(const action of ['scare-to-death','disturbing-knowledge']){const f=fixture(action),{id}=await f.prepare(),message=f.check(id,3);let count=0;message.rolls[0].toJSON=()=>({total:40,transient:++count});await f.service.resolve(message);const before=f.target.actor.items.size;await f.service.resolve(message);await f.service.resolve(message);assert.equal(f.target.actor.items.size,before);if(action==='scare-to-death'){const record=f.messages.get(id).getFlag(ID,'transaction');await f.service.promptSave(record);assert.equal(f.savePrompts.length,1);}}
});
test('immunity icon uses the source token, with a prototype-token fallback',async()=>{
 const f=fixture('disturbing-knowledge');f.source.texture={src:'source-token.webp'};const {id}=await f.prepare();await f.service.resolve(f.check(id,2));assert.equal(f.target.actor.itemTypes.effect.find(i=>i.name.startsWith('Immunity:')).img,'source-token.webp');
});

test('Scare incapacitation applies only to Fortitude without editing the feat',async()=>{
 const f=fixture();let initial,save;const feat=f.source.actor.itemTypes.feat[0];feat.system={traits:{value:['emotion','fear','incapacitation']}};feat.clone=update=>({system:{traits:{value:update['system.traits.value']}}});
 f.source.actor.getStatistic=()=>({check:{roll:async args=>{initial=args;}}});f.target.actor.getStatistic=()=>({check:{roll:async args=>{save=args;}}});
 await rollPlayerAction({action:'scare-to-death',source:'source',targets:['target']},{id:'tx',penalty:0});
 assert.ok(!initial.traits.includes('incapacitation'));assert.ok(!initial.extraRollOptions.includes('item:trait:incapacitation'));assert.deepEqual(initial.item.system.traits.value,['emotion','fear']);assert.ok(feat.system.traits.value.includes('incapacitation'));
 await rollFearSave({source:'source',targets:[{uuid:'target'}],action:'scare-to-death',saveDC:35,id:'tx',revision:'r'});
 assert.ok(save.traits.includes('incapacitation'));assert.ok(save.extraRollOptions.includes('item:trait:incapacitation'));assert.equal(save.origin,f.source.actor);assert.equal(save.item,feat);assert.equal(save.skipDialog,false);
});
test('GM correction replaces fear results without stacking immunity, rejects players and obsolete saves',async()=>{
 const f=fixture(),{id}=await f.prepare(),m=f.check(id,1);await f.service.resolve(m);
 const payload={message:m.id,values:[3]};
 await assert.rejects(f.service.correct(payload,f.owner),/GM/);
 await f.service.correct(payload,f.gm);assert.equal(f.savePrompts.length,1);
 const save=f.check(id,1,{save:true,revision:f.savePrompts[0].revision});
 save.author=f.owner;await f.service.resolve(save);
 assert.equal(f.target.actor.getCondition('frightened').value,2);
 await f.service.correct({...payload,values:[0]},f.gm);
 assert.equal(f.target.actor.itemTypes.effect.length,1);
 await assert.rejects(f.service.correct({message:save.id,values:[3]},f.gm),/current/);
});
