// Run after `yarn build`: node --test tests/ascendia-guide-tiles.test.cjs
// R0-015: content registers tiles with registerTile (the custom event ascendia:register-tile). A tile
// belongs to one key or is always open. Per player a tile is open, almost open or locked, and a key
// without built content shows 'coming soon'. A tile with a mistake stops the start.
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
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");
const Tiles = require("../plugins/ascendia/guide/Tiles.AscendiaGuide");

const DESTINATION = { x: 3200, y: 3200, level: 0 };
const tile = (fields) => ({ description: "What it is.", reward: "What it gives.", destination: { ...DESTINATION }, ...fields });

/** The tiles the test part registers: one always open, and one for a key of Ascension I, II and III. */
const BANK = tile({ id: "test.bank", alwaysOpen: true, name: "Bank" });
const TELEPORTS = tile({ id: "test.teleports", key: "travel.network", trail: "test.travel" });
const BOONS = tile({ id: "test.boons", key: "system.boons" });
const VEXA = tile({ id: "test.vexa", key: "boss.vexa" });
const TRAIL = {
  id: "test.travel",
  name: "Getting around",
  ascension: 1,
  steps: [{ id: "test.travel.kills", type: "counter", teller: "kills.total", aantal: 3, tekst_en: "Defeat three monsters" }],
};

let core, content, reader;
let online = [];
let next = 9300;
const registered = [];
/** What registering each tile of MISTAKES gave, before every plugin had loaded. */
const mistakes = new Map();

const withoutUndefined = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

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

/** Runs fn with process.exit and console.error caught; returns the exit code and what was printed. */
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

function registerTile(fields) {
  const request = { tile: fields };
  const stop = catchStop(() => content.emitCustomEvent("ascendia:register-tile", request));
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
  // As a part does in its own register: before every plugin has loaded.
  for (const each of [BANK, TELEPORTS, BOONS, VEXA]) registered.push(registerTile(each));
  for (const [what, broken] of MISTAKES) mistakes.set(what, registerTile(broken === null ? null : withoutUndefined(broken)));
  const trail = { trail: TRAIL };
  silently(() => content.emitCustomEvent("ascendia:register-trail", trail));
  assert.equal(trail.registered, true, trail.error);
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

const design = () => DesignData.getDesign();
const ascensionOf = (number) => design().ascensions.ascensions.find((ascension) => ascension.nummer === number);
const keyOf = (id) => design().unlocks.sleutels.find((key) => key.id === id);

function tilesOf(player) {
  const request = { player };
  silently(() => reader.emitCustomEvent("ascendia:guide", request));
  assert.equal(request.error, undefined);
  return request.tiles;
}

const tileOf = (player, id) => tilesOf(player).find((each) => each.id === id);
const entryOfKey = (player, key) => tilesOf(player).find((each) => each.key === key);
const missingOf = (entry) => entry.missing.map((step) => step.id);

function count(player, counter, by = 1) {
  const request = { player, counter, by };
  silently(() => content.emitCustomEvent("ascendia:count", request));
  assert.equal(request.counted, true, `${counter} counted: ${request.error}`);
}

// 3. Content registers tiles through registerTile; a tile belongs to one key or is always open.

test("registerTile takes a tile for a key and a tile that is always open", () => {
  for (const { request, stop } of registered) {
    assert.equal(stop.code, null, stop.printed);
    assert.equal(request.registered, true, request.error);
  }
  const player = login("Registered");
  const bank = tileOf(player, "test.bank");
  assert.equal(bank.key, null);
  assert.equal(bank.ascension, null);
  assert.equal(bank.name, "Bank");
  const teleports = tileOf(player, "test.teleports");
  assert.equal(teleports.key, "travel.network");
  assert.equal(teleports.ascension, 1);
  assert.equal(teleports.name, keyOf("travel.network").naam_en, "a tile for a key is named as the key in unlocks.json");
  assert.equal(teleports.trail, "test.travel");
  assert.deepEqual({ ...teleports.destination }, DESTINATION);
  assert.equal(teleports.description, "What it is.");
  assert.equal(teleports.reward, "What it gives.");
});

const MISTAKES = [
  ["a tile with a key and always open", tile({ id: "test.both", key: "system.orders", alwaysOpen: true }), ["test.both", "key", "alwaysOpen"]],
  ["a tile with neither a key nor always open", tile({ id: "test.neither", name: "Nothing" }), ["test.neither", "key"]],
  ["a key unlocks.json lacks", tile({ id: "test.unknown", key: "raid.nowhere" }), ["test.unknown", "raid.nowhere"]],
  ["a small lock instead of a key", tile({ id: "test.small", key: "raid.skyhold.hard" }), ["test.small", "raid.skyhold.hard", "small lock"]],
  ["a second tile for a key", tile({ id: "test.second", key: "system.boons" }), ["test.second", "system.boons", "test.boons"]],
  ["an id that is taken", tile({ id: "test.bank", key: "system.orders" }), ["test.bank", "twice"]],
  ["an id that is not lowercase words with dots", tile({ id: "Test Bank", key: "system.orders" }), ["Test Bank", "id"]],
  ["no id", tile({ key: "system.orders" }), ["id"]],
  ["a name on a tile for a key", tile({ id: "test.named", key: "system.orders", name: "Orders" }), ["test.named", "name", "unlocks.json"]],
  ["an always-open tile without a name", tile({ id: "test.nameless", alwaysOpen: true }), ["test.nameless", "name"]],
  ["no description", tile({ id: "test.nodesc", key: "system.orders", description: undefined }), ["test.nodesc", "description"]],
  ["no reward text", tile({ id: "test.noreward", key: "system.orders", reward: " " }), ["test.noreward", "reward"]],
  ["no destination", tile({ id: "test.nodest", key: "system.orders", destination: undefined }), ["test.nodest", "destination"]],
  ["a destination that is not a place", tile({ id: "test.baddest", key: "system.orders", destination: { x: -1, y: "3200" } }), ["test.baddest", "destination"]],
  ["a field a tile does not have", tile({ id: "test.extra", key: "system.orders", colour: "red" }), ["test.extra", "colour"]],
  ["a trail that is not text", tile({ id: "test.badtrail", key: "system.orders", trail: 7 }), ["test.badtrail", "trail"]],
  ["no tile at all", null, ["tile"]],
];

for (const [what, , names] of MISTAKES) {
  test(`a tile with a mistake stops the start and is not taken: ${what}`, () => {
    const { request, stop } = mistakes.get(what);
    assert.equal(stop.code, 1, "the start stops");
    assert.ok(names.every((name) => stop.printed.includes(name)), `the message names ${names.join(" and ")}: ${stop.printed}`);
    assert.notEqual(request.registered, true);
    assert.match(request.error, /./);
    const player = login(`Mistake${next}`);
    assert.equal(tilesOf(player).filter((each) => each.id === "test.bank").length, 1, "the tiles are as before");
    assert.equal(entryOfKey(player, "system.orders").state, "soon", "system.orders still has no tile");
  });
}

test("a tile registered after every plugin has loaded is refused, without stopping the server", () => {
  const { request, stop } = registerTile(tile({ id: "test.late", key: "system.orders" }));
  assert.equal(stop.code, null);
  assert.match(request.error, /loaded/);
  assert.equal(entryOfKey(login("Late"), "system.orders").state, "soon");
});

// 4. Open, almost open and locked; a key without built content shows 'coming soon'.

test("for a new account: always open is open, Ascension I's tile almost open, later ones locked", () => {
  const player = login("Newcomer");
  assert.equal(tileOf(player, "test.bank").state, "open");
  const teleports = tileOf(player, "test.teleports");
  assert.equal(teleports.state, "almost");
  assert.deepEqual(missingOf(teleports), ascensionOf(1).climb.map((step) => step.id), "almost open names every step still missing");
  assert.deepEqual(teleports.missing.map((step) => step.text), ascensionOf(1).climb.map((step) => step.tekst_en));
  for (const id of ["test.boons", "test.vexa"]) {
    const locked = tileOf(player, id);
    assert.equal(locked.state, "locked");
    assert.deepEqual([...locked.missing], [], "a locked tile names its Ascension, not steps");
  }
  assert.equal(tileOf(player, "test.boons").ascension, 2);
  assert.equal(tileOf(player, "test.vexa").ascension, 3);
});

test("almost open names only the steps still missing", () => {
  const player = login("Halfway");
  count(player, "kills.total", 10);
  type(player, "asc flag tour-done");
  assert.deepEqual(missingOf(tileOf(player, "test.teleports")), ["asc1.modus", "asc1.smeden", "asc1.preset"]);
});

test("as Ascensions complete, a tile goes from locked to almost open to open", () => {
  const player = login("Riser");
  type(player, "asc set 1");
  assert.equal(tileOf(player, "test.teleports").state, "open");
  assert.equal(tileOf(player, "test.boons").state, "almost");
  assert.deepEqual(missingOf(tileOf(player, "test.boons")), ascensionOf(2).climb.map((step) => step.id));
  assert.equal(tileOf(player, "test.vexa").state, "locked");
  type(player, "asc set 2");
  assert.equal(tileOf(player, "test.boons").state, "open");
  assert.equal(tileOf(player, "test.vexa").state, "almost");
  type(player, "asc set 3");
  assert.equal(tileOf(player, "test.vexa").state, "open");
  assert.deepEqual([...tileOf(player, "test.vexa").missing], []);
});

test("a key without a tile shows 'coming soon', also when the key is open", () => {
  const player = login("Waiter");
  const field = entryOfKey(player, "slayer.field");
  assert.equal(field.state, "soon");
  assert.equal(field.id, null, "no tile, so no tile id");
  assert.equal(field.name, keyOf("slayer.field").naam_en);
  assert.equal(field.ascension, 1);
  type(player, "asc set 1");
  assert.equal(entryOfKey(player, "slayer.field").state, "soon", "open, but nothing is built yet");
});

test("the guide shows every key once, and every always-open tile", () => {
  const entries = tilesOf(login("Counter"));
  const keyed = entries.filter((each) => each.key !== null).map((each) => each.key);
  assert.deepEqual(keyed, design().unlocks.sleutels.map((key) => key.id), "every key of unlocks.json, once, in its order");
  assert.deepEqual(entries.filter((each) => each.key === null).map((each) => each.id), ["test.bank"]);
  assert.equal(entries.filter((each) => each.state === "soon").length, design().unlocks.sleutels.length - 3);
  assert.ok(Object.isFrozen(entries) && Object.isFrozen(entries[0]), "what the guide answers cannot be changed by the asker");
});

test("Tiles.tileErrors finds no mistake in a valid tile", () => {
  const keys = new Map(design().unlocks.sleutels.map((key) => [key.id, key]));
  const smallLocks = new Map(design().unlocks.kleine_sloten.map((lock) => [lock.id, lock]));
  assert.deepEqual(Tiles.tileErrors(tile({ id: "test.ok", key: "system.orders" }), { keys, smallLocks }), []);
  assert.deepEqual(Tiles.tileErrors(tile({ id: "test.ok-too", alwaysOpen: true, name: "Highgate" }), { keys, smallLocks }), []);
});

test("::asc info says how many tiles and Trails the guide has", () => {
  const player = login("Informed");
  type(player, "asc info");
  const keys = design().unlocks.sleutels.length;
  assert.ok(player.messages.includes(`Tiles: 4 (${keys - 3} keys coming soon). Trails: 1.`), player.messages.join(" | "));
});
