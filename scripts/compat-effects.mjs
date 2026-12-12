// Native PF2e Battlecry! effects under ORC; see content/ORC-NOTICE.md.
const effects={
 "bodyguard": {
  "native": "Compendium.pf2e.feat-effects.Item.6QFg5v5iW4I3rcAm",
  "data": {
   "_id": "BodyguardFx00001",
   "img": "icons/skills/melee/shield-block-bash-yellow.webp",
   "name": "Effect: Bodyguard",
   "system": {
    "description": {
     "value": "<p>Granted by @UUID[Compendium.pf2e.feats-srd.Item.hLchognQOno3KWr1]</p>\n<p>When the target of the origin's Taunt makes an attack roll against you, or you attempt a saving throw against an action from that target, their circumstance penalty increases to –2.</p>"
    },
    "duration": {
     "expiry": "turn-start",
     "sustained": false,
     "unit": "days",
     "value": 1
    },
    "fromSpell": false,
    "level": {
     "value": 1
    },
    "publication": {
     "license": "ORC",
     "remaster": true,
     "title": "Pathfinder Battlecry!"
    },
    "rules": [
     {
      "affects": "origin",
      "key": "EphemeralEffect",
      "predicate": [
       "origin:effect:taunt:{item|origin.signature}"
      ],
      "selectors": [
       "attack-roll"
      ],
      "uuid": "Compendium.karses-pf2e-automations.homebrew.Item.BodyguardPen0001"
     },
     {
      "key": "Note",
      "predicate": [
       "origin:effect:taunt:{item|origin.signature}",
       {
        "not": "item:tag:bodyguard-taunt"
       }
      ],
      "selector": [
       "saving-throw"
      ],
      "text": "When the target of your guardian’s Taunt forces this saving throw, its circumstance penalty increases to –2.",
      "title": "{item|name}"
     }
    ],
    "start": {
     "initiative": null,
     "value": 0
    },
    "tokenIcon": {
     "show": true
    },
    "traits": {
     "value": []
    },
    "slug": "effect-bodyguard"
   },
   "type": "effect",
   "_key": "!items!BodyguardFx00001",
   "_stats": {
    "compendiumSource": "Compendium.karses-pf2e-automations.homebrew.Item.BodyguardFx00001"
   }
  }
 },
 "bodyguardPenalty": {
  "native": "Compendium.pf2e.feat-effects.Item.e1iDfrbJnqp1p4UD",
  "data": {
   "_id": "BodyguardPen0001",
   "img": "icons/skills/melee/shield-block-bash-yellow.webp",
   "name": "Effect: Bodyguard (Penalty)",
   "system": {
    "description": {
     "value": "<p>Granted by @UUID[Compendium.pf2e.feats-srd.Item.Bodyguard] via Ephemeral Effect</p>\n<p>Your attack roll penalty from Taunt against the target increases to –2.</p>"
    },
    "duration": {
     "expiry": null,
     "sustained": false,
     "unit": "unlimited",
     "value": -1
    },
    "fromSpell": false,
    "level": {
     "value": 1
    },
    "publication": {
     "license": "ORC",
     "remaster": true,
     "title": "Pathfinder Battlecry!"
    },
    "rules": [
     {
      "key": "AdjustModifier",
      "mode": "downgrade",
      "selectors": [
       "attack-roll"
      ],
      "slug": "taunt-attack-roll",
      "value": -2
     }
    ],
    "start": {
     "initiative": null,
     "value": 0
    },
    "tokenIcon": {
     "show": true
    },
    "traits": {
     "value": []
    },
    "slug": "effect-bodyguard-penalty"
   },
   "type": "effect",
   "_key": "!items!BodyguardPen0001",
   "_stats": {
    "compendiumSource": "Compendium.karses-pf2e-automations.homebrew.Item.BodyguardPen0001"
   }
  }
 },
 "guiding": {
  "native": "Compendium.pf2e.feat-effects.Item.21pCT4n3Aixyvp4h",
  "data": {
   "_id": "GuidingShotFx001",
   "img": "icons/skills/ranged/target-bullseye-arrow-yellow.webp",
   "name": "Effect: Guiding Shot",
   "system": {
    "description": {
     "value": "<p>Granted by @UUID[Compendium.pf2e.feats-srd.Item.Guiding Shot]</p>\n<p>You gain a +1 circumstance bonus against the marked target, or a +2 circumstance bonus if the origin's Strike was a critical hit.</p>"
    },
    "duration": {
     "expiry": null,
     "sustained": false,
     "unit": "unlimited",
     "value": -1
    },
    "fromSpell": false,
    "level": {
     "value": 2
    },
    "publication": {
     "license": "ORC",
     "remaster": true,
     "title": "Pathfinder Battlecry!"
    },
    "rules": [
     {
      "key": "TokenMark",
      "slug": "guiding-shot"
     },
     {
      "choices": [
       {
        "label": "PF2E.Check.Result.Degree.Check.success",
        "value": 1
       },
       {
        "label": "PF2E.Check.Result.Degree.Check.criticalSuccess",
        "value": 2
       }
      ],
      "flag": "bonus",
      "key": "ChoiceSet"
     },
     {
      "key": "FlatModifier",
      "predicate": [
       "target:mark:guiding-shot"
      ],
      "removeAfterRoll": "if-enabled",
      "selector": [
       "strike-attack-roll"
      ],
      "type": "circumstance",
      "value": "@item.flags.system.rulesSelections.bonus"
     }
    ],
    "start": {
     "initiative": null,
     "value": 0
    },
    "tokenIcon": {
     "show": true
    },
    "traits": {
     "value": []
    },
    "slug": "effect-guiding-shot"
   },
   "type": "effect",
   "_key": "!items!GuidingShotFx001",
   "_stats": {
    "compendiumSource": "Compendium.karses-pf2e-automations.homebrew.Item.GuidingShotFx001"
   }
  }
 },
 "targeting": {
  "native": "Compendium.pf2e.feat-effects.Item.VBsWZHdYymig9WsH",
  "data": {
   "_id": "TargetingFx00001",
   "img": "icons/skills/targeting/target-strike-gray.webp",
   "name": "Effect: Targeting Strike",
   "system": {
    "description": {
     "value": "<p>Granted by @UUID[Compendium.pf2e.feats-srd.Item.Targeting Strike]</p>\n<p>Your attack against the marked target deals an amount of additional precision damage equal to the origin's Intelligence modifier.</p>"
    },
    "duration": {
     "expiry": "turn-start",
     "sustained": false,
     "unit": "rounds",
     "value": 1
    },
    "fromSpell": false,
    "level": {
     "value": 10
    },
    "publication": {
     "license": "ORC",
     "remaster": true,
     "title": "Pathfinder Battlecry!"
    },
    "rules": [
     {
      "key": "TokenMark",
      "slug": "targeting-strike"
     },
     {
      "damageCategory": "precision",
      "key": "FlatModifier",
      "predicate": [
       "target:mark:targeting-strike"
      ],
      "selector": [
       "attack-damage"
      ],
      "value": "@item.origin.abilities.int.mod"
     }
    ],
    "start": {
     "initiative": null,
     "value": 0
    },
    "tokenIcon": {
     "show": true
    },
    "traits": {
     "value": []
    },
    "slug": "effect-targeting-strike"
   },
   "type": "effect",
   "_key": "!items!TargetingFx00001",
   "_stats": {
    "compendiumSource": "Compendium.karses-pf2e-automations.homebrew.Item.TargetingFx00001"
   }
  }
 },
 "fortunate": {
  "native": "Compendium.pf2e.feat-effects.Item.x9xNnTl1sRGCqthu",
  "data": {
   "_id": "FortunateFx00001",
   "img": "icons/weapons/swords/sword-broad-crystal-paired.webp",
   "name": "Effect: Fortunate Blow",
   "system": {
    "description": {
     "value": "<p>Granted by @UUID[Compendium.pf2e.feats-srd.Item.Fortunate Blow]</p>\n<p>You roll twice on your next attack roll against the marked target and take the higher result.</p>"
    },
    "duration": {
     "expiry": "turn-start",
     "sustained": false,
     "unit": "rounds",
     "value": 1
    },
    "fromSpell": false,
    "level": {
     "value": 12
    },
    "publication": {
     "license": "ORC",
     "remaster": true,
     "title": "Pathfinder Battlecry!"
    },
    "rules": [
     {
      "key": "TokenMark",
      "slug": "fortunate-blow"
     },
     {
      "keep": "higher",
      "key": "RollTwice",
      "predicate": [
       "target:mark:fortunate-blow"
      ],
      "selector": "attack-roll"
     }
    ],
    "start": {
     "initiative": null,
     "value": 0
    },
    "tokenIcon": {
     "show": true
    },
    "traits": {
     "value": []
    },
    "slug": "effect-fortunate-blow"
   },
   "type": "effect",
   "_key": "!items!FortunateFx00001",
   "_stats": {
    "compendiumSource": "Compendium.karses-pf2e-automations.homebrew.Item.FortunateFx00001"
   }
  }
 }
};
export const compatibilityCompendiumItems=()=>Object.entries(effects).map(([key,e])=>{const data=structuredClone(e.data);if(key==='bodyguard')data.system.tokenIcon.show=false;return data;});
export const compatibilitySources=kind=>[effects[kind].native,effects[kind].data._stats.compendiumSource];
export async function compatibleEffect(kind){for(const uuid of compatibilitySources(kind)){const doc=await fromUuid(uuid);if(doc)return doc;}throw Error('The '+kind+' effect is unavailable; reinstall Automations.');}
