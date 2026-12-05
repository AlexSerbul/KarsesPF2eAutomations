import {test} from 'node:test';import assert from 'node:assert/strict';
import {registerSettings,MODULE_ID as ID} from '../scripts/settings.mjs';import {wrapMirrorRoll} from '../scripts/mirror-image.mjs';
test('settings register at init before game.user exists, and subsequent skill checks cannot hit an unregistered Mirror Image setting',async()=>{
 const registry=new Map();globalThis.game={settings:{register(ns,key,config){registry.set(ns+'.'+key,config);},get(ns,key){const entry=registry.get(ns+'.'+key);if(!entry)throw Error('not a registered game setting');return entry.default;}}};
 registerSettings();assert.equal(registry.size,3);assert.ok(registry.has(ID+'.mirrorImageEnabled'));assert.ok([...registry.values()].every(c=>c.restricted&&c.scope==='world'));
 let called=0;await wrapMirrorRoll(async()=>{called++;})({}, {type:'skill-check'});assert.equal(called,1);
});
import {installDragonPatron} from '../scripts/dragon-patron.mjs';import {readFile} from 'node:fs/promises';
test('real init-to-cast lifecycle registers the setting before user load and creates the chosen heightened form without dragging',async()=>{
 const registry=new Map(),hooks=new Map(),created=[];globalThis.game={settings:{register(ns,key,config){registry.set(ns+'.'+key,config);},get(ns,key){if(!registry.has(ns+'.'+key))throw Error('not a registered game setting');return registry.get(ns+'.'+key).default;}},time:{worldTime:10}};registerSettings();game.user={id:'player'};
 const bundle=JSON.parse(await readFile(new URL('../content/dragon-patron-form.json',import.meta.url),'utf8')),data=bundle.items.find(i=>i.key==='dragon-patron-form-effect').data;globalThis.fromUuid=async()=>({system:data.system,toObject:()=>structuredClone(data)});globalThis.Hooks={on:(name,fn)=>{const old=hooks.get(name);hooks.set(name,old?(...args)=>{old(...args);return fn(...args);}:fn);}};globalThis.foundry={applications:{api:{DialogV2:{wait:async()=>data.system.rules.find(r=>r.key==='ChoiceSet').choices.findIndex(c=>c.value.dragonType==='vizier')}}}};globalThis.ui={notifications:{error:assert.fail}};
 const actor={uuid:'Actor.pc',isOwner:true,itemTypes:{effect:[]},async createEmbeddedDocuments(_type,docs){created.push(...docs);return docs.map((doc,index)=>({...doc,id:'effect'+index}));}};installDragonPatron();
 const message={id:'cast10',uuid:'ChatMessage.cast10',actor,item:{type:'spell',slug:'dragon-patron-form',uuid:'Actor.pc.Item.spell',rank:10},flags:{pf2e:{origin:{castRank:10,rollOptions:['origin:action:slug:cast-a-spell']}}}};
 await hooks.get('createChatMessage')(message,{},'player');assert.equal(created.length,1);assert.equal(created[0].system.level.value,10);assert.equal(created[0].flags.pf2e.rulesSelections.dragonForm.dragonType,'vizier');assert.deepEqual(created[0].system.rules.find(r=>r.key==='ChoiceSet').selection,created[0].flags.pf2e.rulesSelections.dragonForm);
 foundry.applications.api.DialogV2.wait=async()=>null;await hooks.get('createChatMessage')({...message,id:'cancelled'}, {},'player');assert.equal(created.length,1);
});
