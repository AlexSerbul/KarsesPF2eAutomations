import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {dragonDamageGroups,dragonPickerHTML,chooseDragonForm} from '../scripts/dragon-picker.mjs';
const bundle=JSON.parse(await readFile(new URL('../content/dragon-patron-form.json',import.meta.url),'utf8')),choices=bundle.items.find(i=>i.key==='dragon-patron-form-effect').data.system.rules.find(r=>r.key==='ChoiceSet').choices;
test('collapsible dragon groups include every native dragon and preserve choice values',()=>{
 const groups=dragonDamageGroups(choices);assert.equal(groups.flatMap(([,group])=>group).length,40);assert.ok(groups.some(([type])=>type==='acid'));assert.deepEqual(new Set(choices.map(c=>c.value.tradition)),new Set(['arcane','divine','occult','primal']));const html=dragonPickerHTML(choices);assert.equal((html.match(/<details open>/g)??[]).length,groups.length);assert.match(html,/<summary>Fire/);assert.equal((html.match(/name="dragon"/g)??[]).length,40);
});
test('green matches follow this cast tradition and never exclude the other choices',()=>{for(const tradition of ['arcane','divine','occult','primal']){const html=dragonPickerHTML(choices,tradition);assert.equal((html.match(/class="kpa-tradition-match"/g)??[]).length,choices.filter(c=>c.value.tradition===tradition).length);assert.equal((html.match(/name="dragon"/g)??[]).length,40);}assert.doesNotMatch(dragonPickerHTML(choices),/class="kpa-tradition-match"/);});

test('the damage-group picker returns the original native choice object and cancellation has no selection',async()=>{
 globalThis.foundry={applications:{api:{DialogV2:{wait:async()=>choices.findIndex(c=>c.value.dragonType==='vizier')}}}};assert.deepEqual(await chooseDragonForm(choices),choices.find(c=>c.value.dragonType==='vizier').value);foundry.applications.api.DialogV2.wait=async()=>null;assert.equal(await chooseDragonForm(choices),null);
});
test('rank 10 description follows the short original-style format without changing statistics',()=>{
 const text=bundle.items.find(i=>i.key==='dragon-patron-form').data.system.description.value.match(/<p><strong>Heightened \(10th\)<\/strong>[\s\S]*?<\/p>/)[0];assert.ok(text.split(/\s+/).length<90);assert.match(text,/\+40-foot status bonus/);assert.match(text,/18d6/);assert.doesNotMatch(text,/all other statistics|instead of the 8th/);
});

test('picker uses a compact bounded window with scrollable content and keeps all choices',async()=>{
 let options;globalThis.foundry={applications:{api:{DialogV2:{wait:async data=>{options=data;return null;}}}}};
 await chooseDragonForm(choices,'occult');assert.deepEqual(options.classes,['kpa-dragon-picker']);assert.equal(options.position.width,620);
 const css=await readFile(new URL('../styles.css',import.meta.url),'utf8');assert.match(css,/max-height:min\(55vh,380px\)/);assert.match(css,/overflow-y:auto/);
 assert.equal((options.content.match(/name="dragon"/g)??[]).length,40);
});
