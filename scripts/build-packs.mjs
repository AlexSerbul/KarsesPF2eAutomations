import {actionMacroDocuments} from './action-shortcuts.mjs';
import {readFile,mkdir,writeFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {compilePack} from '@foundryvtt/foundryvtt-cli';
import {compendiumDocuments} from './content.mjs';
const root=new URL('../',import.meta.url),bundle=JSON.parse(await readFile(new URL('content/dragon-patron-form.json',root),'utf8'));
const source=new URL('dist/pack-source/homebrew/',root),destination=new URL('packs/homebrew/',root);await mkdir(source,{recursive:true});await mkdir(destination,{recursive:true});
for(const item of compendiumDocuments(bundle))await writeFile(new URL(item._id+'.json',source),JSON.stringify(item,null,2)+'\n');
await compilePack(fileURLToPath(source),fileURLToPath(destination));
console.log('Compiled native homebrew compendium: '+(await readdir(destination)).length+' files');

const macroSource=new URL('dist/pack-source/action-macros/',root),macroDestination=new URL('packs/action-macros/',root);await mkdir(macroSource,{recursive:true});await mkdir(macroDestination,{recursive:true});for(const macro of actionMacroDocuments())await writeFile(new URL(macro._id+'.json',macroSource),JSON.stringify(macro,null,2)+'\n');await compilePack(fileURLToPath(macroSource),fileURLToPath(macroDestination));console.log('Compiled native action macro compendium');

const referenceSource=new URL('dist/pack-source/references/',root),referenceDestination=new URL('packs/references/',root);await mkdir(referenceSource,{recursive:true});await mkdir(referenceDestination,{recursive:true});await writeFile(new URL('dragon-reference.json',referenceSource),await readFile(new URL('content/dragon-reference.json',root)));await compilePack(fileURLToPath(referenceSource),fileURLToPath(referenceDestination));console.log('Compiled native dragon reference journal');
