import {MODULE_ID as ID} from './settings.mjs';
/** Authenticated native requests and private replies share Foundry's document transport. */
export function installGMRequests({handle,requestFlag,replyType,label,replyViaDocument=true,acknowledgeReply=false}) {
  const pending = new Map(), processed = new Set(), channel = `module.${ID}`;
  const replyFlag=requestFlag+'Reply';
  const ackFlag=requestFlag+'Ack',acknowledged=new Set(),receipts=new Set(),replyTimers=new Map();
  const receive=packet=>{if(packet?.user!==game.user.id)return;const job=pending.get(packet.id);if(!job)return;clearTimeout(job.timer);pending.delete(packet.id);packet.error?job.reject(Error(packet.error)):job.resolve(packet.value);};
  let queue = Promise.resolve();
  const activeGM = () => game.user.isGM && game.users.activeGM?.id === game.user.id;
  const request = async (payload,{timeout=120000}={}) => {
    if (activeGM()) return handle(payload, game.user);
    if (!game.users.activeGM) throw Error('An active GM is required for '+label.toLowerCase());
    const id = foundry.utils.randomID();
    const promise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {pending.delete(id); reject(Error(label+' request timed out'));}, timeout);
      pending.set(id, {resolve, reject, timer});
    });
    try {Promise.resolve(ChatMessage.create({content: label+' request', blind: true,
      whisper: game.users.filter(user => user.isGM).map(user => user.id), flags: {[ID]: {[requestFlag]: {id, payload,expires:Date.now()+timeout}}}})).catch(error=>{const job=pending.get(id);if(job){clearTimeout(job.timer);pending.delete(id);job.reject(error);}});}
    catch (error) {const job = pending.get(id); clearTimeout(job?.timer); pending.delete(id); job?.reject(error);}
    return promise;
  };
  Hooks.on('createChatMessage', (message, _options, creatorId) => {
    const ack=acknowledgeReply&&message.getFlag(ID,ackFlag);
    if(ack){
      if(!activeGM())return;
      const reply=game.messages.get(ack.reply),data=reply?.getFlag(ID,replyFlag);
      if(message.author?.id!==creatorId||!message.blind||!message.whisper?.length||!message.whisper.every(id=>game.users.get(id)?.isGM)||data?.user!==creatorId||data?.id!==ack.id||!reply.author?.isGM)return;
      receipts.add(reply.id);if(receipts.size>1000)receipts.delete(receipts.values().next().value);clearTimeout(replyTimers.get(reply.id));replyTimers.delete(reply.id);
      Promise.allSettled([reply.delete(),message.delete()]).catch(()=>{});return;
    }
    const response=message.getFlag(ID,replyFlag);
    if(replyViaDocument&&response){
      if(message.author?.id===creatorId&&game.users.get(creatorId)?.isGM&&message.whisper?.includes(game.user.id)){
        receive(response);
        if(acknowledgeReply&&response.user===game.user.id&&!acknowledged.has(message.id)){acknowledged.add(message.id);if(acknowledged.size>1000)acknowledged.delete(acknowledged.values().next().value);ChatMessage.create({content:label+' receipt',blind:true,whisper:game.users.filter(u=>u.isGM).map(u=>u.id),flags:{[ID]:{[ackFlag]:{id:response.id,reply:message.id}}}}).catch(e=>{acknowledged.delete(message.id);console.warn(ID+' | Reply receipt',e);});}
      }return;
    }
    const packet = message.getFlag(ID, requestFlag);
    if (!activeGM() || typeof packet?.id !== 'string' || packet.id.length > 100 || processed.has(message.id)) return;
    processed.add(message.id); if (processed.size > 1000) processed.delete(processed.values().next().value);
    const user = game.users.get(creatorId);
    queue = queue.catch(() => {}).then(async () => {
      let reply;
      try {
        if (!activeGM()) throw Error('GM authority changed; retry the action');
        if(Number.isFinite(packet.expires)&&packet.expires<Date.now())throw Error(label+' request expired; retry the action');
        if (!user?.active || message.author?.id !== creatorId || !message.blind || !message.whisper?.length || !message.whisper.every(id => game.users.get(id)?.isGM)) throw Error('Invalid action request author or recipients');
        reply = {value: await handle(packet.payload, user)};
      } catch (error) {reply = {error: error.message};}
      if(replyViaDocument){const response=await ChatMessage.create({content:label+' result',whisper:[creatorId],flags:{[ID]:{[replyFlag]:{id:packet.id,user:creatorId,...reply}}}});
        if(acknowledgeReply){if(!receipts.has(response.id)){const timer=setTimeout(()=>{replyTimers.delete(response.id);response.delete().catch(()=>{});},60000);replyTimers.set(response.id,timer);timer.unref?.();}}
        else await response.delete();}
      else game.socket.emit(channel, {type: replyType, id: packet.id, user: creatorId, ...reply});
      await message.delete();
    });
  });
  if(!replyViaDocument)Hooks.once('ready', () => game.socket.on(channel, packet => {
    if (packet?.type !== replyType || packet.user !== game.user.id) return;
    if(!replyViaDocument)receive(packet);
  }));
  Hooks.on('renderChatMessageHTML', (message, html) => {if (message.getFlag(ID, requestFlag)||message.getFlag(ID,replyFlag)||message.getFlag(ID,ackFlag)) {const root=html?.[0]??html;if(root)root.hidden = true;}});
  return request;
}
