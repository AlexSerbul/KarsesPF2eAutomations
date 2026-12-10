import {LEGEND_ACTIONS} from './legend-actions.mjs';
import {featFor} from './legend-policy.mjs';
import {FALCON,falconFeat} from './falcon-policy.mjs';
import {MODULE_ID as ID} from './settings.mjs';
import {guidingFeat} from './guiding-policy.mjs';
import {FEAR_ACTIONS,actionFeat} from './fear-policy.mjs';
const GUIDING_ACTION={name:'Guiding Shot',img:'icons/skills/ranged/target-bullseye-arrow-yellow.webp'};
export const ACTION_MACRO_IDS={'disturbing-knowledge':'DisturbKnowMacro','scare-to-death':'ScareDeathMacro1','guiding-shot':'GuidingShotMac01','falcon-swoop':'FalconSwoopMac01','bodyguard':'BodyguardMacro01','eternal-legend-dedication':'EternalLegendMac','immovable-object':'ImmovableObjMac1','eyes-that-see-eternity':'EyesEternityMac1','unstoppable-force':'UnstoppableMac01'};
export const actionMacroUUID=action=>'Compendium.'+ID+'.action-macros.Macro.'+ACTION_MACRO_IDS[action];
// The HUD needs persistent Macro UUIDs internally. Keep them addressable for
// existing shortcuts without offering a second public catalogue of abilities.
export function hideInternalShortcutPack(html){const root=html?.nodeType===1?html:html?.[0];if(!root)return;for(const node of root.querySelectorAll('[data-pack], [data-pack-id], [data-entry-id]'))if([node.dataset.pack,node.dataset.packId,node.dataset.entryId].includes(ID+'.action-macros'))node.remove();}
export function installShortcutPresentation(){for(const hook of ['renderCompendiumDirectory','renderCompendiumDirectoryHTML'])Hooks.on(hook,(_app,html)=>hideInternalShortcutPack(html));}
export function actionMacroDocuments(){return Object.entries({...FEAR_ACTIONS,'guiding-shot':GUIDING_ACTION,'falcon-swoop':FALCON,...LEGEND_ACTIONS}).map(([action,config])=>({_id:ACTION_MACRO_IDS[action],_key:'!macros!'+ACTION_MACRO_IDS[action],name:config.name,type:'script',scope:'global',img:config.img,command:`const api = game.modules.get('${ID}')?.api?.${action==='guiding-shot'?'guidingShot':action==='falcon-swoop'?'falconSwoop':LEGEND_ACTIONS[action]?'legend':'fearActions'};\nif (!api) ui.notifications.warn('Enable KarsesPF2eAutomations first.');\nelse await api.useForActor(${['guiding-shot','falcon-swoop'].includes(action)?'':`'${action}', `}typeof actor === 'undefined' ? null : actor);`,ownership:{default:2}}));}
export function actionDragData(action,actor){const config=LEGEND_ACTIONS[action]??(action==='falcon-swoop'?FALCON:action==='guiding-shot'?GUIDING_ACTION:FEAR_ACTIONS[action]),feat=LEGEND_ACTIONS[action]?featFor(actor,action):action==='falcon-swoop'?falconFeat(actor):action==='guiding-shot'?guidingFeat(actor,action):actionFeat(actor,action);if(!config||!feat)throw Error('The character must own this feat');return {type:'Item',uuid:feat.uuid,actorUUID:actor.uuid,fromSidebar:{type:'macro',macroUUID:actionMacroUUID(action),img:config.img,name:config.name}};}
export function sourceForActor(actor){const matches=Array.from(canvas.scene?.tokens??[]).filter(token=>!actor||token.actor?.uuid===actor.uuid),controlled=(canvas.tokens?.controlled??[]).map(token=>token.document).filter(token=>matches.includes(token));return controlled.length===1?controlled[0]:actor&&matches.length===1?matches[0]:null;}
