# KarsesPF2eAutomations 1.1.8

Spell and feat automation for Pathfinder Second Edition in Foundry VTT 13 and newer. No artificial Foundry or PF2e upper-version cap. Current native API target: Foundry 14.371 / PF2e 8.7.x; future native API compatibility is not guaranteed.

Install this manifest in Foundry's Add-on Modules screen:

https://raw.githubusercontent.com/AlexSerbul/KarsesPF2eAutomations/main/module.json

Activate **KarsesPF2eAutomations** in the world. Update the original module to **KarsesPF2eStealth&Cover 1.8.0** before enabling both, then reload every client. The old module retains its original ID and existing settings. It owns vision, detection, cover, doors, Seek/Search, Hide/Sneak and Avoid Notice. This module owns Dragon Patron Form, the fear feats, Mirror Image and Invisibility/Disappearance spell application. Native detection of invisible creatures remains in Stealth & Cover. Existing spell effects and native Mirror Image counters remain valid.

## Fear feats

PCs must own the feat and required proficiency. **Disturbing Knowledge** appears under **Occultism**, **Scare to Death** under **Intimidation**, in PF2e HUD's Skills sidebar. Control the acting token, target enemies and click the action. A player receives their own native roll dialog. Both action rows can be dragged into HUD quick access as native macro shortcuts, retaining the current HUD actor and the same feat/ownership checks. The macros are also available in **Compendium Packs → Karses PF2e Automations — Action Shortcuts**. Disturbing Knowledge uses a purple eye/book icon; Scare to Death uses a red skull icon. The active GM validates the action and applies its result automatically; the player does not need ownership of the target. Public summaries omit target DCs and margins.

Disturbing Knowledge uses one check against one enemy, or any selected enemies within 30 feet at legendary proficiency. Scare to Death requires a living target within 30 feet and mutual perception. Shared prepared languages are checked automatically, with no language prompt; inability to hear or understand applies the native –4 circumstance penalty. Native action options, degree adjustments and incapacitation context are included. Frightened uses minimum values, not additive stacking. Confused and Fleeing use one-round native effects; native duration/expiry settings control removal.

A Scare to Death critical success opens the target's **Fortitude dialog on the active target owner or the GM if unavailable**. Its DC is the original Intimidation DC. Only critical failure kills, respecting death immunity; every other save result gives frightened 2 and fleeing for one round. Cancelling the initial dialog applies nothing. Cancelling the save leaves a GM-only resume button in the original result card.

Native Hero Point and keep-best/keep-worst rerolls retain an action identifier in PF2e's roll options. The kept result replaces this automation's previous condition changes and timed effects. Immunity is not duplicated; an obsolete save cannot resolve a newer action result. A changed condition belonging to another effect is preserved rather than overwritten. Reverting a lethal result removes the specific native ActiveEffect created by this automation, preserving other death sources. An active GM is required.

**Terrified Retreat** extends the existing native Demoralize action. Owning the feat and critically succeeding against a strictly lower-level creature adds **Fleeing for one round**. Equal/higher-level creatures and normal successes do not qualify. Kept rerolls replace only this add-on's Fleeing effect. Base Demoralize frightened/immunity handling stays with the existing native/automation provider; this add-on does not add another Demoralize button or duplicate those effects.

## Dragon Patron Form

Open **Compendium Packs → Karses PF2e Automations — Homebrew**. The spell, its single scaling effect, linked breath action and reusable Invisibility/Disappearance helper effects are bundled in this native compendium. There is no settings import button. Drag **Dragon Patron Form** from the pack into the PC's spellcasting entry. **Cast** it normally; sending its description to chat alone does not transform the caster.

The casting owner receives a damage-grouped picker with collapsible sections; the chosen value is passed into native PF2e ChoiceSet/BattleForm rules. The effect is loaded directly from the compendium and uses the actual cast rank, with 100/120/140-foot flight at ranks 6/8/10 and all 40 native dragon/breath choices. Its native Dragon Form roll option preserves existing token-image feats. [Statistics and homebrew balance notes](content/DRAGON-PATRON-FORM.md).

Existing world and actor spell copies continue working: the GM's migration redirects known old helper links and grants to the stable compendium UUIDs, preserving item IDs, names, unrelated edits and existing actor effects. Existing world copies remain your copies; the module creates no new world library items or folders. New homebrew content belongs in the compendium.

## Integration and validation

This module can run independently. With Stealth & Cover active, a small versioned API reuses its exact sensory and flat-check calculations; those systems are not copied here. Mirror Image and flat checks retain their ordering when both modules are active, while Stealth & Cover retains standalone flat checks.

Automated Node tests pass, including a real official-CLI compile/extract round trip of all 18 homebrew compendium documents. Fixtures cover migration, rank scaling, native prompt arguments, authority, feat/range validation, result replacement, Hero Point references, obsolete saves, native condition ownership, spell cast filtering, Terrified Retreat and existing Mirror Image transitions. These do not certify live Foundry multiplayer, HUD or GPU rendering. Test live before a session. Content licensing notices are included under content/.

The HUD ability rows are the public actions and can be dragged directly to quick access. Their backing Macro pack is internal and hidden from the directory; existing shortcut references remain valid. Existing manually imported world macros are preserved.

Spiritual Secret remains native PF2e. Its native spellshape toggle supplies spirit damage and spirit/sanctified traits. This module currently adds no extra effect or action for it. The player must enforce next-action, witch-spell and once-per-hour restrictions; the native feat rules do not explicitly remove previous damage traits.

Dragon Patron Form supports both native casting APIs (with and without actualCast). Cast through the spellcasting entry; merely sending the description is unchanged. All native dragon choices are available. The current casting entry’s tradition highlights matching forms in green; groups remain organized by damage type. Cone and line breaths use native descriptions.

Guiding Shot appears for actors owning the feat and can be dragged to HUD quick access. Activate it to ready your next ranged Strike, then target a creature and make that Strike normally with your preferred weapon and MAP. There is no activation picker; cancelling the native Strike prompt retains readiness, and melee Strikes do not consume it. Its target marker grants the next other creature the opening. Targeting Strike and Fortunate Blow require actual applied damage, so apply the original damage before the follow-up attack. Hero Point options survive native kept rerolls. Rerolling the original shot after another creature already used its benefit requires GM review; later attacks are never retroactively rewritten. Unrelated Set-Up Strike activations are unchanged.

Invisibility and Disappearance require exactly one targeted creature. The active GM applies the effect using the caster’s target snapshot. The spells’ prepared descriptions include their module effect links; native spell compendiums remain unchanged. Hostile actions without an attack roll still require GM adjudication for low-rank Invisibility.

On a critical failure with Grapple or Trip, the active GM receives a decision popup. It applies the chosen native consequence. Existing Prone from another provider is preserved; when choosing to drop a weapon, the GM can explicitly remove Prone applied by that other automation for the same action. Original non-module Grapple sources remain under their native provider/GM control. Rerolls reconcile this module’s own changes.

Mirror Image is fully automatic for normal attacks while an active GM has this module loaded. The GM’s browser performs authoritative counter changes; it does not ask the GM to approve. Requests and replies travel through hidden private native documents, so custom module socket delivery is not required. All connected clients, including the GM, must reload after an update.

GM feat requests now use private native Foundry replies by default, avoiding the custom-socket dependency while retaining automatic resolution and permission checks. Mirror Image, fear actions and Guiding Shot share this transport. Guiding Shot avoids copying a supplied native message array before searching the final 30 entries.

Exploration review: Search/Avoid Notice caches, native sheet activation and effect removal (including Scout) belong to Stealth & Cover 1.9.0. Automations does not install another exploration roll or movement pipeline. The optional bridge remains version 1, preserving existing detection/flat-check cooperation and standalone operation. Joint automated validation covers both repositories; live Foundry scenes and the installed third-party module combinations still require acceptance testing.

Hotfix 1.1.3 registers native method adaptations with libWrapper, preserving other modules' chains instead of reassigning managed functions. Mirror Image and Guiding Shot share one Check.roll registration; spell casting and actor preparation retain their original arguments and returns. Contextual cloned spell damage re-enters the complete managed chain. Update Stealth & Cover to 1.9.1 as well and reload all clients. The supplied warning paths were addressed; live acceptance with the complete installed stack is still required.

Hotfix 1.1.4: Repair Mirror Image message-wrapper registration at startup. Numeric wrapper paths now use libWrapper-compatible quoted keys. Update both companion modules and reload all clients.

Hotfix 1.1.5: native cast snapshots survive late actor/message resolution; Invisibility drops inherit the chat card’s cast level. No selected creature defaults Invisibility/Disappearance to the caster. Dragon Patron Form uses a compact scrollable picker while keeping all damage groups and casting-tradition highlights.

Hotfix 1.1.6 restores the original spell-card automation for PF2e 7 (including HUD paths without the newer cast marker). Dragon Patron Form chat cards link to the full dragon list in the References compendium instead of embedding that long table. Its main spell rules, heightened statistics and form picker remain available.

Version 1.1.7: Mirror Image now applies its native three-image effect on casting, once per cast. Recasting refreshes the existing effect rather than creating duplicates. Automated regression checks cover these paths; live Foundry rendering and latency still require in-world verification.

## Falcon Swoop

With Falcon Swoop on the actor and a current fly Speed, control the acting token and click Falcon Swoop in the PF2e HUD Skills sidebar. Drag that action into HUD quick access if desired. Using the feat directly also readies it immediately; no extra chat button is required. This applies the compendium Effect: Falcon Swoop once. Fly twice manually and make your normal weapon/unarmed Strike during that movement. At Strike time, the native token distance must be within reach or the first ranged increment. If the acting token’s base elevation is above the top of the target’s body, native ephemeral Off-Guard applies to that Strike only. Equal/lower body height grants no Off-Guard. Native size defaults and configured Stealth & Cover heights determine the target’s top. The native Strike prompt, MAP and other modifiers remain in control. The effect is consumed on a completed Strike, not on cancellation/formula preview; it expires at the end of the current combat turn. Outside combat it has a six-second fallback. Fly movement, action expenditure and the once-per-turn flourish restriction remain table-controlled.

Rules reference: native PF2e Falcon Swoop feat DUpcEx0yMHGSU6o5 (Howl of the Wild); [rules text](https://pf2e.fyi/feat/falcon-swoop). The effect uses the native Off-Guard condition and does not mutate the target’s actor or detection state. Native rerolls retain the original attack context/DC rather than rearming the effect.

## Double Prey with PF2e Automations

The supplied installed PF2e Automations build already supports this, as do audited versions 1.4.12 and 1.4.13: put Double Prey on the actor, select both creatures as targets, then activate the existing Hunt Prey action once. Its handler checks feat:double-prey and applies its prey effect to both targets. We deliberately do not add a second Hunt Prey handler or duplicate effects. Keep that provider’s Hunt Prey rule enabled. This is a code audit of the supplied provider, not live-world verification.

Guardian and mythic feat support: see [LEGEND.md](LEGEND.md) for activation, daily integration, counteract prompts and native resolution boundaries. Update Stealth & Cover to 1.10.3 for verified Truesight contacts.

Advanced Token Image Settings are available in Token Configuration’s Appearance tab. Configure ordered condition, spell-effect or low-HP artwork rules with native transitions and artwork-only scale/offsets. See [TOKEN-ART.md](TOKEN-ART.md) for permissions, inheritance and behavior.

Bodyguard daily choices now come only from the native active party roster (excluding yourself), and remember the last successful charge. Failed or disconnected preparation reports an error instead of leaving Accept frozen.

Bodyguard and Guiding Shot prefer installed PF2e effects, with stable native-rule compatibility copies in this module’s compendium for versions lacking those effects. Using the Guiding Shot feat directly readies the same next ranged Strike as its HUD shortcut. Immovable Object posts a public free-Step reminder without a popup.

Bodyguard and Eternal Legend retain artwork in the actor effect list but hide their token overlay icons. Existing generated effects are repaired on reload, including Bodyguard’s Granted by link to the guardian actor’s sheet. Fight Through Oblivion blocks damage/healing at native damage application rather than using the unsupported all-damage Immunity rule. Its scoped PF2e Workbench HP-hook adapter skips the ordinary knockout workflow only for the feat’s protected drop to zero; other actors, prior Dying and normal healing remain under Workbench.

Advanced Token Image Settings now lives in a collapsed section inside the Appearance tab. Edit inline and save with Update Token; no extra tab or editor popup is added.

Artwork rules now use compact collapsible panels. Rename a rule by clicking its name (Enter to commit, Escape to cancel); Up/Down/Delete remain visible while collapsed. Save names and edits with Update Token.

Falcon Swoop readies its effect directly on the activating owner before posting the feat card. It does not request GM authority and works without an active GM.

GM fallback controls on Guiding Shot and eligible Fight Through Oblivion Strike cards can resolve missed automation. Confirm the intended hit/critical hit and whether the Strike actually damaged a foe; damage-only upgrades/healing are never inferred from a hit. Controls reuse existing effect services, reject stale/consumed actions and preserve native reroll reconciliation. They do not change the attack roll or apply damage.

The December 12 optimization sweep reviewed native wrappers, cast listeners, authority transport, strike transactions, token artwork updates and companion boundaries. Adapter chains reuse native continuations, unrelated messages skip transaction queues, failed template lookups can retry, and private replies wait for authenticated receipt before cleanup. Native version/provider hooks remain where needed for compatibility; no duplicate spell/fear pipeline was added to Stealth & Cover. These are fixture/source findings, not live frame-time measurements.

Scare to Death uses the requested Fortitude-only incapacitation ruling. The initial Intimidation check excludes that trait; the follow-up native Fortitude save retains it and the source actor. Owned feat documents remain unchanged.

Regeneration suppression reads native PF2e FastHealing rules with type regeneration and structured deactivatedBy entries. After qualifying damage is applied, an active GM creates one compendium-backed Regeneration Suppressed effect with no token icon. It suppresses only the matching native regeneration turn cards, never edits the original ability, and leaves ordinary fast healing alone. Each hit lasts through the end of the recipient's next turn (or 6 seconds of world time outside combat); another hit refreshes the duration. Native Undo Damage removes only that hit's contribution. Markers survive reloads and clean up automatically.

Damage must be applied as a typed PF2e damage roll. Immunity and resistance predicates filter matching components, while the native post-hardness damage amount confirms that damage actually reached HP, temporary HP or stamina, including a creature already at 0 HP. Merely rolling persistent damage does not count until its damage tick is applied. Untyped HP edits, description-only custom abilities, custom suppression periods, and exotic damage redirections remain manual; the automation does not guess their meaning. Timing uses encounter turns and Foundry world time, not real-time polling.

### Performance in 1.5.1

Reduce movement and chat hook work for counter-grabs, Immovable Object, Truesight and Fight Through Oblivion. Stop Guiding Shot damage lookup at the newest matching attack and prepare linked actors once at startup.

## Chat recovery and player prompts (1.6.0)

GM-only outcome controls cover Guiding Shot, Scare to Death and its save, Disturbing Knowledge, Terrified Retreat, Grapple and Trip critical failures, Truesight and Fight Through Oblivion. The GM can recover a forgotten Guiding Shot on newly rolled targeted ranged Strikes before the original opening expires. Confirm actual damage for feat upgrades. Corrections use the original targets and do not reroll dice.

Falcon Swoop can be readied from the player's own feat card. Fortitude goes to the target's connected owner. The GM selects Truesight's secret effect and DC and the caster rolls blind. Fight Through Oblivion prompts the attacker's connected owner for healing. Unowned targets and offline casters fall back to the GM. Unstoppable Force retains native area resolution.
