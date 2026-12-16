import {MODULE_ID as ID} from './settings.mjs';

// Only send a prompt to one connected owner. Prefer the initiating caster,
// then a user assigned to the character, then a stable owner choice.
export function rollOwner(actor,preferred){
 const owners=game.users.filter(u=>u.active&&!u.isGM&&actor?.testUserPermission?.(u,'OWNER'));
 return owners.find(u=>u.id===preferred)??owners.find(u=>u.character?.uuid===actor.uuid)??owners.sort((a,b)=>a.id.localeCompare(b.id))[0];
}
export async function sendPrompt(user,actor,kind,plan){
 return ChatMessage.create({content:kind==='healing'?'Fight Through Oblivion — healing':kind==='save'?'Scare to Death — Fortitude':'Truesight — blind counteract',
  whisper:[user.id],flags:{[ID]:{ownerPrompt:{user:user.id,actor:actor.uuid,kind,plan}}}});
}
export function installOwnerPrompts(handlers){
 const pending=new Set();
 Hooks.on('createChatMessage',async(message,_options,creator)=>{
  const packet=message.getFlag(ID,'ownerPrompt');
  if(!packet||packet.user!==game.user.id||!message.author?.isGM||message.author.id!==creator||
     !message.whisper?.includes(game.user.id)||!Object.hasOwn(handlers,packet.kind)||pending.has(message.id))return;
  pending.add(message.id);
  try{
   const actor=await fromUuid(packet.actor);
   if(!actor?.isOwner)throw Error('You no longer own this actor.');
   await handlers[packet.kind](packet.plan,actor);
  }catch(e){ui.notifications.warn(e.message);}
  finally{if(pending.size>500)pending.delete(pending.values().next().value);}
 });
}
