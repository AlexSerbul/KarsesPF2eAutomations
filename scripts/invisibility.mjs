import {chainMethod} from './wrappers.mjs';
import {trackSpellCasts} from './spell-casts.mjs';
import {contentUUID} from './content.mjs';
import {MODULE_ID as ID} from "./settings.mjs";

const managed = item => item.getFlag?.(ID, "invisibilitySpell") ?? item.getFlag?.("multi-point-token-vision", "invisibilitySpell");
const active = item => managed(item) && !item.isExpired && !item.system?.expired;
let pending = Promise.resolve();
const enqueue = task => pending = pending.then(task).catch(error => console.error(ID + " | Invisibility", error));

export function invisibilityEffect(rank = 2) {
  const heightened = rank >= 4;
  return {_stats:{compendiumSource:contentUUID("spell-effect-invisibility")},name: "Spell Effect: Invisibility", type: "effect", img: "icons/creatures/magical/spirit-undead-ghost-blue.webp",
    system: {slug: "kwm-invisibility", level: {value: rank}, tokenIcon: {show: true},
      description: {value: "<p>Applies Invisible while active. Removing or expiring this effect ends the invisibility it applied. Ranks 2–3 end after a hostile action; rank 4 or higher persists. The GM handles hostile actions without an attack roll.</p>"},
      duration: {value: heightened ? 1 : 10, unit: "minutes", expiry: "turn-start", sustained: false},
      rules: [{key: "GrantItem", uuid: "Compendium.pf2e.conditionitems.Item.zJxUflt9np0q4yML", inMemoryOnly: true}]},
    flags: {[ID]: {invisibilitySpell: {rank, endsOnHostileAction: !heightened}}}};
}

export function disappearanceEffect(rank = 8) {
  const data = invisibilityEffect(rank);
  data._stats.compendiumSource=contentUUID("spell-effect-disappearance");data.name = "Spell Effect: Disappearance"; data.img = "systems/pf2e/icons/spells/disapperance.webp";
  data.system.slug = "kwm-disappearance";
  data.system.duration.value = 10;
  data.system.description.value = "<p>Grants native Invisible against all precise senses. Seek can still locate signs of the creature. See the Unseen remains a visual exception; Truesight counteract results require GM adjudication. Lasts 10 minutes and persists through hostile actions. Removing or expiring this effect removes its granted condition.</p>";
  data.flags[ID].disappearanceSpell = true;
  data.flags[ID].invisibilitySpell = {spell: "disappearance", rank, endsOnHostileAction: false};
  return data;
}

export async function endHostileInvisibility(actor) {
  const ids = (actor?.itemTypes?.effect ?? []).filter(item => active(item) && managed(item).endsOnHostileAction).map(item => item.id);
  if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
}

export function linkedInvisibilityDescription(item){const slug=item.slug??item.system?.slug,key=slug==='invisibility'?'spell-effect-invisibility':slug==='disappearance'?'spell-effect-disappearance':null;if(!key)return;const link=contentUUID(key);if(!item.system.description.value.includes(link))item.system.description.value+='\n<p>@UUID['+link+']{'+(slug==='invisibility'?'Spell Effect: Invisibility':'Spell Effect: Disappearance')+'}</p>';}

export function installInvisibility() {
  const authority = () => game.user.isGM && game.users.activeGM?.id === game.user.id;
  Hooks.on('preCreateItem',item=>{
    if(item.type!=='effect'||!managed(item)||item.getFlag?.(ID,'disappearanceSpell'))return;
    const context=item.system?.context?.origin;
    const spell=context?.item?globalThis.fromUuidSync?.(context.item):null;
    const rank=Number(context?.castRank??context?.spellcasting?.rank??item.system?.level?.value??spell?.rank);
    if(!Number.isInteger(rank)||rank<2||rank>10)return;
    const data=invisibilityEffect(rank);item.updateSource({'system.level.value':rank,'system.duration':data.system.duration,
      [`flags.${ID}.invisibilitySpell`]:{...managed(item),...data.flags[ID].invisibilitySpell}});
  });
  const matches=item=>item?.type==='spell'&&['invisibility','disappearance'].includes(item.slug??item.system?.slug);
  trackSpellCasts({matches});
  Hooks.on('ready',()=>{const Spell=CONFIG.PF2E?.Item?.documentClasses?.spell;if(!Spell)return;chainMethod(Spell.prototype,'prepareDerivedData','CONFIG.PF2E.Item.documentClasses.spell.prototype.prepareDerivedData',original=>function(...args){const result=original.apply(this,args);linkedInvisibilityDescription(this);return result;},'WRAPPER');for(const actor of game.actors??[])for(const item of actor.itemTypes?.spell??[])linkedInvisibilityDescription(item);for(const item of game.items??[])if(item.type==='spell')linkedInvisibilityDescription(item);});
  Hooks.on("createChatMessage", message => {if(authority()&&message.flags?.pf2e?.context?.type==="attack-roll"&&message.actor)return enqueue(()=>endHostileInvisibility(message.actor));});
  const applyCast = message => {
    if (!authority() || !game.settings.get(ID, "invisibilityEnabled") || !message.getFlag(ID, "nativeSpellCast")) return;
    return enqueue(async () => {
      if (message.getFlag(ID, "invisibilityCastProcessed")) return;
      const cast=message.getFlag(ID,'nativeSpellCast');if(!['invisibility','disappearance'].includes(cast.slug))return;
      const caster=message.actor??await fromUuid(cast.actor),author=message.author;if(!author||!caster||(author.isGM!==true&&!caster.testUserPermission?.(author,'OWNER')))return;
      const targets=cast.targets??[];
      if (targets.length > 1) {
        ui.notifications.warn("Karses PF2e Automations: target exactly one creature before casting Invisibility or Disappearance. No effect was applied.");
        return;
      }
      const target = targets.length ? await fromUuid(targets[0]) : {actor:caster};
      if (!target?.actor?.isOfType?.("creature")) return;
      const rank = Number(cast.rank);
      if (!Number.isInteger(rank) || rank < (cast.slug === "disappearance" ? 8 : 2) || rank > 10) return;
      const source = message.uuid ?? message.id;
      if ((target.actor.itemTypes?.effect ?? []).some(item => managed(item)?.source === source)) {
        await message.setFlag(ID, "invisibilityCastProcessed", true); return;
      }
      const effect = cast.slug === "disappearance" ? disappearanceEffect(rank) : invisibilityEffect(rank);
      effect.flags[ID].invisibilitySpell.source = message.uuid ?? message.id;
      await target.actor.createEmbeddedDocuments("Item", [effect]);
      await message.setFlag(ID, "invisibilityCastProcessed", true);
    });
  };
  Hooks.on("createChatMessage",applyCast);
  Hooks.on("updateChatMessage",applyCast);
}
