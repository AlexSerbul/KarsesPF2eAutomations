import {chooseDragonForm} from './dragon-picker.mjs';
import {contentUUID} from './content.mjs';
import {MODULE_ID as ID} from './settings.mjs';
const actualCast=message=>patronSpell(message.item)&&!message.rolls?.length&&message.flags?.pf2e?.origin?.rollOptions?.includes('origin:action:slug:cast-a-spell');
export const patronSpell=item=>item?.type==='spell'&&((item.slug??item.system?.slug)==='dragon-patron-form'||item.flags?.[ID]?.customContentKey==='dragon-patron-form'||item.flags?.['multi-point-token-vision']?.customContentKey==='dragon-patron-form'||item.name==='Dragon Patron Form'||item.sourceId===contentUUID('dragon-patron-form'));
const wrapped=new WeakSet();
export function wrapPatronEntryCast(original,casts){return async function(spell,options={}){if(!patronSpell(spell)||!spell.actor?.isOwner)return original.call(this,spell,options);const actor=spell.actor.uuid,previous=casts.get(actor);casts.set(actor,{spell:spell.id??spell.uuid,rank:Number(options.rank)||spell.rank,tradition:this.tradition??spell.spellcasting?.tradition});try{return await original.call(this,spell,options);}finally{if(previous)casts.set(actor,previous);else casts.delete(actor);}};}
export function wrapPatronCast(original,apply,casts=new Map()){return async function(event,options={}){const active=casts.get(this.actor?.uuid),sameCast=active&&active.spell===(this.id??this.uuid);const message=await original.call(this,event,options);if(message?.id&&(options.actualCast||sameCast)&&options.create!==false&&patronSpell(this)&&this.actor?.isOwner){const rank=Number(options.data?.castRank)||active?.rank||this.rank;await apply({id:message.id,uuid:message.uuid,actor:this.actor,item:this,token:message.token,flags:{...message.flags,pf2e:{...message.flags?.pf2e,casting:{...message.flags?.pf2e?.casting,tradition:active?.tradition??message.flags?.pf2e?.casting?.tradition??this.spellcasting?.tradition},origin:{...message.flags?.pf2e?.origin,castRank:rank,rollOptions:['origin:action:slug:cast-a-spell']}}}}, {},game.user.id);}return message;};}
export function wrapPatronChoice(original,pick=chooseDragonForm){return async function(params){const item=this.item;if(this.flag!=='dragonForm'||!((item.slug??item.system?.slug)?.startsWith('spell-effect-dragon-patron-form')||String(item.flags?.[ID]?.customContentKey??item.flags?.['multi-point-token-vision']?.customContentKey??'').startsWith('dragon-patron-form-effect')||item.name?.startsWith('Spell Effect: Dragon Patron Form'))||this.selection)return original.call(this,params);const choices=params.ruleSource.choices;if(!Array.isArray(choices))return original.call(this,params);const selection=await pick(choices,item.system?.context?.origin?.spellcasting?.tradition);if(!selection){params.ruleSource.ignored=true;for(const rule of item.rules??[])rule.ignored=true;return;}this.selection=params.ruleSource.selection=selection;return original.call(this,params);};}
export function dragonEffectData(template,message,selection){
 const data=template.toObject?template.toObject():structuredClone(template);delete data._id;delete data.folder;delete data.ownership;
 const item=message.item,rank=Number(message.flags?.pf2e?.origin?.castRank??item.rank);if(!Number.isInteger(rank)||rank<6||rank>10)throw Error('Dragon Patron Form needs a valid cast rank (6–10)');
 data.system.level.value=rank;data.system.context={origin:{actor:message.actor.uuid,token:message.token?.uuid??null,item:item.uuid,spellcasting:item.spellcasting?{attribute:{type:item.attribute,mod:item.spellcasting.statistic?.attributeModifier?.value??0},tradition:message.flags?.pf2e?.casting?.tradition??item.spellcasting.tradition}:null,rollOptions:message.flags.pf2e.origin.rollOptions},target:null,roll:null};
 data.system.start={value:game.time.worldTime,initiative:game.combat?.combatant?.initiative??null};data.flags??={};data.flags[ID]={...data.flags[ID],dragonCast:message.uuid??message.id};
 // Always ask the native ChoiceSet for this cast, even if a template was previously configured.
 if(data.flags.pf2e?.rulesSelections)delete data.flags.pf2e.rulesSelections.dragonForm;
 for(const rule of data.system.rules)if(rule.key==='ChoiceSet'&&rule.flag==='dragonForm')delete rule.selection;
 if(selection){const rule=data.system.rules.find(r=>r.key==='ChoiceSet'&&r.flag==='dragonForm');rule.selection=structuredClone(selection);data.flags.pf2e??={};data.flags.pf2e.rulesSelections??={};data.flags.pf2e.rulesSelections.dragonForm=structuredClone(selection);}
 return data;
}
export function installDragonPatron(){
 const pending=new Set(),casts=new Map();
 Hooks.on('preCreateChatMessage',message=>{if(actualCast(message)&&message.actor?.isOwner)message.updateSource({['flags.'+ID+'.dragonCastSource']:{actor:message.actor.uuid,spell:message.item.uuid,rank:Number(message.flags.pf2e.origin.castRank??message.item.rank)}});});
 const apply=async(message,_options,creatorId)=>{
  if((creatorId??message.author?.id)!==game.user.id||pending.has(message.id))return;
  pending.add(message.id);try{
   const snapshot=message.getFlag?.(ID,'dragonCastSource'),actor=message.actor??(snapshot?.actor?await fromUuid(snapshot.actor):null);if(!actor?.isOwner||!game.settings.get(ID,'dragonPatronEnabled')||!actualCast(message)&&!snapshot)return;
   if(!message.actor||!message.item){const spell=await fromUuid(snapshot?.spell);if(!spell)return;message={id:message.id,uuid:message.uuid,actor,item:spell,token:message.token,flags:{...message.flags,pf2e:{...message.flags.pf2e,origin:{...message.flags.pf2e.origin,castRank:snapshot.rank}}}};}
   if((actor.itemTypes.effect??[]).some(i=>i.getFlag(ID,'dragonCast')===(message.uuid??message.id)))return;
   const template=await fromUuid(contentUUID('dragon-patron-form-effect'));if(!template)throw Error('Dragon Patron Form compendium effect is unavailable; reinstall the module package');
   const previous=(actor.itemTypes.effect??[]).filter(i=>(i.slug??i.system.slug)?.startsWith('spell-effect-dragon-patron-form')).map(i=>i.id);
   const selection=await chooseDragonForm(template.system.rules.find(r=>r.key==='ChoiceSet'&&r.flag==='dragonForm').choices,message.flags?.pf2e?.casting?.tradition??message.item.spellcasting?.tradition);if(!selection)return;
   const [effect]=await actor.createEmbeddedDocuments('Item',[dragonEffectData(template,message,selection)]);
   if(effect&&!effect.flags?.pf2e?.rulesSelections?.dragonForm){await actor.deleteEmbeddedDocuments('Item',[effect.id]);return;}
   if(effect&&previous.length)await actor.deleteEmbeddedDocuments('Item',previous);
  }catch(error){ui.notifications.error(error.message);}finally{pending.delete(message.id);}
 };
 Hooks.on('createChatMessage',apply);
 Hooks.on('ready',()=>{const classes=CONFIG.PF2E?.Item?.documentClasses??CONFIG.Item?.documentClasses,Spell=classes?.spell,Entry=classes?.spellcastingEntry;if(Entry?.prototype&&!wrapped.has(Entry.prototype)){wrapped.add(Entry.prototype);Entry.prototype.cast=wrapPatronEntryCast(Entry.prototype.cast,casts);}if(Spell?.prototype&&!wrapped.has(Spell.prototype)){wrapped.add(Spell.prototype);Spell.prototype.toMessage=wrapPatronCast(Spell.prototype.toMessage,apply,casts);}const Choice=game.pf2e.RuleElements?.builtin?.ChoiceSet;if(Choice?.prototype&&!wrapped.has(Choice.prototype)){wrapped.add(Choice.prototype);Choice.prototype.preCreate=wrapPatronChoice(Choice.prototype.preCreate);}});
}
