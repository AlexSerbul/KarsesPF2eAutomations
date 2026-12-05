# 1.0.0 — 2026-12-05

- Extract spell and general feat automations from Karses Wonderful Module, now KarsesPF2eStealth&Cover. Preserve original detection and settings through a versioned optional API.
- Put player skill dialogs on the player's client and Scare to Death Fortitude dialogs on the active GM's client. Automatically apply native outcomes, duration effects and temporary immunity.
- Follow native kept-result rerolls using persistent roll options, replace owned effects, preserve independent conditions and reject superseded saves.
- Replace three Dragon Patron Form effects with one cast-rank scaling effect and native dragon selection on actual casting. Redirect legacy helper links/grants on existing world and actor copies to stable compendium UUIDs.
- Extend native Demoralize with Terrified Retreat: critical success against a lower-level creature gives Fleeing for one round; kept rerolls reconcile that owned effect.
- Ship all fixed homebrew spells/actions/effects in a native module compendium, built with the official Foundry CLI. Remove the settings import button.
- Move Invisibility/Disappearance spell application and Mirror Image automation. Preserve legacy effect recognition and migrate Mirror Image's saved setting.
- Validation: 47 automated tests pass, including official CLI compendium round-trip and package checks; live Foundry multiplayer/HUD acceptance remains pending.
