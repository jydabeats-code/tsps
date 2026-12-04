// Run after `yarn build`: node --test tests/ascendia-bonus.test.cjs
// R0-012: one function adds every bonus to damage and drop rate and applies the cap of 1,000%
// (content.json bonusplafond_procent). A part announces a source with an id, a name and a function;
// a temporary source has an end time on the real clock that survives logging out. The sum makes a
// player's hits on NPCs harder (TSPS's onCombatHitDamage) and an NPC kill's rare drops likelier
// (TSPS's npc-drops:chance), rare meaning rarer than content.json droprate_zeldzamer_dan. The sum
// never falls below 0%. ::asc bonus sets a test source; ::asc info shows every source and the sum.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test, before, beforeEach, afterEach } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { PlayerSave } = require("../dist/game/entity/impl/player/persistence/PlayerSave");
const { PlayerSession } = require("../dist/net/PlayerSession");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");
const { HitDamage } = require("../dist/game/content/combat/hit/HitDamage");
const { HitMask } = require("../dist/game/content/combat/hit/HitMask");
const JsonPersistence = require("../plugins/persistence/JsonPlayerPersistence.plugin");
const Drops = require("../plugins/npcs/NpcDrops.plugin");
const OrderedRewards = require("../plugins/npcs/OrderedRewards.NpcDrops");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const Bonus = require("../plugins/ascendia/core/Bonus.Ascendia");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");

const ASCENDIA_DIR = path.resolve(__dirname, "../plugins/ascendia");
const CORE_DIR = path.join(ASCENDIA_DIR, "core");
const BONUS_SOURCE = path.join(CORE_DIR, "Bonus.Ascendia.js");
const MINUTE = 60_000;
const THROW = Symbol("throw");

let core, codec, content, reader;
let online = [];
let next = 7300;
/** What the announced test sources give: player -> { [source id]: { damage, dropRate } }. */
const given = new Map();
/** The sources the test parts announce when every plugin has loaded. */
let announced = [];

/** A test source: its amount for a player is whatever `given` says, 0 otherwise. */
function source(id, name) {
  return {
    id,
    name,
    amount(player, kind) {
      const value = given.get(player)?.[id]?.[kind];
      if (value === THROW) throw new Error(`${id} broke`);
      return value ?? 0;
    },
  };
}

const PARTS = [source("test.gear", "Gear"), source("test.order", "Order Bond"), source("test.grimoire", "Huntsman's Grimoire")];

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  JsonPersistence.register({
    getSkillManager: () => require("../dist/game/content/skill/SkillManager").SkillManager,
    setPlayerPersistence: (backend) => {
      codec = backend;
    },
    log() {},
  });
  Ascendia.register(PluginManager.createApi("Ascendia"));
  Drops.register({ ...PluginManager.createApi("NpcDrops"), getItemOnGroundManager: () => null });
  // Later Ascendia parts, attached the way the README says: through custom events only.
  content = PluginManager.createApi("AscendiaTestContent");
  reader = PluginManager.createApi("AscendiaTestReader");
  content.onCustomEvent("ascendia:bonus-sources", (request) => request.sources.push(...announced));
  announced = [...PARTS];
  assert.equal(start().code, null, "the server starts with these sources");
});

beforeEach(() => {
  online = [];
});

const realNow = Date.now;
const realRandom = Math.random;
afterEach(() => {
  Date.now = realNow;
  Math.random = realRandom;
  announced = [...PARTS];
});

const design = () => DesignData.getDesign();

function login(username, rights = core.PlayerRights.OWNER) {
  const channel = { kind: "test", remoteAddress: "127.0.0.1", isOpen: () => true, send: () => true, close() {}, onData() {}, onError() {}, onClose() {} };
  const player = new Player(new PlayerSession(channel));
  player.setIndex(next++);
  player.setUsername(username);
  player.setRights(rights);
  const messages = [];
  player.sendMessage = (text) => messages.push(text);
  online.push(player);
  return Object.assign(player, { messages });
}

/** Log out and in again: the real PlayerSave and JSON codec round trip, the same as a restart reads. */
function relog(player) {
  const written = JSON.stringify(PlayerSave.fromPlayer(player), codec.replacer.bind(codec));
  const again = login(player.getUsername());
  codec.hydratePlayerSave(JSON.parse(written, codec.reviver.bind(codec))).applyToPlayer(again);
  return { again, written };
}

/** Runs fn with console.error caught; returns what it printed. */
function quietly(fn) {
  const error = console.error;
  const printed = [];
  console.error = (...args) => printed.push(args.join(" "));
  try {
    fn();
  } finally {
    console.error = error;
  }
  return printed.join("\n");
}

/** Runs fn with process.exit and console.error caught; returns the exit code and what was printed. */
function catchStop(fn) {
  const exit = process.exit;
  let code = null;
  process.exit = (value) => {
    code = value;
    throw new Error("stopped");
  };
  let printed;
  try {
    printed = quietly(() => {
      try {
        fn();
      } catch (stop) {
        if (code === null) throw stop;
      }
    });
  } finally {
    process.exit = exit;
  }
  return { code, printed };
}

/** Every plugin has loaded: the bonus function collects the announced sources. */
function start() {
  const info = console.info;
  console.info = () => {};
  try {
    return catchStop(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
  } finally {
    console.info = info;
  }
}

function give(player, amounts) {
  given.set(player, amounts);
}

/** What The Ledger, or any other part, reads: ascendia:bonus { player, kind }. */
function bonusOf(player, kind) {
  const request = { player, kind, percent: null, total: null, cap: null, sources: null, error: null };
  reader.emitCustomEvent("ascendia:bonus", request);
  return request;
}

function addTemporary(player, fields) {
  const request = { player, ...fields, added: false, error: null };
  content.emitCustomEvent("ascendia:bonus-temporary", request);
  return request;
}

function advance(player, minutes) {
  const event = { player, ms: minutes * MINUTE, handledBy: [] };
  PluginManager.emitCustomEvent("agent:advance-time", event);
  return event;
}

function type(player, text) {
  const info = console.info;
  console.info = () => {};
  try {
    CommandPacketListener.execute(player, text);
  } finally {
    console.info = info;
  }
}

const npc = (name = "Training dummy", id = 1) => ({ isNpc: () => true, isPlayer: () => false, getId: () => id, getDefinition: () => ({ getName: () => name }) });

/** One hitsplat of `amount` from attacker on target, through TSPS's combat hook; returns what it became. */
function hit(attacker, target, amount) {
  const damage = new HitDamage(amount, HitMask.RED);
  PluginManager.emitCombatHitDamage({ attacker, target, combatType: null, hit: {}, damage, accurate: amount > 0 });
  return damage.getDamage();
}

/** The chance rules an NPC kill's drops get: NpcDrops asks npc-drops:chance once per roll. */
function chanceRules(player, npcId, name = "Abyssal demon") {
  const request = { player, npc: npc(name, npcId), npcId, source: name, rules: [] };
  content.emitCustomEvent("npc-drops:chance", request);
  return request.rules;
}

/** An NPC id whose real drop table has an Abyssal whip as a separate roll (1 in 512), and that row. */
function whipDemon() {
  // NpcDrops reads its tables on first use; a description is a use that rolls nothing.
  content.emitCustomEvent("npc-drops:describe", { npcId: -1 });
  for (const [npcId, tables] of Drops.__internals.tablesByNpc) {
    const row = tables[0]?.entries?.find((entry) => entry.name === "Abyssal whip" && entry.separate_roll && !entry.roll_group);
    if (row) return { npcId, table: tables[0], row };
  }
  assert.fail("the drop data has an NPC with an Abyssal whip as a separate roll");
}

// 1. getBonus adds every announced source, for damage and for drop rate, and applies the cap.

test("the cap is the design data's bonusplafond_procent, and the sum of each kind stops at it", () => {
  const player = login("Capped");
  assert.equal(design().content.bonusplafond_procent, 1000, "the design's cap is 1,000%");
  give(player, { "test.gear": { damage: 600, dropRate: 400 }, "test.order": { damage: 700, dropRate: 500 } });
  assert.equal(Bonus.getBonus(player, "damage"), 1000, "600% + 700% is capped at 1,000%");
  assert.equal(Bonus.getBonus(player, "dropRate"), 900, "each kind has its own cap");
  const read = bonusOf(player, "damage");
  assert.equal(read.percent, 1000);
  assert.equal(read.total, 1300, "the sum before the cap is there too");
  assert.equal(read.cap, design().content.bonusplafond_procent);
});

test("getBonus adds every announced source, damage and drop rate each on its own", () => {
  const player = login("Adding");
  assert.equal(Bonus.getBonus(player, "damage"), 0, "no bonus without sources");
  give(player, { "test.gear": { damage: 30 }, "test.order": { damage: 12, dropRate: 12 } });
  assert.equal(Bonus.getBonus(player, "damage"), 42);
  assert.equal(Bonus.getBonus(player, "dropRate"), 12);
  assert.equal(bonusOf(player, "damage").percent, 42, "other parts read the same sum through ascendia:bonus");
  assert.equal(Bonus.getBonus(login("Other"), "damage"), 0, "a source's amount is per player");
});

test("a source that takes bonus away lowers the sum, and the sum never falls below 0%", () => {
  const player = login("Grimoire");
  give(player, { "test.grimoire": { damage: 250, dropRate: -25 }, "test.gear": { dropRate: 10 } });
  assert.equal(Bonus.getBonus(player, "dropRate"), 0, "-25% + 10% is not below 0%");
  assert.equal(bonusOf(player, "dropRate").total, -15, "the sum itself is told as it is");
  give(player, { "test.grimoire": { damage: 250, dropRate: -25 }, "test.gear": { dropRate: 100 } });
  assert.equal(Bonus.getBonus(player, "dropRate"), 75);
  assert.equal(Bonus.getBonus(player, "damage"), 250);
});

test("a source whose function breaks or gives no number counts 0%, and is logged once", () => {
  const player = login("Broken");
  give(player, { "test.gear": { damage: THROW }, "test.order": { damage: 40, dropRate: "lots" } });
  let sum;
  const printed = quietly(() => (sum = Bonus.getBonus(player, "damage")));
  assert.equal(sum, 40);
  assert.match(printed, /\[ascendia\][\s\S]*test\.gear/);
  assert.equal(quietly(() => Bonus.getBonus(player, "damage")), "", "the same broken source is logged only once");
  const nonNumber = quietly(() => (sum = Bonus.getBonus(player, "dropRate")));
  assert.equal(sum, 0);
  assert.match(nonNumber, /test\.order/);
});

test("an unknown kind is an error, not a bonus", () => {
  const player = login("Kinds");
  assert.deepEqual(Bonus.KINDS, ["damage", "dropRate"]);
  const read = bonusOf(player, "speed");
  assert.equal(read.percent, null);
  assert.match(read.error, /speed/);
  assert.throws(() => Bonus.getBonus(player, "speed"), /speed/);
});

// 2. A source announces itself with an id, a name and a function; two with the same id is a mistake.

test("two sources with the same id stop the start with a readable message", () => {
  announced = [...PARTS, { id: "test.gear", name: "Gear again", amount: () => 0 }];
  const { code, printed } = start();
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\][\s\S]*test\.gear[\s\S]*twice/);
  announced = [...PARTS];
  assert.equal(start().code, null, "without the second one the server starts");
});

const BROKEN_SOURCES = [
  ["a source without an id", { name: "Nameless", amount: () => 0 }, /id/],
  ["an id that is not lowercase words joined by dots", { id: "Test Gear", name: "Gear", amount: () => 0 }, /Test Gear/],
  ["a source without a name", { id: "test.unnamed", amount: () => 0 }, /test\.unnamed[\s\S]*name/],
  ["a source without a function", { id: "test.still", name: "Still", amount: 5 }, /test\.still[\s\S]*function/],
  ["something that is not a source", "test.text", /not a source/],
];

for (const [what, broken, named] of BROKEN_SOURCES) {
  test(`a mistake in an announced source is found: ${what}`, () => {
    const errors = Bonus.validateSources([...PARTS, broken]);
    assert.ok(errors.length > 0, "the mistake is reported");
    assert.ok(errors.some((error) => named.test(error)), `a message says what is wrong: ${errors.join(" | ")}`);
    announced = [...PARTS, broken];
    assert.equal(start().code, 1, "and it stops the start");
  });
}

test("the real sources and design data load without stopping the start", () => {
  assert.deepEqual(Bonus.validateSources(PARTS), []);
  assert.equal(start().code, null);
});

test("a cap or rare-drop limit in content.json that the bonus function cannot read stops the start", () => {
  for (const [field, value] of [["bonusplafond_procent", "a lot"], ["bonusplafond_procent", 0], ["droprate_zeldzamer_dan", "1 in 10"], ["droprate_zeldzamer_dan", "3/2"], ["droprate_zeldzamer_dan", undefined]]) {
    const broken = structuredClone(design());
    broken.content[field] = value;
    const { code, printed } = catchStop(() => Bonus.loadLimits(broken));
    assert.equal(code, 1, `${field} ${String(value)} stops the start`);
    assert.match(printed, new RegExp(field));
  }
  assert.equal(catchStop(() => Bonus.loadLimits(design())).code, null, "the real design data loads");
});

// 3. Temporary sources have an end time on the real clock that survives logging out.

test("a temporary source counts until its end time, and then no more", () => {
  const player = login("Wheel");
  const before = Date.now();
  const added = addTemporary(player, { id: "test.wheel", name: "Wheel of Stars", amounts: { damage: 100, dropRate: 200 }, minutes: 15 });
  assert.equal(added.added, true, added.error);
  assert.equal(Bonus.getBonus(player, "damage"), 100);
  assert.equal(Bonus.getBonus(player, "dropRate"), 200);
  const [wheel] = bonusOf(player, "damage").sources;
  assert.ok(wheel.endsAt >= before + 15 * MINUTE && wheel.endsAt <= Date.now() + 15 * MINUTE, "the end time is 15 minutes from now");
  Date.now = () => wheel.endsAt - 1;
  assert.equal(Bonus.getBonus(player, "damage"), 100, "still there a moment before its end");
  Date.now = () => wheel.endsAt;
  assert.equal(Bonus.getBonus(player, "damage"), 0, "gone at its end time");
  assert.equal(Bonus.getBonus(player, "dropRate"), 0);
});

test("a temporary source survives a relog with the same end time, and the clock runs while logged out", () => {
  const player = login("Relogger");
  addTemporary(player, { id: "test.halo", name: "Halo", amounts: { dropRate: 50 }, minutes: 30 });
  const endsAt = bonusOf(player, "dropRate").sources[0].endsAt;
  const { again, written } = relog(player);
  assert.match(written, /"ascendia-bonus:temporary"/, "the save file holds the temporary source");
  assert.ok(written.includes(String(endsAt)), "it is saved with its end time, not with the minutes left");
  assert.equal(Bonus.getBonus(again, "dropRate"), 50, "back after the relog");
  assert.equal(bonusOf(again, "dropRate").sources[0].endsAt, endsAt, "with the same end time");
  Date.now = () => endsAt + MINUTE;
  const { again: later } = relog(again);
  assert.equal(Bonus.getBonus(later, "dropRate"), 0, "logged out past the end time: the bonus has run out");
});

test("the same id again replaces a temporary source, with the new end time", () => {
  const player = login("Again");
  addTemporary(player, { id: "test.halo", name: "Halo", amounts: { damage: 50 }, minutes: 10 });
  addTemporary(player, { id: "test.halo", name: "Halo", amounts: { damage: 80 }, minutes: 30 });
  const read = bonusOf(player, "damage");
  assert.equal(read.percent, 80);
  assert.equal(read.sources.length, 1);
  assert.ok(read.sources[0].endsAt > Date.now() + 29 * MINUTE);
});

test("advance_time moves a temporary source's end time closer, as the agent tools expect", () => {
  const player = login("Skipper");
  addTemporary(player, { id: "test.wheel", name: "Wheel of Stars", amounts: { damage: 100 }, minutes: 15 });
  const event = advance(player, 14);
  assert.ok(event.handledBy.length > 0, "the bonus function says it moved");
  assert.equal(Bonus.getBonus(player, "damage"), 100, "one minute left");
  advance(player, 2);
  assert.equal(Bonus.getBonus(player, "damage"), 0, "past its end");
  assert.deepEqual(bonusOf(player, "damage").sources, []);
});

const BROKEN_TEMPORARY = [
  ["no player", { player: null }],
  ["an id that a part announced", { id: "test.gear" }],
  ["an id that is not lowercase words joined by dots", { id: "Wheel" }],
  ["no name", { name: "" }],
  ["no known kind", { amounts: { speed: 10 } }],
  ["no amounts", { amounts: {} }],
  ["a percent that is no number", { amounts: { damage: "10" } }],
  ["minutes that are not above 0", { minutes: 0 }],
  ["no minutes", { minutes: undefined }],
];

for (const [what, wrong] of BROKEN_TEMPORARY) {
  test(`a temporary source is refused and logged: ${what}`, () => {
    const player = login("Refused");
    let request;
    const printed = quietly(() => (request = addTemporary(player, { player, id: "test.wheel", name: "Wheel of Stars", amounts: { damage: 100 }, minutes: 15, ...wrong })));
    assert.equal(request.added, false);
    assert.ok(request.error, "error says why");
    assert.match(printed, /\[ascendia\]/);
    assert.equal(Bonus.getBonus(player, "damage"), 0, "nothing was added");
  });
}

test("an account without temporary bonuses saves none", () => {
  const player = login("Fresh");
  PlayerSave.applyAttributeDefaults(player);
  const { written } = relog(player);
  assert.doesNotMatch(written, /ascendia-bonus:/, "the start value is not written");
});

// 4. The sum reaches the damage roll and drop rolls through hooks TSPS already has.

test("a player's hit on an NPC is made larger by the damage bonus, rounded down", () => {
  const player = login("Hitter");
  const dummy = npc();
  assert.equal(hit(player, dummy, 10), 10, "no bonus: the hit as rolled");
  give(player, { "test.gear": { damage: 50 } });
  assert.equal(hit(player, dummy, 10), 15, "50% more");
  give(player, { "test.gear": { damage: 33 } });
  assert.equal(hit(player, dummy, 10), 13, "13.3 is rounded down, as TSPS rounds scaled hits");
  give(player, { "test.gear": { damage: 600 }, "test.order": { damage: 700 } });
  assert.equal(hit(player, dummy, 10), 110, "at most the cap: 10 x (1 + 1000%)");
  assert.equal(hit(player, dummy, 0), 0, "a miss stays a miss");
});

test("a hit on a player, and a hit an NPC lands, get no damage bonus", () => {
  const player = login("Duelist");
  const other = login("Target");
  give(player, { "test.gear": { damage: 100 } });
  give(other, { "test.gear": { damage: 100 } });
  assert.equal(hit(player, other, 10), 10, "player on player");
  assert.equal(hit(npc(), player, 10), 10, "NPC on player");
});

test("the rare-drop limit is the design data's droprate_zeldzamer_dan", () => {
  const [over, under] = design().content.droprate_zeldzamer_dan.split("/").map(Number);
  assert.equal(Bonus.rareLimit(), over / under);
  assert.equal(design().content.droprate_zeldzamer_dan, "1/100");
});

test("only drops rarer than the limit count as rare, and a name only when every row of it is", () => {
  const table = {
    main_max_roll: 128,
    entries: [
      { name: "Bones", always: true, quantity: [1, 1] },
      { name: "Coins", weight: 100, out_of: 128 },
      { name: "Rune scimitar", weight: 1, out_of: 11 },
      { name: "Rune platebody", weight: 1, out_of: 10 },
      { name: "Law rune", weight: 1, out_of: 64 },
      { name: "Law rune", weight: 30, out_of: 128 },
      { name: "Nothing", nothing: true, weight: 1, out_of: 128 },
      { shared_table: "rareDrop", name: "Rare drop table", weight: 1, out_of: 128 },
      { name: "Whip", weight: 1, out_of: 512, separate_roll: true },
      { name: "Sigil", weight: 1, out_of: 1, pre_roll: true, roll_group: "sigils", group_access_weight: 1, group_access_out_of: 585 },
      { name: "Shard", weight: 5, out_of: 8, pre_roll: true, roll_group: "shards", group_access_weight: 1, group_access_out_of: 2 },
    ],
    tertiary: [
      { name: "Clue scroll (hard)", weight: 1, out_of: 128 },
      { name: "Ensouled head", weight: 1, out_of: 5 },
    ],
    tertiary_groups: [{ type: "exclusive", entries: [{ name: "Pet", weight: 1, out_of: 3000 }] }],
    reward_chain: {
      stages: [
        { key: "uniques", weight: 1, out_of: 200, main_max_roll: 4, entries: [{ name: "Axe piece", weight: 3 }, { name: "Ring", weight: 1 }] },
        { key: "supplies", weight: 9, out_of: 10, main_max_roll: 1, entries: [{ name: "Shark", weight: 1 }] },
      ],
    },
  };
  const rare = Bonus.rareNames(table, 1 / 10);
  for (const name of ["Rune scimitar", "Whip", "Sigil", "Clue scroll (hard)", "Pet", "Axe piece", "Ring"]) {
    assert.ok(rare.has(name), `${name} is rare`);
  }
  // A reward chain's stage never counts, only its rows: NpcDrops scales a stage by both.
  for (const name of ["Bones", "Coins", "Rune platebody", "Law rune", "Nothing", "Rare drop table", "Shard", "Ensouled head", "uniques", "supplies", "Shark"]) {
    assert.ok(!rare.has(name), `${name} is not rare`);
  }
});

test("an NPC kill's drop rolls get a chance rule from the drop-rate bonus, for its rare drops only", () => {
  const { npcId, table } = whipDemon();
  const player = login("Looter");
  assert.deepEqual(chanceRules(player, npcId), [], "no drop rate: no rule");
  give(player, { "test.gear": { dropRate: 100 } });
  const rules = chanceRules(player, npcId);
  assert.equal(rules.length, 1);
  assert.equal(rules[0].multiplier, 2, "100% drop rate: twice as likely");
  assert.equal(rules[0].pattern.test("Abyssal whip"), true, "the 1-in-512 whip is rare");
  const common = table.entries.find((entry) => entry.name && !entry.always && entry.weight / entry.out_of >= Bonus.rareLimit() && table.entries.filter((each) => each.name === entry.name).length === 1);
  assert.ok(common, "the table has a drop that is not rare");
  assert.equal(rules[0].pattern.test(common.name), false, `${common.name} (${common.weight}/${common.out_of}) is not rare`);
  give(player, { "test.grimoire": { dropRate: -25 } });
  assert.deepEqual(chanceRules(player, npcId), [], "a sum below 0% makes nothing rarer");
});

test("with drop rate, an NPC kill rolls its rare drop more often", () => {
  const { npcId, row } = whipDemon();
  const player = login("Lucky");
  const roll = () => {
    // 1.5 in 512: a miss at the whip's own 1 in 512, a hit when it is twice as likely.
    Math.random = () => 1.5 / 512;
    const demon = { getId: () => npcId, getDefinition: () => ({ getName: () => "Abyssal demon" }) };
    return Drops.__internals.rollTable({ entries: [row] }, player, demon, {}).map((drop) => drop.itemId);
  };
  assert.deepEqual(roll(), [], "without drop rate the whip does not drop");
  give(player, { "test.gear": { dropRate: 100 } });
  assert.deepEqual(roll(), [row.item_id], "with 100% drop rate it does");
});

test("a rare stage of a reward chain is made likelier once, not twice", () => {
  // The Forgotten Four's ice quartz: a stage of 1 in 200 with one row. NpcDrops multiplies a stage's
  // chance by the rules on the stage and by those on its rows, so the bonus must sit on one of them.
  content.emitCustomEvent("npc-drops:describe", { npcId: -1 });
  let boss = null;
  for (const [npcId, tables] of Drops.__internals.tablesByNpc) {
    const stage = tables[0]?.reward_chain?.stages?.find((each) => each.key === "quartz");
    if (stage) boss = { npcId, table: tables[0], stage };
  }
  assert.ok(boss, "the drop data has an NPC whose reward chain has the ice quartz stage");
  assert.ok(boss.stage.weight / boss.stage.out_of < Bonus.rareLimit(), "the stage is rare");
  const player = login("Quartz");
  /** The multiplier NpcDrops gives the stage's chance on one kill, read where it hands it to the chain. */
  const stageMultiplier = () => {
    const select = OrderedRewards.select;
    let seen = null;
    OrderedRewards.select = (table, who, api, random, multiplier) => {
      seen = multiplier(boss.stage, boss.stage);
      return { entry: null };
    };
    try {
      const body = { getId: () => boss.npcId, getDefinition: () => ({ getName: () => "Forgotten Four" }) };
      Drops.__internals.rollTable({ reward_chain: boss.table.reward_chain }, player, body, {});
    } finally {
      OrderedRewards.select = select;
    }
    return seen;
  };
  const without = stageMultiplier();
  assert.ok(without > 0, "the stage has a chance without drop rate");
  give(player, { "test.gear": { dropRate: 100 } });
  assert.equal(stageMultiplier() / without, 2, "100% drop rate: twice as likely, not four times");
});

// 5. The sources and their amounts per player can be read, for The Ledger.

test("ascendia:bonus gives every source with its amount and end time, for The Ledger", () => {
  const player = login("Ledger");
  give(player, { "test.gear": { damage: 30 }, "test.order": { dropRate: 12 } });
  addTemporary(player, { id: "test.halo", name: "Halo", amounts: { damage: 25 }, minutes: 60 });
  const read = bonusOf(player, "damage");
  assert.equal(read.error, null);
  assert.equal(read.percent, 55);
  assert.deepEqual(
    read.sources.map(({ id, name, percent }) => ({ id, name, percent })),
    [
      { id: "test.gear", name: "Gear", percent: 30 },
      { id: "test.halo", name: "Halo", percent: 25 },
    ],
    "a source that gives nothing of this kind is left out",
  );
  assert.equal(read.sources[0].endsAt, null, "an announced source has no end time");
  assert.ok(read.sources[1].endsAt > Date.now(), "a temporary one has");
  assert.ok(Object.isFrozen(read.sources) && read.sources.every(Object.isFrozen), "a reader gets a copy it cannot change");
});

// 6. ::asc bonus sets a temporary test source; ::asc info shows every source and the sum.

test("::asc bonus damage 50 10 turns on a test source for 10 minutes; ::asc info shows it and the sum", () => {
  const owner = login("Tester");
  type(owner, "asc bonus damage 50 10");
  assert.equal(Bonus.getBonus(owner, "damage"), 50);
  assert.deepEqual(owner.messages, ["Test bonus: damage 50% for 10 minutes. The damage bonus is now 50%."]);
  const [test] = bonusOf(owner, "damage").sources;
  assert.ok(test.endsAt > Date.now() + 9 * MINUTE && test.endsAt <= Date.now() + 10 * MINUTE);
  owner.messages.length = 0;
  type(owner, "asc info");
  assert.ok(owner.messages.includes("Damage bonus: 50% (sum 50%, cap 1000%)"), owner.messages.join(" | "));
  assert.ok(owner.messages.includes("Damage sources: Test bonus 50% (10 min left)"), owner.messages.join(" | "));
  assert.ok(owner.messages.includes("Drop rate bonus: 0% (no sources)"), owner.messages.join(" | "));
});

test("::asc bonus dropRate takes the kind in any case, keeps the damage test source, and 0 removes it", () => {
  const owner = login("Dropper");
  type(owner, "asc bonus damage 20 5");
  type(owner, "asc bonus DROPRATE 300 60");
  assert.equal(Bonus.getBonus(owner, "dropRate"), 300);
  assert.equal(Bonus.getBonus(owner, "damage"), 20, "each kind has its own test source");
  owner.messages.length = 0;
  type(owner, "asc bonus dropRate 0");
  assert.equal(Bonus.getBonus(owner, "dropRate"), 0);
  assert.deepEqual(owner.messages, ["Test bonus: drop rate removed. The drop rate bonus is now 0%."]);
  assert.equal(Bonus.getBonus(owner, "damage"), 20);
});

test("::asc info shows the sum with every source, capped, over lines that fit the chatbox", () => {
  const owner = login("Shower");
  give(owner, { "test.gear": { damage: 600 }, "test.order": { damage: 700 }, "test.grimoire": { damage: 5 } });
  type(owner, "asc bonus damage 50 10");
  owner.messages.length = 0;
  type(owner, "asc info");
  const lines = owner.messages.filter((line) => line.startsWith("Damage"));
  assert.equal(lines[0], "Damage bonus: 1000% (sum 1355%, cap 1000%)");
  const all = lines.join(" ");
  for (const shown of ["Gear 600%", "Order Bond 700%", "Huntsman's Grimoire 5%", "Test bonus 50% (10 min left)"]) assert.ok(all.includes(shown), `shows ${shown}`);
  assert.ok(lines.length > 2, "the sources take more than one line");
  for (const line of owner.messages.filter((each) => /^(Damage|Drop rate) /.test(each))) assert.ok(line.length <= 80, `fits the chatbox: ${line}`);
});

test("::asc bonus with wrong words says how to use it and changes nothing", () => {
  const owner = login("Typo");
  for (const text of ["asc bonus speed 50 10", "asc bonus damage fifty 10", "asc bonus damage 50", "asc bonus damage 50 0", "asc bonus damage 50 ten", "asc bonus damage", "asc bonus"]) {
    owner.messages.length = 0;
    type(owner, text);
    assert.equal(owner.messages.length, 1, text);
    assert.match(owner.messages[0], /::asc bonus <damage\|dropRate> <percent> <minutes>/, text);
  }
  assert.equal(Bonus.getBonus(owner, "damage"), 0);
});

test("::asc lists bonus as a subcommand", () => {
  const owner = login("Lister");
  type(owner, "asc");
  assert.match(owner.messages.join("\n"), /\bbonus\b/);
});

// 8. Saved per player under a named attribute, by TSPS's rules.

test("the attribute follows TSPS's rules: kebab-case, namespaced, declared once and saved with a start value", () => {
  const source = fs.readFileSync(BONUS_SOURCE, "utf8");
  assert.match(Bonus.TEMPORARY_ATTRIBUTE, /^ascendia-bonus:[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(source.match(/const TEMPORARY_ATTRIBUTE = "/g)?.length, 1, "declared once");
  assert.match(source, /persistAttribute\(TEMPORARY_ATTRIBUTE, \[\]\)/, "saved with start value []");
  assert.equal((source.match(/"ascendia-bonus:/g) ?? []).length, 1, "the key is typed only in its constant");
});

test("only the bonus function keeps the temporary sources: no other Ascendia file names the attribute", () => {
  const files = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return files(full);
      return /\.(c?js)$/.test(entry.name) ? [full] : [];
    });
  for (const file of files(ASCENDIA_DIR).filter((each) => each !== BONUS_SOURCE)) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /ascendia-bonus:|TEMPORARY_ATTRIBUTE/, `${path.relative(ASCENDIA_DIR, file)} names the bonus attribute`);
  }
});

// 9. Other parts use it through a described API: custom events, named in the README.

test("the core attaches the bonus function, and core/README.md describes its events and attribute", () => {
  assert.match(fs.readFileSync(path.join(CORE_DIR, "Ascendia.plugin.js"), "utf8"), /require\("\.\/Bonus\.Ascendia"\)\.register\(api\)/);
  const readme = fs.readFileSync(path.join(CORE_DIR, "README.md"), "utf8");
  for (const needed of ["Bonus.Ascendia.js", "ascendia:bonus", "ascendia:bonus-sources", "ascendia:bonus-temporary", "ascendia-bonus:temporary", "bonusplafond_procent", "droprate_zeldzamer_dan", "npc-drops:chance", "onCombatHitDamage"]) {
    assert.ok(readme.includes(needed), `README names ${needed}`);
  }
});
