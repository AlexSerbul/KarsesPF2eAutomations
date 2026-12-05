import {test} from "node:test";
import assert from "node:assert/strict";
import {mirrorChance, mirrorResult, mirrorEffect, resolveMirror, mirrorResolver, wrapMirrorRoll, wrapMirrorMessage,
  mirrorTransitionHTML, mirrorChanceCardHTML, automationsFlatChecks} from "../scripts/mirror-image.mjs";
const ID = "karses-pf2e-automations";
function fixture(images = 3) {
  const effect = {type: "effect", sourceId: "Compendium.pf2e.spell-effects.Item.0PO5mFRhh9HxGAtv",
    system: {badge: {type: "counter", value: images}},
    async update(data) {this.system.badge.value = data["system.badge.value"];}, async delete() {this.deleted = true; actor.itemTypes.effect = [];}};
  const actor = {itemTypes: {effect: [effect]}};
  globalThis.game = {user: {id: "gm"}, settings: {get: () => true}};
  let id = 0; globalThis.foundry = {utils: {randomID: () => `attempt-${++id}`}};
  return {effect, actor};
}
for (const [images, faces, real] of [[3, 4, 1], [2, 6, 2], [1, 6, 3]]) {
  test(`Mirror Image with ${images} images uses exactly ${real}/${faces} real-target chance`, () => {
    assert.equal(mirrorChance(images).formula, `1d${faces}`);
    let realHits = 0;
    for (let die = 1; die <= faces; die++) {
      const hit = mirrorResult(images, "success", die); realHits += Number(!hit.imageHit);
      assert.equal(hit.blocked, hit.imageHit);
      const critical = mirrorResult(images, "criticalSuccess", die);
      assert.equal(critical.outcome, hit.imageHit ? "success" : "criticalSuccess"); assert.equal(critical.blocked, false);
    }
    assert.equal(realHits, real);
    assert.equal(mirrorResult(images, "failure").imagesAfter, images - 1);
    assert.equal(mirrorResult(images, "failure").blocked, true);
    assert.equal(mirrorResult(images, "criticalFailure").imagesAfter, images);
  });
}
test("Mirror Image consumes existing native badge once, deletes final image and does not roll on misses", async () => {
  const {actor, effect} = fixture(2); let calls = 0;
  const roll = async formula => {calls++; assert.equal(formula, "1d6"); return {total: 6, toJSON: () => ({formula, total: 6})};};
  await resolveMirror(actor, "criticalFailure", roll); assert.equal(calls, 0); assert.equal(effect.system.badge.value, 2);
  await resolveMirror(actor, "failure", roll); assert.equal(calls, 0); assert.equal(effect.system.badge.value, 1);
  const result = await resolveMirror(actor, "criticalSuccess", roll);
  assert.equal(calls, 1); assert.equal(result.outcome, "success"); assert.equal(effect.deleted, true);
  assert.equal(mirrorEffect(actor), undefined);
});
test("invalid Mirror Image die results cannot consume an image or silently count as a real hit", async () => {
  for (const die of [null, undefined, NaN, Infinity, 0, 5]) assert.throws(() => mirrorResult(3, "success", die), /Invalid/);
  const {actor, effect} = fixture();
  await assert.rejects(resolveMirror(actor, "success", async () => ({total: 0})), /Invalid/);
  assert.equal(effect.system.badge.value, 3); assert.equal(effect.deleted, undefined);
});
test('GM resolver serializes simultaneous attacks, deduplicates retries and authenticates the actual author',async()=>{const {actor,effect}=fixture(3),user={id:'player'},origin={parent:{id:'scene'},actor:{testUserPermission:u=>u.id==='player'}},target={parent:{id:'scene'},actor};let calls=0;const resolve=mirrorResolver({fromUUID:async id=>id==='origin'?origin:target,resolve:(actor,outcome)=>resolveMirror(actor,outcome,async formula=>{calls++;return {total:formula==='1d4'?4:6,toJSON:()=>({formula})};})});const packet={requestId:'first',origin:'origin',target:'target',outcome:'success'};const results=await Promise.all([resolve(packet,user),resolve(packet,user),resolve({...packet,requestId:'second'},user)]);assert.deepEqual(results.map(r=>r.imagesBefore),[3,3,2]);assert.equal(effect.system.badge.value,1);assert.equal(calls,2);await assert.rejects(resolve({...packet,requestId:'forged'},{id:'stranger'}),/Invalid Mirror Image attacker/);assert.equal(effect.system.badge.value,1);});

test("attack degree resolves before native publish and callback, preserving roll and privacy", async () => {
  const {actor} = fixture(); let published, chance, contextAtCallback;
  const instance = {options: {degreeOfSuccess: 3, damaging: true}};
  const toMessage = wrapMirrorMessage(async data => {published = data; return {id: "attack", blind: true, whisper: ["gm"]};}, {
    request: async () => ({...mirrorResult(3, "criticalSuccess", 4), chanceRoll: {formula: "1d4"}}),
    postChance: async (roll, message) => {chance = {roll, message};}});
  const native = wrapMirrorRoll(async (_check, context, callback) => {
    context.outcome = "criticalSuccess";
    const message = await toMessage.call(instance, {flavor: "Native title and tags", flags: {pf2e: {context: {...context}}}}, {create: true});
    callback(context.outcome); return message;
  });
  const caller = {type: "attack-roll", origin: {token: {uuid: "origin", actor: {}}}, target: {token: {uuid: "target", actor}}};
  const returned = await native({}, caller, value => {contextAtCallback = value;});
  assert.equal(contextAtCallback, "success"); assert.equal(instance.options.degreeOfSuccess, 2);
  assert.equal(published.flags.pf2e.context.outcome, "success"); assert.match(published.flavor, /normal hit/);
  assert.match(published.flavor, /Native title and tags/); assert.equal(returned, chance.message);
  assert.equal(chance.message.blind, true); assert.deepEqual(chance.message.whisper, ["gm"]);
  assert.equal(caller.outcome, undefined);
});
test("hidden flat checks defer Mirror Image, while blinded attackers and rerolls do not consume images", async () => {
  const {actor} = fixture(); let requests = 0, data;
  const toMessage = wrapMirrorMessage(async value => {data = value; return value;}, {request: async () => {requests++;}, postChance() {}});
  const context = {type: "attack-roll", origin: {token: {uuid: "origin", actor: {}}}, target: {token: {uuid: "target", actor}}};
  const native = wrapMirrorRoll(async (_check, next) => toMessage.call({options: {}}, {flags: {pf2e: {context: {...next, outcome: "success"}}}}, {}));
  await native({}, {...context, options: ["target:condition:hidden"]});
  assert.match(data.flags[ID].mirrorImage.review, /flat check/); assert.equal(requests, 0);
  context.origin.token.actor.hasCondition = slug => slug === "blinded";
  await native({}, context); assert.equal(requests, 0); assert.equal(data.flags[ID], undefined);
  await native({}, {...context, isReroll: true}); assert.equal(requests, 0);
});

test("result display crosses out the colored original, shows colored replacement and keeps numeric margin", () => {
  const crit = mirrorTransitionHTML({...mirrorResult(3, "criticalSuccess", 4), margin: 18});
  assert.match(crit, /<s><span class="kwm-mirror-outcome criticalSuccess">Critical Hit<\/span><\/s> → <span class="kwm-mirror-outcome success">Hit<\/span> by \+18/);
  const hit = mirrorTransitionHTML({...mirrorResult(3, "success", 4), margin: 3});
  assert.match(hit, /<s>.*success.*Hit.*<\/s> → .*failure.*Miss.*by \+3/);
  const real = mirrorTransitionHTML({...mirrorResult(3, "success", 1), margin: -2});
  assert.equal(real.includes("<s>"), false); assert.match(real, /Hit.*by -2/);
  assert.match(mirrorChanceCardHTML(mirrorResult(3, "success", 4)), /background:green.*IMAGE HIT/s);
  assert.match(mirrorChanceCardHTML(mirrorResult(3, "criticalSuccess", 4)), /IMAGE HIT/);
  assert.match(mirrorChanceCardHTML(mirrorResult(3, "success", 1)), /background:red.*CREATURE HIT/s);
});

test("native flat-check adapter accepts only the reviewed Automations version and enabled modes", () => {
  fixture(); const module = {active: true, version: "1.3.11"};
  game.modules = new Map([["pf2e-automations", module]]);
  for (const mode of ["attack", "all", "no"]) {
    game.settings.get = () => mode;
    assert.equal(automationsFlatChecks(), mode !== "no");
  }
  game.settings.get = () => "all"; module.version = "1.4.12";
  assert.equal(automationsFlatChecks(), false); module.version = "1.3.11"; module.active = false;
  assert.equal(automationsFlatChecks(), false);
});

for (const state of ["hidden", "concealed"]) for (const failed of [true, false]) {
  test(`${state} native flat check ${failed ? "failure" : "success"} resolves before Mirror Image and final callback`, async () => {
    const {actor, effect} = fixture(); let requests = 0, chanceCards = 0, callback, finalMessage;
    const order = [];
    globalThis.document = {createElement: () => ({innerHTML: "", querySelector: () => null, querySelectorAll: () => []})};
    const instance = {total: 35, options: {degreeOfSuccess: 3, damaging: true}, toJSON() {return {total: this.total, options: {...this.options}};}};
    const original = async data => {
      order.push("native-flat-check");
      assert.equal(data.flags.pf2e.context.outcome, null, "pending attack cannot count as a hit to other create handlers");
      assert.equal(instance.options.degreeOfSuccess, null); assert.equal(instance.options.damaging, false);
      // Model the reviewed synchronous preCreate handler: failure writes a flag on THIS attack;
      // success/exemptions leave it unset. A failed unrelated message must never affect this one.
      if (failed) data.flags.pf2e.flatCheck = {result: "fail"};
      finalMessage = {flags: data.flags, flavor: `${data.flavor}<p>Cover report added by preCreate</p>`, blind: true, whisper: ["gm"],
        async update(change) {order.push("final-update"); this.change = change;}};
      return finalMessage;
    };
    const toMessage = wrapMirrorMessage(original, {flatChecks: () => true,
      request: async packet => {order.push("mirror-chance"); requests++; return resolveMirror(actor, packet.outcome,
        async formula => ({total: 4, toJSON: () => ({formula, total: 4})}));},
      postChance: async (_roll, message, _speaker, result) => {
        order.push("mirror-card"); chanceCards++; assert.equal(message, finalMessage);
        assert.equal(result.outcome, "success"); assert.equal(result.margin, 18);
      }});
    const native = wrapMirrorRoll(async (_check, next) => {
      next.outcome = "criticalSuccess";
      const message = await toMessage.call(instance, {flavor: "Native attack tags and description", flags: {pf2e: {context: {...next}}}}, {});
      callback = next.outcome; order.push("callback"); return message;
    });
    try {
      await native({}, {type: "attack-roll", options: [`target:condition:${state}`], dc: {value: 17},
        origin: {token: {uuid: "origin", actor: {}}}, target: {token: {uuid: "target", actor}}});
      assert.equal(requests, failed ? 0 : 1); assert.equal(chanceCards, failed ? 0 : 1);
      assert.equal(effect.system.badge.value, failed ? 3 : 2);
      assert.equal(callback, failed ? "failure" : "success");
      assert.equal(instance.options.degreeOfSuccess, failed ? 1 : 2);
      assert.equal(instance.options.damaging, !failed);
      assert.equal(finalMessage.change[`flags.${ID}.mirrorPending`], false);
      assert.equal(finalMessage.change["flags.pf2e.context.outcome"], failed ? "failure" : "success");
      assert.match(finalMessage.change.flavor, /Cover report added by preCreate/);
      assert.deepEqual(order, failed ? ["native-flat-check", "final-update", "callback"]
        : ["native-flat-check", "mirror-chance", "final-update", "mirror-card", "callback"]);
    } finally {delete globalThis.document;}
  });
}
