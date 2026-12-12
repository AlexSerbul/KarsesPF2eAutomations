import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installGMRequests} from '../scripts/gm-requests.mjs';
test('a stalled native request creation cannot prevent the caller timeout from settling',async()=>{
 const player={id:'player',active:true},gm={id:'gm',active:true,isGM:true},users=[gm,player];users.activeGM=gm;
 globalThis.game={user:player,users};globalThis.Hooks={on(){},once(){}};globalThis.foundry={utils:{randomID:()=> 'request'}};
 globalThis.ChatMessage={create:()=>new Promise(()=>{})};
 const request=installGMRequests({requestFlag:'legendRequest',replyType:'legend-result',label:'Feat action',handle:()=>assert.fail('The requester is not the GM')});
 await assert.rejects(request({op:'bodyguard'},{timeout:5}),/timed out/);
});
