import {readFile,mkdir,writeFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {compilePack} from '@foundryvtt/foundryvtt-cli';
import {compendiumDocuments} from './content.mjs';
const root=new URL('../',import.meta.url),bundle=JSON.parse(await readFile(new URL('content/dragon-patron-form.json',root),'utf8'));
const source=new URL('dist/pack-source/homebrew/',root),destination=new URL('packs/homebrew/',root);await mkdir(source,{recursive:true});await mkdir(destination,{recursive:true});
for(const item of compendiumDocuments(bundle))await writeFile(new URL(item._id+'.json',source),JSON.stringify(item,null,2)+'\n');
await compilePack(fileURLToPath(source),fileURLToPath(destination));
console.log('Compiled native homebrew compendium: '+(await readdir(destination)).length+' files');
