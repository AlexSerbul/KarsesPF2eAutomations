import {chooseDragonForm} from './dragon-picker.mjs';
import {contentUUID} from './content.mjs';
import {MODULE_ID as ID} from './settings.mjs';
const actualCast=message=>message.item?.type==='spell'&&message.item.slug==='dragon-patron-form'&&!message.rolls?.length&&message.flags?.pf2e?.origin?.rollOptions?.includes('origin:action:slug:cast-a-spell');
export function dragonEffectData(template,message,selection){
 const data=template.toObject?template.toObject():structuredClone(template);delete data._id;delete data.folder;delete data.ownership;
 const item=message.item,rank=Number(message.flags?.pf2e?.origin?.castRank??item.rank);if(!Number.isInteger(rank)||rank<6||rank>10)throw Error('Dragon Patron Form needs a valid cast rank (6–10)');
 data.system.level.value=rank;data.system.context={origin:{actor:message.actor.uuid,token:message.token?.uuid??null,item:item.uuid,spellcasting:item.spellcasting?{attribute:{type:item.attribute,mod:item.spellcasting.statistic?.attributeModifier?.value??0},tradition:item.spellcasting.tradition}:null,rollOptions:message.flags.pf2e.origin.rollOptions},target:null,roll:null};
 data.system.start={value:game.time.worldTime,initiative:game.combat?.combatant?.initiative??null};data.flags??={};data.flags[ID]={...data.flags[ID],dragonCast:message.uuid??message.id};
 // Always ask the native ChoiceSet for this cast, even if a template was previously configured.
 if(data.flags.pf2e?.rulesSelections)delete data.flags.pf2e.rulesSelections.dragonForm;
 for(const rule of data.system.rules)if(rule.key==='ChoiceSet'&&rule.flag==='dragonForm')delete rule.selection;
 if(selection){const rule=data.system.rules.find(r=>r.key==='ChoiceSet'&&r.flag==='dragonForm');rule.selection=structuredClone(selection);data.flags.pf2e??={};data.flags.pf2e.rulesSelections??={};data.flags.pf2e.rulesSelections.dragonForm=structuredClone(selection);}
 return data;
}
export function installDragonPatron(){
 const pending=new Set();
 Hooks.on('preCreateChatMessage',message=>{if(actualCast(message)&&message.actor?.isOwner)message.updateSource({['flags.'+ID+'.dragonCastSource']:{actor:message.actor.uuid,spell:message.item.uuid,rank:Number(message.flags.pf2e.origin.castRank??message.item.rank)}});});
 Hooks.on('createChatMessage',async(message,_options,creatorId)=>{
  if((creatorId??message.author?.id)!==game.user.id||pending.has(message.id))return;
  pending.add(message.id);try{
   const snapshot=message.getFlag?.(ID,'dragonCastSource'),actor=message.actor??(snapshot?.actor?await fromUuid(snapshot.actor):null);if(!actor?.isOwner||!game.settings.get(ID,'dragonPatronEnabled')||!actualCast(message)&&!snapshot)return;
   if(!message.actor||!message.item){const spell=await fromUuid(snapshot?.spell);if(!spell)return;message={id:message.id,uuid:message.uuid,actor,item:spell,token:message.token,flags:{...message.flags,pf2e:{...message.flags.pf2e,origin:{...message.flags.pf2e.origin,castRank:snapshot.rank}}}};}
   if((actor.itemTypes.effect??[]).some(i=>i.getFlag(ID,'dragonCast')===(message.uuid??message.id)))return;
   const template=await fromUuid(contentUUID('dragon-patron-form-effect'));if(!template)throw Error('Dragon Patron Form compendium effect is unavailable; reinstall the module package');
   const previous=(actor.itemTypes.effect??[]).filter(i=>(i.slug??i.system.slug)?.startsWith('spell-effect-dragon-patron-form')).map(i=>i.id);
   const selection=await chooseDragonForm(template.system.rules.find(r=>r.key==='ChoiceSet'&&r.flag==='dragonForm').choices);if(!selection)return;
   const [effect]=await actor.createEmbeddedDocuments('Item',[dragonEffectData(template,message,selection)]);
   if(effect&&!effect.flags?.pf2e?.rulesSelections?.dragonForm){await actor.deleteEmbeddedDocuments('Item',[effect.id]);return;}
   if(effect&&previous.length)await actor.deleteEmbeddedDocuments('Item',previous);
  }catch(error){ui.notifications.error(error.message);}finally{pending.delete(message.id);}
 });
}
