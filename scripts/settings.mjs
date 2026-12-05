export const MODULE_ID='karses-pf2e-automations';
export const LEGACY_ID='multi-point-token-vision';
export function registerSettings(){for(const [key,name] of [['mirrorImageEnabled','Automate Mirror Image attacks'],['invisibilityEnabled','Automate Invisibility and Disappearance'],['dragonPatronEnabled','Apply Dragon Patron Form when cast']])game.settings.register(MODULE_ID,key,{name,scope:'world',restricted:true,config:game.user.isGM,type:Boolean,default:true});}

export async function migrateSettings(){if(!game.user.isGM||game.users.activeGM?.id!==game.user.id)return;const world=game.settings.storage?.get('world');if(world?.has(LEGACY_ID+'.mirrorImageEnabled')&&!world.has(MODULE_ID+'.mirrorImageEnabled'))await game.settings.set(MODULE_ID,'mirrorImageEnabled',world.get(LEGACY_ID+'.mirrorImageEnabled').value);}
