# 1.6.0

GM-only outcome controls cover Guiding Shot, Scare to Death and its save, Disturbing Knowledge, Terrified Retreat, Grapple and Trip critical failures, Truesight and Fight Through Oblivion. The GM can recover a forgotten Guiding Shot on newly rolled targeted ranged Strikes before the original opening expires. Confirm actual damage for feat upgrades. Corrections use the original targets and do not reroll dice.

Falcon Swoop can be readied from the player's own feat card. Fortitude goes to the target's connected owner. The GM selects Truesight's secret effect and DC and the caster rolls blind. Fight Through Oblivion prompts the attacker's connected owner for healing. Unowned targets and offline casters fall back to the GM. Unstoppable Force retains native area resolution.

# 1.5.1

- Reduce movement and chat hook work for counter-grabs, Immovable Object, Truesight and Fight Through Oblivion. Stop Guiding Shot damage lookup at the newest matching attack and prepare linked actors once at startup.

# 1.5.0

- Automatically suppress native PF2e regeneration after applying a qualifying damage type or material. Read each active FastHealing regeneration rule's deactivatedBy data; ordinary fast healing remains unchanged.
- Use one compendium-backed effect without a token icon, tracking sources and applied hits independently. Suppression ends after the recipient's next turn, refreshes on another qualifying hit, and lasts 6 seconds of world time outside encounters.
- Gate suppression on native applied damage, including temporary HP, stamina and damage at 0 HP. Deferred persistent riders do not count; actual persistent ticks do. Native immunity/resistance predicates filter qualifying instances in mixed damage rolls.
- Undo Damage removes only the corresponding suppression contribution. Restore existing markers after reload or GM authority changes; do not rewrite the source ability or add new dice prompts.
- Conservative boundary: arbitrary description-only regeneration, custom deactivation durations, and exotic damage redirections require manual adjudication. Untyped manual HP edits cannot establish a disabling damage type.
- Validation: regression coverage for damage classification, mixed resisted damage, native adapter lifecycle, expiry, repeat hits, undo, concurrent applications, and compendium round-trip. No live Foundry world verification claimed.

# 1.4.1

- Apply the requested Fortitude-only incapacitation ruling to Scare to Death. Its initial Intimidation roll uses a temporary trait-filtered feat; the original actor item is unchanged.
- Regression coverage verifies both native roll stages. This deliberately adjusts the published whole-action trait.

## 1.4.0 — 2026-12-12

- Add GM-only force-apply controls to Guiding Shot and eligible Fight Through Oblivion Strike cards. Confirm hit/critical outcome and actual damage where required; reuse existing effects/healing, validate current targets/feats, reject consumed or obsolete actions, and prevent duplicate application. Native rerolls still reconcile Guiding Shot.
- Cache managed wrapper adapter chains weakly per native continuation; rebuild when another adapter joins, preserving foreign wrappers and receivers.
- Skip unrelated chat/transport work in Guiding Shot and Oblivion queues; skip empty Guiding Shot expiry passes. Recover cached compendium templates after failed lookups and index artwork editor rows by rule ID.
- Standardize receipt-based private-reply cleanup for all automatic GM requests. Delayed clients receive results before deletion; no manual approval or custom socket dependency is introduced.
- Validation: 211 automated tests, syntax checks and native-compendium/package build. Controlled wrapper tests compile once across 1,000 calls sharing a native continuation. No live-world performance or multiplayer acceptance claim.

## 1.3.7 — 2026-12-12

- Apply Falcon Swoop on the activating owner before posting its native feat card, without waiting for any delegated chat-card handling or requesting GM authority. Record the activating user on the effect.
- Preserve preview/reference exclusions and concurrent activation deduplication.
- Validation: 197 automated tests, syntax checks and native-compendium/package build; includes non-GM activation with no active GM. No live multiplayer acceptance claim.

## 1.3.6 — 2026-12-12

- Compact each token artwork rule into its own collapsible panel, keeping the name and Up/Down/Delete controls visible. Existing rules start collapsed; newly added rules open for editing. Preserve expansion during reordering and image selection.
- Rename rules by clicking their names. Enter/blur commits, Escape cancels, and names persist in the native token/prototype rule list without changing IDs, priority or triggers. Existing unnamed rules remain compatible.
- Validation: 195 automated tests, syntax checks and compiled-compendium/package build; no live Foundry UI claim.

## 1.3.5 — 2026-12-12

- Bodyguard’s Granted by link now opens the guardian actor’s sheet. Repair earlier compendium/owned-feat links on reload while preserving unrelated description links and custom artwork.
- Includes the collapsed inline Appearance editor from 1.3.4.
- Validation: 192 automated tests, syntax checks and native-compendium/package build; no live Foundry UI claim.

## 1.3.4 — 2026-12-12

- Move Advanced Token Image Settings into a collapsed section inside Appearance. Select the actual tab body rather than its navigation link, fixing the wrapped/broken token navigation.
- Reuse the rule editor inline, saving through the native Update Token form with a typed JSON flag field. Keep image browsing, effect drops, ordering and existing GM/Trusted ownership checks.
- Validation: 191 automated tests, syntax checks and native-compendium/package build; no live Foundry UI claim.

## 1.3.3 — 2026-12-12

- Guiding Shot activation now readies the next ranged Strike without selecting a weapon/target or opening an attack picker. Melee, formula previews and cancelled prompts preserve readiness; the next completed ranged Strike carries the original transaction and reroll context.
- Preserve the native source-check context when rolling damage, so actual damage application enables Fortunate Blow/Targeting Strike. The target marker names its available upgrades; fortune remains conditional on damage and is consumed by the next other attacker.
- Remove the invalid all-damage Immunity rule from Fight Through Oblivion and repair existing active markers. Enforce all damage and ordinary-healing immunity at native damage application even while the marker exists.
- Skip only PF2e Workbench’s known zero-HP hook for a legitimate protected drop, preventing its automatic Dying/Unconscious cascade without deleting unrelated condition sources. Increment Wounded exactly once at turn end with native additive condition semantics.
- Hide Bodyguard/Eternal Legend token overlay icons, retain effect-list artwork, and repair the Bodyguard Granted by link to the guardian’s owned feat. Preserve unrelated descriptions and custom artwork.
- Validation: 191 automated tests, syntax checks and native compiled-compendium round trips/package build. No live-world acceptance claim.

## 1.3.2 — 2026-12-12

- Fix Fight Through Oblivion’s death getter to always chain through libWrapper, preventing automatic unregistration and interrupted actor preparation/NaN character sheets.
- Replace Immovable Object’s free-Step popup with one public, actor-attributed chat reminder. Preserve deduplication and grounded Prone protection.
- Bundle native Bodyguard/Guiding Shot compatibility effects in the module compendium; prefer installed PF2e content and preserve existing charges if creation fails.
- Connect ordinary Falcon Swoop and Guiding Shot feat activation to their existing owner-side workflows; suppress concurrent duplicate activation and exclude reference previews. Remove Falcon Swoop’s extra chat button.
- Read modern prepared fly Speed without deprecated getters. Falcon Swoop must clear the target’s full body height, including Huge creatures and configured height overrides.
- Validation: automated regression suite, syntax checks and compiled-compendium package round trip; no live-world acceptance claim.

## 1.3.1 — 2026-12-12

- Bodyguard now offers only eligible members of PF2e's native active party (The Party), excluding the guardian and synthetic copies of that same actor. World/scene allies outside the roster no longer appear. The GM revalidates party membership before assignment.
- Remember the last successfully assigned charge for the next daily, including after effect expiry and changes outside Dailies. Keep native saved-row behavior and safely fall back to eligible choices if the previous charge leaves the party.
- Prevent our asynchronous daily failures from leaving Accept disabled indefinitely: report failed preparation, bound pending work, and preserve the previous charge if creating its replacement fails.
- Retain feat-action GM replies until the requester acknowledges receipt, with expiry/cleanup and no socket dependency. Request timeouts now settle even if native message creation stalls.
- Validation: 170 automated tests, syntax checks and package build. No live-world multiplayer acceptance claim.

## 1.3.0 — 2026-12-10

- Add Advanced Token Image Settings in placed/prototype token configuration, with condition, persistent effect and strict low-HP triggers, ordered priority, native image picking/transitions, scale and X/Y artwork offsets.
- Apply overrides like a Token Image rule without changing saved base texture, token coordinates or occupied squares. First match owns the entire appearance; restore native base/next winner on expiry. Preserve dynamic rings and movement animations.
- Restrict editing to GMs or Trusted users with existing native token permissions; regular players see results without editor access. Batch relevant actor changes and suppress identical/unrelated transitions.
- Validation: 159 automated tests, syntax checks and package build; no live-world UI claim.

## 1.2.0 — 2026-12-10

- Add Bodyguard and Eternal Legend daily choices, Immovable Object protections, Eyes That See Eternity, Unstoppable Force activation/cooldown and Fight Through Oblivion. See LEGEND.md for rules and table choices.
- Reuse native effects, roll prompts and degree adjustments; serialize shared activations on the GM. Truesight counteract prompts use native spellcasting or the approved tradition-skill fallback, and reconcile kept rerolls.
- Validation: 140 automated tests, syntax checks and compiled-compendium round trips; no live Foundry claim.

## 1.1.8 — 2026-12-06

- Add Falcon Swoop to the feat-gated PF2e HUD action list with a draggable quick-access shortcut, distinct icon and a persistent native compendium effect. Its feat chat card also offers Ready Falcon Swoop.
- Readying requires a current fly Speed and creates one effect. The next native weapon/unarmed Strike checks native token distance, melee reach or the first ranged increment, and applies native ephemeral Off-Guard only when the initiating token attacks from a higher elevation. It does not give the target a persistent condition.
- Retain the native Strike prompt, MAP, other rule effects and options. Remove the opportunity after a completed Strike; cancelled dialogs, previews and rejected range checks retain it. Alternate usages and all MAP variants share the workflow; concurrent activations/Strikes are guarded. Native current-turn expiry prevents carrying the opportunity into a later turn. Movement, action expenditure and flourish legality remain table-controlled.
- Audit Double Prey: the supplied installed PF2e Automations build and audited 1.4.12/1.4.13 sources already accept two selected targets from one Hunt Prey activation with feat:double-prey. Preserve that provider; no duplicate Hunt Prey listener or effects are added.
- Validation: 113 regression checks pass, including official Foundry compendium compilation/extraction. Live multiplayer HUD and native rule-element application still need in-world acceptance.

## 1.1.7 — 2026-12-06

Mirror Image now applies its native three-image effect on casting, once per cast. Recasting refreshes the existing effect rather than creating duplicates.

# 1.1.6 — 2026-12-06

- Restore the pre-split spell-card effect workflow on PF2e 7, whose native cards do not carry the newer actualCast marker. Invisibility, Disappearance and Dragon Patron Form again use the casting client's captured card/targets/rank; PF2e 8 retains its explicit native cast markers. Plain spell cards on PF2e 7 intentionally retain the earlier automation behavior.
- Move the full dragon list into a native compendium reference journal with a stable page link. The Dragon Patron Form card keeps the spell mechanics and heightened text; existing actor copies are shortened at display preparation without rewriting their stored custom statistics.
- Add the References compendium and verify its embedded journal page with Foundry's official compiler/extractor. Preserve the compact, scrollable, damage-grouped picker and tradition highlights.
- Compared the PF2e 7.12.2 implementation served by the reported world with the pre-split module. 103 regression checks pass; live logged-in world verification remains pending.

# 1.1.5 — 2026-12-06

- Capture real native casts from authoritative spell origin metadata even before the message actor getter resolves. Persist missing cast snapshots after native publication and process late metadata for Invisibility/Disappearance and Dragon Patron Form. Ordinary send-to-chat is still excluded.
- Respect the cast rank when dragging Invisibility's effect from a native spell card: ranks 2–3 last 10 minutes and end after hostile actions; ranks 4+ last 1 minute and persist. Invisibility/Disappearance with no selected target apply to the caster; multiple targets still require a single target.
- Make the Dragon Form picker compact with three-column choices, short matching-tradition indicators, a bounded scroll area and two-column small-screen fallback. Preserve collapsible damage groups and green tradition highlights.
- Regression fixtures cover missing actor metadata, heightened manual drops, cast deduplication and picker constraints. Live Foundry/GPU testing remains pending.

# 1.1.4 — 2026-12-05

- Fix libWrapper array paths using quoted property keys, resolving the startup errors reported in both modules.
- Repair Mirror Image message-wrapper registration at startup.
- Added regression fixtures; live Foundry/GPU testing remains pending.

# 1.1.3 — 2026-12-05

- Register attack, spell-cast, spell-message, actor preparation, spell preparation, damage and form-choice adapters through libWrapper. Multiple internal adapters on Check.roll share one registration. Keep no-library fallbacks. This addresses the supplied non-libWrapper warnings involving Dailies, Toolbelt, PF2e Automations, Eidolon Helper and Stealth & Cover without hiding warnings.
- Keep asynchronous context, native return values, cancellation and receivers intact. Redirect contextual Guiding Shot spell damage through the cloned spell's complete managed chain, since a libWrapper continuation is bound to its original receiver.
- Validation: 94 Automations and 522 Stealth & Cover tests pass, including bound-continuation clone damage and managed/fallback multi-adapter chains. Syntax and native-compendium/package checks pass. Live third-party module-stack acceptance remains pending.

# 1.1.2 — 2026-12-05

- Use authenticated private native-document replies by default for GM actions, including fear actions and Guiding Shot, matching the existing Mirror Image workflow. Do not register unused socket listeners in that mode. Requests still resolve automatically, without an approval dialog.
- Avoid an additional full chat-history copy when Guiding Shot receives the native message array; inspect only its final 30 entries for the matching damage context.
- Joint review with Stealth & Cover 1.9.0: retain one shared spell-cast tracker and the optional versioned detection/flat-check bridge. Exploration activation/check caching stays entirely in Stealth & Cover; this module installs no parallel Search/Avoid Notice handler. Preserve native roll prompts, outcome processing and reroll journals.
- Validation: all 90 Automations tests and 518 Stealth & Cover tests pass, including default native replies with custom socket broadcasts unavailable, reply authorization and bounded Guiding Shot lookup reads. Syntax and native compendium/package checks pass. Live Foundry module-stack acceptance remains pending.

# 1.1.1 — 2026-12-05

- Replace Mirror Image’s separate custom-socket coordinator with the shared authenticated GM request service. Mirror requests and replies use private, transient native ChatMessages; no approval popup or manual GM response is involved. The active GM resolves its own attacks directly without depending on socket echo.
- Serialize image-counter updates on the GM client and cache each attacking user’s logical attempt, so concurrent attacks and duplicate deliveries cannot consume the same image twice. Authenticate the request author and ownership rather than trusting a socket requester field.
- Hide and remove the internal request/reply documents. Preserve automatic chance rolls, attack outcome/damage adjustments, flat-check ordering and chance-card privacy. Distinguish connection errors from GM decisions in error text.
- Validation: 87 automated checks pass. Cross-client transport tests deliberately disable custom module socket delivery, exercise local GM attacks and player attacks, simultaneous requests, duplicates, missing GM and forged replies. Live multiplayer acceptance remains pending.

# 1.1.0 — 2026-12-05

- Add Guiding Shot with a ranged-weapon/MAP picker followed by the native Strike dialog. On a hit, mark the target with the native Guiding Shot effect. Grant the next other creature +1 circumstance (+2 on critical hit), consuming the opening on an attack attempt. Serialize concurrent claims and release canceled rolls.
- Add Targeting Strike precision and Fortunate Blow fortune only after native damage application reduces HP or temporary HP. Use the native Targeting Strike effect in an attack-bound contextual clone. Preserve typed stacking, fortune/misfortune, native damage and kept-result reroll options. Expire unused openings at the origin’s next turn, or after one round of world time outside combat. Do not automate unrelated Set-Up Strike activations.
- Share actual spell-cast tracking between Dragon Patron Form, Invisibility and Disappearance across native PF2e casting APIs. Fix the unregistered stealthEnabled setting reference in Invisibility. Use the casting client’s target snapshot, validate the caster, deduplicate effects and ignore description-only chat. Native spell descriptions show the existing reusable effect links without replacing system compendium documents.
- Add GM critical-failure review popups for Grapple and Trip. Offer native counter-grab, Prone and applicable weapon-drop choices. Preserve existing conditions from other providers, reject stale popups after rerolls, and undo only owned changes. Counter-grabs grant native Grabbed and end on Escape, grappler movement or native duration expiry. Store the fixed grant template in the module compendium.
- Retain all native dragon forms, damage groups and green matching-tradition highlights. Prefer a validated choice catalogue from the installed native Dragon Form effect, with the bundled 40-choice snapshot as fallback.
- Keep native Spiritual Secret unchanged. Validation: 84 automated checks pass; native pack extraction confirms six Items and three internal shortcuts. Live multiplayer, HUD and GPU acceptance remains pending.

# 1.0.3 — 2026-12-05

- Fix automatic Dragon Patron Form on the native casting API that does not pass actualCast. Scope detection to successful spellcasting-entry message creation; failed slot consumption and ordinary send-to-chat do not transform. Recognize existing custom copies retaining the vanilla dragon-form slug.
- Expand the selector to all 40 native dragon/breath choices. Retain collapsible damage groups and highlight matching casting-entry traditions in green without hiding other forms. Preserve native line/cone breath descriptions and tradition resistance.
- Update managed existing spell tables and effect choice catalogues while retaining IDs, rank and other statistics.
- Validation: 67 tests pass, including installed entry-to-effect casting without actualCast, rank 10, four casting traditions, selection and migration. Live Foundry acceptance remains pending.

# 1.0.2 — 2026-12-05

- Prevent chat flavor/result updates from repeating fear effects or opening another Scare to Death save. Guard automatic and manual save prompts with the same transaction revision. Preserve native kept rerolls.
- Use the originating token image for module-applied fear immunity effects, with prototype-token and actor-image fallbacks.
- Present one public ability entry: keep the native HUD shortcut macros internally addressable while hiding their backing pack from the Compendium directory. Existing quick-access UUIDs remain valid. User-imported world macros remain untouched.
- Apply Dragon Patron Form directly from native actualCast as well as chat hooks; retain rank and owner checks. Use the damage-grouped picker when the effect is manually added too.
- Native Spiritual Secret remains unchanged. Audit: damage conversion and added traits are native, while action timing, witch-only use and frequency still need player oversight; old damage-trait removal is not explicit in the native feat rules.
- Validation: 63 automated checks passed; native pack build passed. Live multiplayer/HUD verification remains pending.

# 1.0.1 — 2026-12-05

- Fix init-time settings registration before game.user exists. Native check wrappers and spell casts can now read their registered settings; add an init-to-cast regression covering automatic Dragon Patron Form.
- Make both fear action rows draggable as persistent native HUD macro shortcuts. Bundle their script macros in an Action Shortcuts compendium, with distinct local eye/book and skull SVG icons. Preserve feat and actor ownership validation on use.
- Remove Scare to Death's language dialog. Automatically compare prepared languages, including universal language entries, and combine missing understanding/hearing into one –4 circumstance penalty.
- Apply Dragon Patron Form on the casting owner's client with a preselected native ChoiceSet value from a collapsible damage-grouped picker. Preserve cast-rank snapshots, cancel without creating/removing effects, and retain the existing native transformation rules.
- Shorten the 10th-rank heightened paragraph to the original spell's format. Repair known verbose paragraphs on existing managed spell copies while preserving unrelated text.
- Validation: 58 Node tests pass, including both native compendium builds, HUD macro execution payloads, initialization without a user, automatic selected rank-10 form application, language intersection and damage groups. Live Foundry multiplayer/HUD acceptance remains pending.

# 1.0.0 — 2026-12-05

- Extract spell and general feat automations from Karses Wonderful Module, now KarsesPF2eStealth&Cover. Preserve original detection and settings through a versioned optional API.
- Put player skill dialogs on the player's client and Scare to Death Fortitude dialogs on the active GM's client. Automatically apply native outcomes, duration effects and temporary immunity.
- Follow native kept-result rerolls using persistent roll options, replace owned effects, preserve independent conditions and reject superseded saves.
- Replace three Dragon Patron Form effects with one cast-rank scaling effect and native dragon selection on actual casting. Redirect legacy helper links/grants on existing world and actor copies to stable compendium UUIDs.
- Extend native Demoralize with Terrified Retreat: critical success against a lower-level creature gives Fleeing for one round; kept rerolls reconcile that owned effect.
- Ship all fixed homebrew spells/actions/effects in a native module compendium, built with the official Foundry CLI. Remove the settings import button.
- Move Invisibility/Disappearance spell application and Mirror Image automation. Preserve legacy effect recognition and migrate Mirror Image's saved setting.
- Validation: 47 automated tests pass, including official CLI compendium round-trip and package checks; live Foundry multiplayer/HUD acceptance remains pending.
