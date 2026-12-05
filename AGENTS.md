# Working on KarsesPF2eAutomations

- Use native PF2e rolls, modifiers, conditions and rules. Keep feat checks on the acting owner's client; resolve unowned targets and follow-up saves on the active GM.
- Reuse Stealth & Cover's versioned optional API for detection/flat checks. Do not copy its geometry or detection engine. Keep this module functional without the companion.
- Preserve module IDs, world settings, legacy imported item IDs and actor copies during migration. Never overwrite unrelated user edits or remove unrelated condition sources.
- Native PF2e rerolls replace chat messages and copy only PF2e flags: correlate through context roll options, not module flags. Reconcile only automation-owned changes.
- Check native rules and current Paizo errata before altering outcomes. Add meaningful regression coverage.
- Run npm run check, npm test and npm run package. Record changes in README/CHANGELOG. Do not claim live Foundry verification from fixtures.
- User authorizes committing, pushing and releasing completed updates unless explicitly held. Never change repository visibility. Never commit runtime/world data, credentials, generated ZIPs or private artwork paths.

- Every fixed homebrew spell/effect/action belongs in the native module compendium with a stable ID. Do not add settings import buttons or automatically generate world content folders. Runtime condition instances are actor documents; preserve their compendium sources where applicable.
