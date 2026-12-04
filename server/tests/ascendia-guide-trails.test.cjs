// Run after `yarn build`: node --test tests/ascendia-guide-trails.test.cjs
// R0-015: content registers Trails with registerTrail (the custom event ascendia:register-trail). A
// Trail hangs under an Ascension and has steps; the step engine measures and remembers them, and a
// path_complete step is met once every step of its Trail is. A Trail with a mistake stops the start.
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before, beforeEach } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { PlayerSession } = require("../dist/net/PlayerSession");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");

const FORGING = {
  id: "test.forging",
  name: "The Anvil",
  ascension: 1,
  steps: [
    { id: "test.forging.one", type: "counter", teller: "forge.total", aantal: 1, tekst_en: "Forge an item" },
    { id: "test.forging.five", type: "counter", teller: "forge.total", aantal: 5, tekst_en: "Forge five items" },
  ],
};
/** A Trail whose last step is the Forging Trail: a Trail may build on another. */
const MASTERY = {
  id: "test.mastery",
  name: "Mastery",
  ascension: 2,
  steps: [
    { id: "test.mastery.kills", type: "counter", teller: "kills.total", aantal: 2, tekst_en: "Defeat two monsters" },
    { id: "test.mastery.forging", type: "path_complete", trail: "test.forging", tekst_en: "Complete The Anvil" },
  ],
};
const trail = (fields) => ({ name: "A Trail", ascension: 1, steps: [{ id: `${fields.id}.step`, type: "flag", vlag: "tour-done", tekst_en: "Follow the tour" }], ...fields });

const MISTAKES = [
  ["no id", { name: "Nameless", ascension: 1, steps: FORGING.steps }, ["id"]],
  ["an id that is taken", trail({ id: "test.forging" }), ["test.forging", "twice"]],
  ["no name", trail({ id: "test.noname", name: " " }), ["test.noname", "name"]],
  ["an Ascension there is not", trail({ id: "test.eleven", ascension: 11 }), ["test.eleven", "ascension", "11"]],
  ["an Ascension that is not a number", trail({ id: "test.roman", ascension: "I" }), ["test.roman", "ascension"]],
  ["no steps", trail({ id: "test.empty", steps: [] }), ["test.empty", "steps"]],
  ["a step without an id", trail({ id: "test.stepid", steps: [{ type: "flag", vlag: "tour-done", tekst_en: "Follow the tour" }] }), ["test.stepid", "id"]],
  ["a step without text for the player", trail({ id: "test.steptext", steps: [{ id: "test.steptext.one", type: "flag", vlag: "tour-done" }] }), ["test.steptext", "tekst_en"]],
  ["one step id twice", trail({ id: "test.double", steps: [FORGING.steps[0], FORGING.steps[0]].map((step) => ({ ...step, id: "test.double.one" })) }), ["test.double", "test.double.one"]],
  ["a field a Trail does not have", trail({ id: "test.extra", reward: "Coins" }), ["test.extra", "reward"]],
  ["no Trail at all", null, ["Trail"]],
];

let core, content, reader;
let online = [];
let next = 9500;
const registered = [];
const mistakes = new Map();

function silently(fn) {
  const { info, error } = console;
  console.info = () => {};
  console.error = () => {};
  try {
    return fn();
  } finally {
    console.info = info;
    console.error = error;
  }
}

function catchStop(fn) {
  const exit = process.exit;
  const { error, info } = console;
  const printed = [];
  let code = null;
  process.exit = (value) => {
    code = value;
    throw new Error("stopped");
  };
  console.error = (...args) => printed.push(args.map(String).join(" "));
  console.info = () => {};
  try {
    fn();
  } catch (stop) {
    if (code === null) throw stop;
  } finally {
    process.exit = exit;
    console.error = error;
    console.info = info;
  }
  return { code, printed: printed.join("\n") };
}

function registerTrail(fields) {
  const request = { trail: fields };
  const stop = catchStop(() => content.emitCustomEvent("ascendia:register-trail", request));
  return { request, stop };
}

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  silently(() => Ascendia.register(PluginManager.createApi("Ascendia")));
  silently(() => Guide.register(PluginManager.createApi("AscendiaGuide")));
  content = PluginManager.createApi("AscendiaTestContent");
  reader = PluginManager.createApi("AscendiaTestReader");
  for (const each of [MASTERY, FORGING]) registered.push(registerTrail(each));
  for (const [what, broken] of MISTAKES) mistakes.set(what, registerTrail(broken));
  const loaded = catchStop(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
  assert.equal(loaded.code, null, `every plugin loaded without stopping the start: ${loaded.printed}`);
});

beforeEach(() => {
  online = [];
});

function login(username) {
  const channel = { kind: "test", remoteAddress: "127.0.0.1", isOpen: () => true, send: () => true, close() {}, onData() {}, onError() {}, onClose() {} };
  const player = new Player(new PlayerSession(channel));
  player.setIndex(next++);
  player.setUsername(username);
  player.setRights(core.PlayerRights.OWNER);
  const messages = [];
  player.sendMessage = (text) => messages.push(text);
  online.push(player);
  return Object.assign(player, { messages });
}

function type(player, text) {
  silently(() => CommandPacketListener.execute(player, text));
}

function count(player, counter, by = 1) {
  const request = { player, counter, by };
  silently(() => content.emitCustomEvent("ascendia:count", request));
  assert.equal(request.counted, true, `${counter} counted: ${request.error}`);
}

function stateOf(player, step) {
  const request = { player, step };
  silently(() => reader.emitCustomEvent("ascendia:step-state", request));
  return request;
}

function trailsOf(player) {
  const request = { player };
  silently(() => reader.emitCustomEvent("ascendia:guide", request));
  assert.equal(request.error, undefined);
  return request.trails;
}

const trailOf = (player, id) => trailsOf(player).find((each) => each.id === id);

// 3. Content registers Trails through registerTrail.

test("registerTrail takes a Trail, and the guide shows it with its steps", () => {
  for (const { request, stop } of registered) {
    assert.equal(stop.code, null, stop.printed);
    assert.equal(request.registered, true, request.error);
  }
  const player = login("Shown");
  assert.deepEqual(trailsOf(player).map((each) => each.id), ["test.mastery", "test.forging"], "in the order they were registered");
  const forging = trailOf(player, "test.forging");
  assert.equal(forging.name, "The Anvil");
  assert.equal(forging.ascension, 1);
  assert.equal(forging.complete, false);
  assert.deepEqual(
    forging.steps.map((step) => [step.id, step.text, step.current, step.target, step.met]),
    [
      ["test.forging.one", "Forge an item", 0, 1, false],
      ["test.forging.five", "Forge five items", 0, 5, false],
    ],
  );
});

test("the step engine knows a Trail's steps: one met stays met when its stand falls", () => {
  const player = login("Remembered");
  count(player, "forge.total");
  assert.equal(stateOf(player, FORGING.steps[0]).met, true);
  type(player, "asc counter forge.total 0");
  assert.equal(stateOf(player, FORGING.steps[0]).met, true, "the engine remembered it under its id");
  assert.equal(trailOf(player, "test.forging").steps[0].met, true);
});

test("a Trail is complete once every step was met, and a path_complete step reads that", () => {
  const player = login("Finisher");
  const pathStep = { type: "path_complete", trail: "test.forging" };
  const before = stateOf(player, pathStep);
  assert.deepEqual([before.current, before.target, before.met, before.reported], [0, 1, false, true]);
  count(player, "forge.total", 4);
  assert.equal(trailOf(player, "test.forging").complete, false, "four of five forges");
  count(player, "forge.total");
  assert.equal(trailOf(player, "test.forging").complete, true);
  const after = stateOf(player, pathStep);
  assert.deepEqual([after.current, after.met], [1, true]);
});

test("a Trail can build on another through a path_complete step", () => {
  const player = login("Builder");
  count(player, "kills.total", 2);
  assert.equal(trailOf(player, "test.mastery").complete, false, "the Forging Trail is not complete");
  count(player, "forge.total", 5);
  const mastery = trailOf(player, "test.mastery");
  assert.deepEqual(mastery.steps.map((step) => step.met), [true, true]);
  assert.equal(mastery.complete, true);
});

test("a path_complete step for a Trail no part registered is left to other parts", () => {
  const state = stateOf(login("Elsewhere"), { type: "path_complete", trail: "test.nowhere" });
  assert.deepEqual([state.current, state.reported], [0, false]);
});

for (const [what, , names] of MISTAKES) {
  test(`a Trail with a mistake stops the start and is not taken: ${what}`, () => {
    const { request, stop } = mistakes.get(what);
    assert.equal(stop.code, 1, "the start stops");
    assert.ok(names.every((name) => stop.printed.includes(name)), `the message names ${names.join(" and ")}: ${stop.printed}`);
    assert.notEqual(request.registered, true);
    assert.match(request.error, /./);
    assert.deepEqual(trailsOf(login(`Mistake${next}`)).map((each) => each.id), ["test.mastery", "test.forging"], "the Trails are as before");
  });
}

test("a Trail registered after every plugin has loaded is refused, without stopping the server", () => {
  const { request, stop } = registerTrail(trail({ id: "test.late" }));
  assert.equal(stop.code, null);
  assert.match(request.error, /loaded/);
  assert.equal(trailOf(login("Late"), "test.late"), undefined);
});
