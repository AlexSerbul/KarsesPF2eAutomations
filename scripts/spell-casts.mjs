import {chainMethod} from './wrappers.mjs';
import {MODULE_ID as ID} from './settings.mjs';
const registries=new WeakMap();
// PF2e 7 spell cards have no actualCast marker. Preserve the pre-split workflow.
export function legacySpellCard(message,spell){
 return Number.parseInt(game.system?.version??'8',10)<8 && spell?.type==='spell' && !message.rolls?.length
  && (!message.flags?.pf2e?.context?.type||message.flags.pf2e.context.type==='spell-cast');
}
/** Observe real native casts across PF2e APIs, never ordinary send-to-chat. */
export function trackSpellCasts(listener){let registry=registries.get(Hooks);if(registry){registry.listeners.push(listener);return;}registry={listeners:[listener],active:new Map(),wrapped:new WeakSet()};registries.set(Hooks,registry);
 const relevant=spell=>registry.listeners.some(l=>l.matches(spell));
 const metadata=(spell,entry,options)=>({actor:spell.actor.uuid,spell:spell.uuid,itemId:spell.id,slug:spell.slug??spell.system?.slug,name:spell.name,rank:Number(options.rank??options.data?.castRank)||spell.rank,tradition:entry?.tradition??spell.spellcasting?.tradition??null,targets:[...game.user.targets??[]].map(t=>(t.document??t).uuid)});
 Hooks.on('preCreateChatMessage',message=>{const actor=message.actor??message.speakerActor??game.actors?.get?.(message.speaker?.actor);let context=registry.active.get(actor?.uuid);
 const origin=message.flags?.pf2e?.origin;context??=[...registry.active.values()].find(c=>c.spell===origin?.uuid);const spell=message.item??(origin?.uuid?globalThis.fromUuidSync?.(origin.uuid):null);
 if(!context&&spell?.actor?.isOwner&&relevant(spell)&&(origin?.rollOptions?.includes('origin:action:slug:cast-a-spell')||legacySpellCard(message,spell)))context=metadata(spell,spell.spellcasting,{rank:origin.castRank});if(context&&!message.rolls?.length&&(message.flags?.pf2e?.origin?.uuid??message.item?.uuid)===context.spell)message.updateSource({['flags.'+ID+'.nativeSpellCast']:context});});
 Hooks.on('ready',()=>{const classes=CONFIG.PF2E?.Item?.documentClasses??CONFIG.Item?.documentClasses,Entry=classes?.spellcastingEntry,Spell=classes?.spell;
  if(Entry?.prototype&&!registry.wrapped.has(Entry.prototype)){registry.wrapped.add(Entry.prototype);chainMethod(Entry.prototype,'cast',`${CONFIG.PF2E?.Item?.documentClasses?'CONFIG.PF2E.Item.documentClasses':'CONFIG.Item.documentClasses'}.spellcastingEntry.prototype.cast`,original=>async function(spell,options={}){if(!spell.actor?.isOwner||!relevant(spell))return original.call(this,spell,options);const previous=registry.active.get(spell.actor.uuid);registry.active.set(spell.actor.uuid,metadata(spell,this,options));try{return await original.call(this,spell,options);}finally{if(previous)registry.active.set(spell.actor.uuid,previous);else registry.active.delete(spell.actor.uuid);}});}
  if(Spell?.prototype&&!registry.wrapped.has(Spell.prototype)){registry.wrapped.add(Spell.prototype);chainMethod(Spell.prototype,'toMessage',`${CONFIG.PF2E?.Item?.documentClasses?'CONFIG.PF2E.Item.documentClasses':'CONFIG.Item.documentClasses'}.spell.prototype.toMessage`,original=>async function(event,options={}){let context=registry.active.get(this.actor?.uuid),temporary=false;if(!context&&options.actualCast&&this.actor?.isOwner&&relevant(this)){context=metadata(this,null,options);registry.active.set(this.actor.uuid,context);temporary=true;}try{const message=await original.call(this,event,options);if(message?.id&&options.create!==false&&context&&(context.spell===this.uuid||context.itemId===this.id)){const info={...context,rank:Number(message.flags?.pf2e?.origin?.castRank??options.data?.castRank)||context.rank};if(!message.getFlag?.(ID,'nativeSpellCast'))await message.setFlag?.(ID,'nativeSpellCast',info);for(const l of registry.listeners)if(l.matches(this))await l.cast?.(message,info,this);}return message;}finally{if(temporary)registry.active.delete(this.actor.uuid);}});}
 });
}
