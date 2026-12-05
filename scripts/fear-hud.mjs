import {MODULE_ID as ID} from './settings.mjs';
import {installGMRequests} from './gm-requests.mjs';
import {FearService,actionOption,saveOption,correlation} from './fear-actions.mjs';
import {FEAR_ACTIONS,actionFeat} from './fear-policy.mjs';
import {escapeHTML as escape} from './ui.mjs';
export async function rollPlayerAction(payload,prepared){
  const source=await fromUuid(payload.source),target=await fromUuid(payload.targets[0]),config=FEAR_ACTIONS[payload.action],feat=actionFeat(source.actor,payload.action);
  const modifiers=prepared.penalty?[new game.pf2e.Modifier({slug:'scare-to-death-unintelligible',label:'Cannot hear or understand',modifier:prepared.penalty,type:'circumstance'})]:[];
  return source.actor.getStatistic(config.skill).check.roll({token:source,target:target.actor,item:feat,action:payload.action,title:config.name,dc:{slug:'will',visible:false},traits:config.traits,modifiers,extraRollOptions:[actionOption(prepared.id),'action:'+payload.action,...config.traits.map(t=>'item:trait:'+t)],skipDialog:false,messageMode:'public',rollMode:'publicroll'});
 }


export function installFearActions(){
 let queue=Promise.resolve();const enqueue=task=>{const job=queue.catch(()=>{}).then(task);queue=job.catch(error=>ui.notifications.error(error.message));return job;};
 const activeGM=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;
 async function rollSave(record){const source=await fromUuid(record.source),target=await fromUuid(record.targets[0].uuid);if(!source?.actor||!target?.actor)throw Error('The original creatures are unavailable');
  return target.actor.getStatistic('fortitude').check.roll({token:target,origin:source.actor,item:actionFeat(source.actor,record.action),title:'Scare to Death — Fortitude',dc:{value:record.saveDC,visible:false},traits:['emotion','fear','incapacitation'],extraRollOptions:[saveOption(record.id,record.revision),'action:scare-to-death','item:trait:incapacitation'],skipDialog:false,messageMode:'public',rollMode:'publicroll'});
 }
 const service=new FearService({rollSave});
 const request=installGMRequests({requestFlag:'fearRequest',replyType:'fear-result',label:'Feat action',handle:(payload,user)=>enqueue(async()=>{
  if(payload.op==='prepare')return service.prepare(payload,user);
  if(payload.op==='save'&&user.isGM){const store=game.messages.get(payload.id),record=store?.getFlag(ID,'transaction');if(record?.rows[0]?.pending)return rollSave({...record,id:store.id});return;}
  throw Error('Invalid feat request');
 })});
 const useAction=async payload=>rollPlayerAction(payload,await request({...payload,op:'prepare'}));
 Hooks.on('createChatMessage',message=>{if(activeGM()&&correlation(message))return enqueue(()=>service.resolve(message));});
 Hooks.on('updateChatMessage',message=>{if(activeGM()&&correlation(message))return enqueue(()=>service.resolve(message));});
 Hooks.on('renderChatMessageHTML',(message,html)=>{
  const root=html?.nodeType===1?html:html?.[0];if(message.getFlag(ID,'transaction')){if(root)root.hidden=true;return;}const rows=message.getFlag(ID,'results');if(!root||!rows)return;
  const ref=correlation(message);if(game.user.isGM&&ref&&rows.some(r=>r.pending)){
   const button=document.createElement('button');button.type='button';button.textContent='Roll Fortitude save';button.addEventListener('click',()=>request({op:'save',id:ref.id}).catch(e=>ui.notifications.error(e.message)));root.querySelector('.kpa-result')?.append(button);
  }
 });
  Hooks.on('renderSkillsSidebarPF2eHUD',(app,html)=>{
    const root=html?.nodeType===1?html:html?.[0];if(!root||!game.modules.get('pf2e-hud')?.active)return;
    for(const [action,config] of Object.entries(FEAR_ACTIONS)){
      const feat=actionFeat(app.actor,action);if(!feat||root.querySelector(`[data-kwm-fear-action="${action}"]`))continue;
      if([...root.querySelectorAll('[data-item-uuid], [data-uuid], [data-slug]')].some(node=>node.dataset.slug===action||String(node.dataset.itemUuid??node.dataset.uuid??'').endsWith('.'+config.feat)))continue;
      const header=root.querySelector(`header [data-slug="${config.skill}"]`)?.closest('header');if(!header)continue;
      const row=document.createElement('div');row.className='item action';row.dataset.kwmFearAction=action;row.dataset.filterValue=config.skill+' '+config.name.toLowerCase();
      row.innerHTML=`<div class="image"><img src="${escape(feat.img??'icons/sundries/books/book-red-exclamation.webp')}" alt=""></div><div class="name"><a role="button" tabindex="0">${config.name} <span class="action-glyph">${config.cost===2?'2':'1'}</span></a></div>`;
      row.querySelector('img').addEventListener('click',event=>{event.stopPropagation();feat.sheet.render(true);});let busy=false;
      const use=async event=>{
        event.preventDefault();event.stopPropagation();if(busy)return;
        const matches=Array.from(canvas.scene?.tokens??[]).filter(token=>token.actor?.uuid===app.actor.uuid),controlled=(canvas.tokens?.controlled??[]).map(token=>token.document).filter(token=>matches.includes(token)),source=controlled.length===1?controlled[0]:matches.length===1?matches[0]:null;
        if(!source)return ui.notifications.warn('Control this actor’s scene token');
        busy=true;try{let language;
        if(action==='scare-to-death'){
          const languages=Array.from(app.actor.languages??app.actor.system?.details?.languages?.value??[]);
          language=await foundry.applications.api.DialogV2.wait({window:{title:'Scare to Death — language'},content:'<select name="language">'+languages.map(value=>`<option value="${escape(value)}">${escape(value)}</option>`).join('')+'<option value="">No spoken language (–4)</option></select>',buttons:[{action:'use',label:'Continue',callback:(_e,_b,dialog)=>dialog.element.querySelector('[name="language"]').value},{action:'cancel',label:'Cancel'}]});
          if(language!==''&&!languages.includes(language))return;
        }
        await useAction({action,source:source.uuid,targets:[...game.user.targets].map(token=>token.document.uuid),language});}catch(error){ui.notifications.warn(error.message);}finally{busy=false;}
      };
      row.querySelector('a').addEventListener('click',use);row.querySelector('a').addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key))use(event);});
      let last=header;while(last.nextElementSibling&&last.nextElementSibling.tagName!=='HEADER')last=last.nextElementSibling;last.after(row);
    }
  });
  const module=game.modules.get(ID);module.api={...module.api,fearActions:{use:useAction}};
}
