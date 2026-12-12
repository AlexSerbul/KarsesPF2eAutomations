# Advanced Token Image Settings

Open Token Configuration → Appearance → expand Advanced Token Image Settings (collapsed by default). Edit the rules inline and save with the normal Update Token button. Closing without submitting discards changes. Prototype Token Configuration supports the same controls for newly placed tokens.

GMs can edit any token. Trusted Players can edit tokens that Foundry already permits them to configure. Regular Players have no editor access; all clients see the resulting artwork. The module never grants ownership or token-configuration permissions.

Add rules and use the up/down buttons to order them. Only the first matching rule supplies image, scale, offsets and transition. A rule can match an active PF2e condition, a specific active effect, or current HP strictly below a fixed amount or percentage of maximum HP. Temporary HP is not included. Choose an actor effect or drop a compendium/world effect; matching uses its persistent identity, preserving inventory copies and renamed effects.

Choose the replacement image with Foundry's file picker or paste its path. Scale is a positive artwork scale and preserves base mirroring. X/Y offsets are percentages of the artwork width/height: positive values move it right/down. Blank scale/offset values inherit the native prepared base appearance. These settings do not write token coordinates, elevation, grid dimensions, occupied squares or vision geometry.

Instant changes use a zero-duration native texture transition. Animated changes use a supported Foundry transition and a 0–30 second duration. Only an actual appearance change triggers an animation; equal-looking winners and unrelated updates do not replay it. Returning to base uses the outgoing rule's transition. Scene load initializes the correct appearance without an entry animation.

Like PF2e's Token Image rule, overrides exist in prepared token data. The saved base texture remains intact. When the winner ends, the next match applies; with no match, the ordinary native appearance returns, including any applicable native Token Image rules. Dynamic rings switch and restore their subject art too. Rules are per token; prototype rules are copied to future placements.

Acceptance fixtures cover polymorph above low HP → low HP after ending polymorph → full base restoration at the threshold; Trusted ownership boundaries; native condition/effect expiry checks; stable effect IDs; reordered priorities; non-cumulative inherited fields; scene initialization; batched updates; dynamic rings; and movement-independent animations. Syntax checks, packaging and automated fixtures do not constitute a live Foundry UI test.
