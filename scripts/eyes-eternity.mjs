import {rollOwner,sendPrompt} from './owner-prompts.mjs';
import {sharedDegree} from './fear-policy.mjs';
import {degreeCorrection,validDegree} from './corrections.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {integration,nativeSense} from './bridge.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {effectFor,counteractResult,featFor} from './legend-policy.mjs';
import {escapeHTML as escape} from './ui.mjs';
export const TRADITION_SKILLS={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'};
export function counteractStatistic(actor,traditions){
 const entries=Array.from(actor.spellcasting?.contents??actor.itemTypes?.spellcastingEntry??[]);
 const native=entries.filter(e=>!e.tradition||traditions.includes(e.tradition)).map(e=>e.counteraction).filter(s=>s?.check?.roll);
 if(native.length)return native.sort((a,b)=>(b.check.mod??b.mod)-(a.check.mod??a.mod))[0];
 const skills=[...new Set(traditions.map(t=>TRADITION_SKILLS[t]).filter(Boolean))].map(s=>actor.getStatistic(s)).filter(s=>s?.check?.roll);
 if(!skills.length)return null;
 const best=skills.sort((a,b)=>(b.check.mod??b.mod)-(a.check.mod??a.mod))[0];
 return best.clone?.({domains:['counteract-check'],check:{type:'counteract-check'}})??best;
}
const grants=new Map();
let queue=Promise.resolve();
export function invisibleSources(actor){
 const effects=(actor.itemTypes?.effect??[]).filter(e=>!e.isExpired&&!e.system?.expired&&(/invisib|disappear/.test(e.slug??e.system?.slug??'')||e.getFlag?.(ID,'invisibilitySpell')||e.getFlag?.('multi-point-token-vision','invisibilitySpell')));
 const ids=new Set(effects.map(e=>e.id));
 return [...effects,...(actor.itemTypes?.condition??[]).filter(c=>c.slug==='invisible'&&!ids.has(c.flags?.pf2e?.grantedBy?.id??c.system?.references?.parent?.id))];
}
const stamp=item=>item._stats?.modifiedTime??item._source?._stats?.modifiedTime??0;
export function verifiedTruesight(observer,subject){
 const effect=effectFor(observer?.actor,'eyes');if(!effect)return false;
 const sources=invisibleSources(subject.actor);if(!sources.length)return false;
 return sources.every(source=>{const grant=grants.get(observer.actor.uuid+'|'+source.uuid);return grant?.eye===effect.uuid&&grant.stamp===stamp(source);});
}
export function receiveGrant(message,{refresh=true}={}){
 const data=message.getFlag?.(ID,'truesightGrant');
 if(!data||!message.author?.isGM||!message.whisper?.length)return;
 if(data.success===false)grants.delete(data.actor+'|'+data.effect);else grants.set(data.actor+'|'+data.effect,data);
 if(grants.size>2000)grants.delete(grants.keys().next().value);
 if(refresh){refreshTruesightView(data).catch(e=>console.warn(e));if(game.user.isGM&&game.users.activeGM?.id===game.user.id)Promise.resolve(integration()?.sensoryResultsChanged?.()).catch(e=>console.warn(e));canvas.perception?.update?.({refreshVision:true});}
}
async function refreshTruesightView(data){
 const bridge=integration();if(!bridge?.truesightReach||!canvas.ready)return;
 const actor=await fromUuid(data.actor),effect=data.effect?await fromUuid(data.effect):null,eyes=effectFor(actor,'eyes');
 if(!eyes||!effect?.actor)return;
 const source=await fromUuid(eyes.system.context?.origin?.token);
 if(source?.parent?.id!==canvas.scene?.id)return;
 for(const target of canvas.scene.tokens)if(target.actor?.uuid===effect.actor.uuid)bridge.truesightReach(source,target);
 canvas.perception?.update?.({refreshVision:true});
}
export async function eyesCounteract(message){
 if(!game.user.isGM)throw Error('The GM selects the secret Truesight target.');
 const actor=await fromUuid(message.getFlag(ID,'eyesActor')),eyes=effectFor(actor,'eyes');if(!eyes)throw Error('Eyes That See Eternity has expired.');
 const spell=await fromUuid('Compendium.pf2e.spells-srd.Item.uqlxMQQeSGWEVjki');
 const traditions=spell?.system?.traits?.traditions??Object.keys(TRADITION_SKILLS),statistic=counteractStatistic(actor,traditions);
 if(!statistic)throw Error('No appropriate native counteract statistic or tradition skill is available.');
 const targets=Array.from(canvas.scene?.tokens??[]).filter(t=>t.actor&&t.actor.uuid!==actor.uuid);
 const choices=[{value:'',label:'Other magic (roll only)'},...targets.flatMap(t=>(t.actor.itemTypes?.effect??[]).concat(t.actor.itemTypes?.condition??[]).filter(e=>!e.isExpired&&(['illusion','morph','polymorph'].some(trait=>e.system?.traits?.value?.includes(trait))||invisibleSources(t.actor).some(i=>i.uuid===e.uuid))).map(e=>({value:e.uuid,label:t.name+' — '+e.name})))];
 const selection=await foundry.applications.api.DialogV2.wait({window:{title:'Truesight — counteract'},rejectClose:false,
 content:'<p>'+escape(statistic.label)+'; counteract rank '+Math.ceil(actor.level/2)+'. Reveals appearance only.</p><label>Effect <select name="effect">'+choices.map(e=>'<option value="'+escape(e.value)+'">'+escape(e.label)+'</option>').join('')+'</select></label><label><input name="confirm" type="checkbox">This magic is in view within 60 feet (required for other magic or unavailable sight data).</label><label>Effect DC <input name="dc" type="number" required min="0"></label><label>Effect counteract rank <input name="rank" type="number" required min="0"></label>',
 buttons:[{action:'roll',label:'Prompt counteract roll',callback:(_e,_b,d)=>({effect:d.element.querySelector('[name=effect]').value,confirm:d.element.querySelector('[name=confirm]').checked,dc:d.element.querySelector('[name=dc]').value===''?NaN:Number(d.element.querySelector('[name=dc]').value),rank:d.element.querySelector('[name=rank]').value===''?NaN:Number(d.element.querySelector('[name=rank]').value)})}]});
 if(!selection)return;
 if(!Number.isFinite(selection.dc)||selection.dc<=0||!Number.isInteger(selection.rank)||selection.rank<0)throw Error('Enter a valid DC and counteract rank.');
 const targetEffect=selection.effect?await fromUuid(selection.effect):null;
 if(selection.effect&&(!targetEffect?.actor||!choices.some(c=>c.value===targetEffect.uuid)))throw Error('Invalid target effect.');
 const source=await fromUuid(eyes.system.context?.origin?.token);
 const contacts=targets.filter(t=>t.actor.uuid===targetEffect?.actor?.uuid&&Number.isFinite(source?.object?.distanceTo?.(t.object))&&source.object.distanceTo(t.object)<=60);
 const bridge=integration();
 if(targetEffect&&source&&bridge?.truesightReach){if(!contacts.some(t=>bridge.truesightReach(source,t)===true))throw Error('This effect is not in sight within 60 feet.');}
 else if(targetEffect&&contacts.length&&contacts.some(t=>nativeSense(source,t))){}
 else if(!selection.confirm)throw Error('Confirm visible magic within 60 feet before rolling.');
 const rank=Math.ceil(actor.level/2);
 const initiator=message.getFlag(ID,'eyesInitiator');
 const owner=game.users.get?.(initiator)?.isGM?null:rollOwner(actor,initiator);
 const store=await ChatMessage.create({content:'Truesight counteract record',whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flags:{[ID]:{eyesTransaction:{roller:owner?.id??game.user.id,actor:actor.uuid,eye:eyes.uuid,effect:targetEffect?.uuid??null,stamp:targetEffect?stamp(targetEffect):0,rank,targetRank:selection.rank,dc:selection.dc}}}});
 if(owner)return sendPrompt(owner,actor,'eyes',{id:store.id,eye:eyes.uuid,traditions});
 return statistic.check.roll({item:featFor(actor,'eyes-that-see-eternity'),target:targetEffect?.actor,title:'Eyes That See Eternity — counteract',dc:{value:selection.dc,visible:false},skipDialog:false,messageMode:'gm',rollMode:'gmroll',traits:['secret'],extraRollOptions:['action:eyes-that-see-eternity','counteract-check','secret','kpa:eyes-counteract:'+store.id]});

}
export async function rollEyesPrompt({id,eye,traditions},actor){
 if(!actor.isOwner||effectFor(actor,'eyes')?.uuid!==eye)throw Error('Eyes That See Eternity has expired.');
 const statistic=counteractStatistic(actor,traditions);
 if(!statistic)throw Error('Counteract statistic unavailable.');
 return statistic.check.roll({item:featFor(actor,'eyes-that-see-eternity'),title:'Eyes That See Eternity — counteract',
  skipDialog:false,messageMode:'blind',rollMode:'blindroll',traits:['secret'],
  extraRollOptions:['action:eyes-that-see-eternity','counteract-check','secret','kpa:eyes-counteract:'+id]});
}
export async function resolveEyesCounteract(message,override){
 const context=message.flags?.pf2e?.context,ref=context?.options?.find(o=>o.startsWith('kpa:eyes-counteract:'))?.slice('kpa:eyes-counteract:'.length);
 if(!ref||!message.author||!message.rolls?.[0])return;
 const store=game.messages.get(ref),data=store?.getFlag(ID,'eyesTransaction');
 if(!data||data.roller&&message.author.id!==data.roller)return;
 const actor=await fromUuid(data.actor);if(effectFor(actor,'eyes')?.uuid!==data.eye)return;
 if(!message.author.isGM){
  if(!data.roller||!message.blind||message.actor?.uuid!==data.actor||!actor.testUserPermission(message.author,'OWNER'))return;
 }else if(context.dc?.value!==data.dc)return;
 if(override!==undefined&&data.message&&data.message!==message.id)throw Error('Use the latest counteract roll.');
 const fingerprint=message.id+'|'+JSON.stringify(message.rolls[0].toJSON());
 if(override===undefined&&data.fingerprint===fingerprint)return;
 const degree=override??(message.author.isGM?message.rolls[0].degreeOfSuccess??['criticalFailure','failure','success','criticalSuccess'].indexOf(context.outcome)
   :sharedDegree(message.rolls[0],data.dc,context.dosAdjustments));
 if(!validDegree(degree))return;
 const success=counteractResult(degree,data.rank,data.targetRank);
 await store.setFlag(ID,'eyesTransaction',{...data,success,fingerprint,degree,message:message.id});
 await message.setFlag(ID,'eyesCounteract',{success});
 const note='<p class="kpa-eyes-result">Truesight: '+(success?'see through this effect; the effect remains active.':'cannot see through this effect.')+'</p>';
 await message.update({flavor:(message.flavor??'').replace(/<p class="kpa-eyes-result">[\s\S]*?<\/p>/g,'')+note});
 if(data.effect&&(success||data.success===true)){
  const owners=game.users.filter(u=>u.isGM||actor.testUserPermission(u,'OWNER')).map(u=>u.id);
  await ChatMessage.create({content:'Truesight perception updated.',whisper:owners,flags:{[ID]:{truesightGrant:{actor:data.actor,eye:data.eye,effect:data.effect,stamp:data.stamp,success}}}});
 }
}
export function installEyesCounteract(){
 const correct=installGMRequests({requestFlag:'eyesCorrection',label:'Truesight',handle:({id,degree},user)=>{
  if(!user.isGM||!validDegree(degree))throw Error('Invalid Truesight correction.');
  const message=game.messages.get(id);if(!message)throw Error('Use the current roll.');
  return queue=queue.catch(()=>{}).then(()=>resolveEyesCounteract(message,degree));
 }});
 const enqueueCounteract = message => {
  if(!game.user.isGM || game.users.activeGM?.id!==game.user.id ||
     !message.flags?.pf2e?.context?.options?.some(option=>option.startsWith('kpa:eyes-counteract:')))return;
  queue=queue.catch(()=>{}).then(()=>resolveEyesCounteract(message));
 };
 Hooks.on('createChatMessage',message=>{receiveGrant(message);enqueueCounteract(message);});
 Hooks.on('updateChatMessage',(message,change)=>{if(Object.hasOwn(change,'rolls'))enqueueCounteract(message);});
 Hooks.once('ready',()=>{for(const m of game.messages.contents)receiveGrant(m,{refresh:false});});
 Hooks.on('canvasReady',()=>{for(const data of grants.values())refreshTruesightView(data).catch(e=>console.warn(e));});
 Hooks.on('renderChatMessageHTML',(message,html)=>{
  const ref=message.flags?.pf2e?.context?.options?.find(o=>o.startsWith('kpa:eyes-counteract:'));
  if(game.user.isGM&&ref&&message.rolls?.length){
   const record=game.messages.get(ref.slice('kpa:eyes-counteract:'.length))?.getFlag(ID,'eyesTransaction');
   if(record)degreeCorrection(message,html,{kind:'eyes',label:'Force resolve Truesight',rows:[{name:'Counteract',degree:record.degree}],
    apply:([degree])=>correct({id:message.id,degree})});
  }
  const root=html?.[0]??html;if(message.getFlag(ID,'eyesTransaction')){if(root)root.hidden=true;return;}if(!root||!game.user.isGM||!message.getFlag(ID,'eyesActor')||root.querySelector('[data-kpa-counteract]'))return;
  const button=document.createElement('button');button.type='button';button.dataset.kpaCounteract='';button.textContent='Counteract with Truesight';
  button.addEventListener('click',()=>eyesCounteract(message).catch(e=>ui.notifications.warn(e.message)));root.querySelector('.message-content')?.append(button);
 });
 const module=game.modules.get(ID);module.api={...module.api,truesight:{confirmed:verifiedTruesight}};
}
