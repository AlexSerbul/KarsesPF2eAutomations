import {rollOwner,sendPrompt} from './owner-prompts.mjs';
import {degreeCorrection} from './corrections.mjs';
import {actionDragData,sourceForActor} from './action-shortcuts.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {FearService,actionOption,saveOption,correlation} from './fear-actions.mjs';
import {FEAR_ACTIONS,actionFeat} from './fear-policy.mjs';
import {escapeHTML as escape} from './ui.mjs';
export async function rollPlayerAction(payload,prepared){
  const source=await fromUuid(payload.source),target=await fromUuid(payload.targets[0]),config=FEAR_ACTIONS[payload.action],feat=actionFeat(source.actor,payload.action);
  const modifiers=prepared.penalty?[new game.pf2e.Modifier({slug:'scare-to-death-unintelligible',label:'Cannot hear or understand',modifier:prepared.penalty,type:'circumstance'})]:[];
  return source.actor.getStatistic(config.skill).check.roll({token:source,target:target.actor,item:payload.action==='scare-to-death'&&feat?.system?.traits?.value?.includes('incapacitation')?feat.clone({'system.traits.value':feat.system.traits.value.filter(t=>t!=='incapacitation')},{keepId:true}):feat,action:payload.action,title:config.name,dc:{slug:'will',visible:false},traits:config.traits,modifiers,extraRollOptions:[actionOption(prepared.id),'action:'+payload.action,...config.traits.map(t=>'item:trait:'+t)],skipDialog:false,messageMode:'public',rollMode:'publicroll'});
 }


export async function rollFearSave(record,ownerActor){const source=await fromUuid(record.source),target=await fromUuid(record.targets[0].uuid);if(!source?.actor||!target?.actor)throw Error('The original creatures are unavailable');
  if(ownerActor&&ownerActor.uuid!==target.actor.uuid)throw Error('The save target changed.');
  return target.actor.getStatistic('fortitude').check.roll({token:target,origin:source.actor,item:actionFeat(source.actor,record.action),title:'Scare to Death — Fortitude',dc:{value:record.saveDC,visible:false},traits:['emotion','fear','incapacitation'],extraRollOptions:[saveOption(record.id,record.revision),'action:scare-to-death','item:trait:incapacitation'],skipDialog:false,messageMode:'public',rollMode:'publicroll'});
 }

export function installFearActions(){
 let queue=Promise.resolve();const enqueue=task=>{const job=queue.catch(()=>{}).then(task);queue=job.catch(error=>ui.notifications.error(error.message));return job;};
 const activeGM=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;

 const service=new FearService({rollSave:async record=>{
  const target=await fromUuid(record.targets[0].uuid),owner=rollOwner(target?.actor);
  if(!owner)return rollFearSave(record);
  const {id,revision,action,source,saveDC}=record;
  return sendPrompt(owner,target.actor,'save',{id,revision,action,source,saveDC,targets:[{uuid:target.uuid}]});
 }});
 const request=installGMRequests({requestFlag:'fearRequest',replyType:'fear-result',label:'Feat action',handle:(payload,user)=>enqueue(async()=>{
  if(payload.op==='correct')return service.correct(payload,user);
  if(payload.op==='prepare')return service.prepare(payload,user);
  if(payload.op==='save'&&user.isGM){const store=game.messages.get(payload.id),record=store?.getFlag(ID,'transaction');if(record?.rows[0]?.pending){const retry={...record,id:store.id,revision:foundry.utils.randomID(),savePrompt:null};await store.setFlag(ID,'transaction',retry);return service.promptSave(retry);}return;}
  throw Error('Invalid feat request');
 })});
 const useAction=async payload=>rollPlayerAction(payload,await request({...payload,op:'prepare'}));
 const useForActor=async(action,actor)=>{try{const source=sourceForActor(actor);if(!source)throw Error('Control this actor’s scene token');return await useAction({action,source:source.uuid,targets:[...game.user.targets].map(token=>token.document.uuid)});}catch(error){ui.notifications.warn(error.message);}};
 Hooks.on('createChatMessage',message=>{if(activeGM()&&correlation(message))return enqueue(()=>service.resolve(message));});
 Hooks.on('updateChatMessage',(message,change)=>{if(activeGM()&&change&&Object.hasOwn(change,'rolls')&&correlation(message))return enqueue(()=>service.resolve(message));});
 Hooks.on('renderChatMessageHTML',(message,html)=>{
  const root=html?.nodeType===1?html:html?.[0];if(message.getFlag(ID,'transaction')){if(root)root.hidden=true;return;}const rows=message.getFlag(ID,'results');if(!root||!game.user.isGM)return;
  const ref=correlation(message);if(!ref||!message.rolls?.length)return;
  const record=game.messages.get(ref.id)?.getFlag(ID,'transaction');
  if(!record||!FEAR_ACTIONS[record.action])return;
  const current=ref.save?record.saveMessage:record.checkMessage;
  if(current&&current!==message.id||ref.save&&record.revision!==ref.revision)return;
  const targets=ref.save?record.targets.slice(0,1):record.targets;
  degreeCorrection(message,root,{kind:'fear',label:'Force apply '+(ref.save?'Fortitude outcome':FEAR_ACTIONS[record.action].name),
    rows:targets.map((t,i)=>({name:t.name,degree:rows?.[i]?.degree??(i===0?message.rolls[0].degreeOfSuccess:null)})),
    apply:values=>request({op:'correct',message:message.id,values})});
  if(rows?.some(r=>r.pending)){
   const button=document.createElement('button');button.type='button';button.textContent='Roll Fortitude save';button.addEventListener('click',()=>request({op:'save',id:ref.id}).catch(e=>ui.notifications.error(e.message)));root.querySelector('.kpa-result')?.append(button);
  }
 });
  Hooks.on('renderSkillsSidebarPF2eHUD',(app,html)=>{
    const root=html?.nodeType===1?html:html?.[0];if(!root||!game.modules.get('pf2e-hud')?.active)return;
    for(const [action,config] of Object.entries(FEAR_ACTIONS)){
      const feat=actionFeat(app.actor,action);if(!feat||root.querySelector(`[data-kwm-fear-action="${action}"]`))continue;
      if([...root.querySelectorAll('[data-item-uuid], [data-uuid], [data-slug]')].some(node=>node.dataset.slug===action||String(node.dataset.itemUuid??node.dataset.uuid??'').endsWith('.'+config.feat)))continue;
      const header=root.querySelector(`header [data-slug="${config.skill}"]`)?.closest('header');if(!header)continue;
      const row=document.createElement('div');row.className='item action';row.dataset.kwmFearAction=action;row.dataset.filterValue=config.skill+' '+config.name.toLowerCase();row.draggable=true;row.addEventListener('dragstart',event=>{event.stopPropagation();event.dataTransfer.setData('text/plain',JSON.stringify(actionDragData(action,app.actor)));event.dataTransfer.effectAllowed='copy';});
      row.innerHTML=`<div class="image"><img src="${escape(config.img)}" alt=""></div><div class="name"><a role="button" tabindex="0">${config.name} <span class="action-glyph">${config.cost===2?'2':'1'}</span></a></div>`;
      row.querySelector('img').addEventListener('click',event=>{event.stopPropagation();feat.sheet.render(true);});let busy=false;
      const use=async event=>{
        event.preventDefault();event.stopPropagation();if(busy)return;
        busy=true;try{await useForActor(action,app.actor);}finally{busy=false;}
      };
      row.querySelector('a').addEventListener('click',use);row.querySelector('a').addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key))use(event);});
      let last=header;while(last.nextElementSibling&&last.nextElementSibling.tagName!=='HEADER')last=last.nextElementSibling;last.after(row);
    }
  });
  const module=game.modules.get(ID);module.api={...module.api,fearActions:{use:useAction,useForActor}};
}
