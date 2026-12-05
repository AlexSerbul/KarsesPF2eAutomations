import {chainMethod} from './wrappers.mjs';
import {installAthleticsReview} from './athletics-review.mjs';
import {installGuidingShot} from './guiding-shot.mjs';
import {installRetreat} from './terrified-retreat.mjs';
import {installShortcutPresentation} from './action-shortcuts.mjs';
import {MODULE_ID as ID,registerSettings,migrateSettings} from './settings.mjs';
import {installContentMigration} from './content.mjs';
import {installDragonPatron} from './dragon-patron.mjs';
import {installFearActions} from './fear-hud.mjs';
import {installInvisibility,endHostileInvisibility} from './invisibility.mjs';
import {installMirrorImage,wrapMirrorRoll} from './mirror-image.mjs';
Hooks.once('init',registerSettings);
let installed=false;
Hooks.once('setup',()=>{
 const legacy=game.modules.get('multi-point-token-vision');if(legacy?.active&&foundry.utils.isNewerVersion('1.8.0',legacy.version)){ui.notifications.error('Update the original module to Stealth & Cover 1.8.0 before enabling Automations.');return;}installed=true;
 installShortcutPresentation();installRetreat();installContentMigration();installDragonPatron();installFearActions();installGuidingShot();installAthleticsReview();installInvisibility();installMirrorImage();
 game.modules.get(ID).api={...game.modules.get(ID).api,endHostileInvisibility};
});
Hooks.once('ready',()=>{if(!installed)return;migrateSettings().catch(e=>ui.notifications.error(e.message));chainMethod(game.pf2e.Check,'roll','game.pf2e.Check.roll',wrapMirrorRoll);});
