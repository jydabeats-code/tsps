// Run after `yarn build`: node --test tests/ascendia-counters.test.cjs
// R0-008: one module keeps an account's counters under fixed names. The names are one list; a name
// the design data uses that is not on it stops the start. Content reports through custom events and
// only this module counts. A counter only goes up; a stand may fall and keeps its highest. Counters
// are saved and survive a relog and a restart. ::asc counter sets one for tests; ::asc info shows them.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test, before, beforeEach } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { PlayerSave } = require("../dist/game/entity/impl/player/persistence/PlayerSave");
const { PlayerSession } = require("../dist/net/PlayerSession");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");
const JsonPersistence = require("../plugins/persistence/JsonPlayerPersistence.plugin");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const Counters = require("../plugins/ascendia/core/Counters.Ascendia");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");

const ASCENDIA_DIR = path.resolve(__dirname, "../plugins/ascendia");
const CORE_DIR = path.join(ASCENDIA_DIR, "core");
const DESIGN_DIR = path.join(ASCENDIA_DIR, "data/design");
const LIST_FILE = path.join(CORE_DIR, "data/counters.json");
const COUNTERS_SOURCE = path.join(CORE_DIR, "Counters.Ascendia.js");

let core, codec, content, reader;
let online = [];
let next = 7100;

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
  // Later Ascendia parts, attached the way the README says: through custom events only.
  content = PluginManager.createApi("AscendiaTestContent");
  reader = PluginManager.createApi("AscendiaTestReader");
});

beforeEach(() => {
  online = [];
});

const freshList = () => JSON.parse(fs.readFileSync(LIST_FILE, "utf8"));
const freshDesign = () => DesignData.readDesign(DESIGN_DIR);

const climbSteps = (design) => design.ascensions.ascensions.flatMap((ascension) => ascension.climb);
const stepOfType = (design, type) => {
  const step = climbSteps(design).find((each) => each.type === type);
  assert.ok(step, `the design data has a ${type} step`);
  return step;
};
/** The first Climb step of this type that names one of these keys. */
const stepNaming = (design, type, keys) => {
  const step = climbSteps(design).find((each) => each.type === type && [each.boss, ...(each.een_van ?? [])].some((key) => keys.includes(key)));
  assert.ok(step, `the design data has a ${type} step naming one of ${keys.join(", ")}`);
  return step;
};

/** Every counter name the design data uses: Climb steps and small-lock requirements of type "counter". */
function namedInDesign(design) {
  const steps = design.ascensions.ascensions.flatMap((ascension) => ascension.climb);
  const required = design.unlocks.kleine_sloten.map((lock) => lock.vereist).filter(Boolean);
  return [...steps, ...required].filter((step) => step.type === "counter").map((step) => step.teller);
}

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

function count(player, counter, by) {
  const request = { player, counter, by, counted: false, error: null };
  content.emitCustomEvent("ascendia:count", request);
  return request;
}

function setStand(player, counter, value) {
  const request = { player, counter, value, set: false, error: null };
  content.emitCustomEvent("ascendia:stand", request);
  return request;
}

function countersOf(player) {
  const request = { player, counters: null, highest: null };
  reader.emitCustomEvent("ascendia:counters", request);
  return request;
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

// 1. One list with fixed names; a name the design data uses that is not on it stops the start.

test("the list holds every counter the design data names, and the names made from content", () => {
  const design = freshDesign();
  assert.deepEqual(Counters.validateCounters(freshList(), design), []);
  const names = Counters.counterNames();
  for (const name of namedInDesign(design)) assert.ok(names.includes(name), `the list has ${name}`);
  for (const boss of [...design.content.bosses, ...design.content.echo_lords]) {
    assert.ok(names.includes(`boss.${boss.key}`), `the list has boss.${boss.key}`);
  }
  for (const raid of design.content.raids) {
    for (const mode of raid.standen) assert.ok(names.includes(`raid.${raid.key}.${mode}`), `the list has raid.${raid.key}.${mode}`);
  }
  assert.ok(names.includes("kills.total"));
  assert.ok(!names.includes("slayer.streak"), "a stand is not a counter");
  assert.deepEqual(Counters.standNames(), ["slayer.streak"], "the Slayer streak is marked as a stand");
});

// Each row breaks one thing in a copy of the real list or design data; a message must name it.
const BROKEN = [
  [
    "a Climb step names a counter that is not on the list",
    (list, design) => (design.ascensions.ascensions.flatMap((a) => a.climb).find((step) => step.type === "counter").teller = "no.such_counter"),
    () => "no.such_counter",
  ],
  [
    "a small lock names a counter that is not on the list",
    (list, design) => (design.unlocks.kleine_sloten.find((lock) => lock.vereist?.type === "counter").vereist.teller = "grimoire.pages.tier9"),
    () => "grimoire.pages.tier9",
  ],
  ["a name on the list twice", (list) => list.tellers.push(list.tellers[0]), (list) => [list.tellers[0], "twice"]],
  ["a stand that is also a counter", (list) => list.standen.push(list.tellers[0]), (list) => [list.tellers[0], "twice"]],
  ["a name made twice from content", (list, design) => (design.content.echo_lords[0].key = design.content.bosses[0].key), (list, design) => [`boss.${design.content.bosses[0].key}`, "twice"]],
  ["a name that is not lowercase words with dots", (list) => list.tellers.push("Kills Total"), () => "Kills Total"],
  ["a pattern from a content list that does not exist", (list) => list.per_content[0].uit.push("dragons"), () => "dragons"],
  ["a pattern with an unknown placeholder", (list) => (list.per_content[0].patroon = "boss.<naam>"), () => "<naam>"],
  [
    "kills.total, which every NPC killed counts for, is not on the list",
    (list, design) => {
      list.tellers = list.tellers.filter((name) => name !== "kills.total");
      // No step reads it either, so only the module's own need for it can report it.
      for (const step of climbSteps(design)) if (step.teller === "kills.total") step.teller = "forge.total";
    },
    () => ["kills.total", "NPC"],
  ],
  // Steps of other types read counters too: a boss kill, a raid clear, the Slayer streak.
  [
    "a boss_kill step whose boss has no counter",
    (list) => (list.per_content.find((entry) => entry.patroon.startsWith("boss.")).uit = ["bosses"]),
    (list, design) => [stepNaming(design, "boss_kill", design.content.echo_lords.map((lord) => lord.key)).id, "boss.echo_"],
  ],
  [
    "a raid_clear step whose raid mode has no counter",
    (list) => (list.per_content = list.per_content.filter((entry) => !entry.patroon.startsWith("raid."))),
    (list, design) => {
      const step = design.ascensions.ascensions.flatMap((a) => a.climb).find((each) => each.type === "raid_clear" && each.stand);
      return [step.id, `raid.${(step.een_van ?? [step.raid])[0]}.${step.stand}`];
    },
  ],
  ["the Slayer streak is not on the list", (list) => (list.standen = []), (list, design) => [stepOfType(design, "slayer_streak").id, "slayer.streak"]],
  [
    "the Slayer streak is a counter, not a stand",
    (list) => {
      list.standen = [];
      list.tellers.push("slayer.streak");
    },
    () => ["slayer.streak", "stand"],
  ],
];

for (const [what, breakIt, named] of BROKEN) {
  test(`a mistake in the counter names is found: ${what}`, () => {
    const list = freshList();
    const design = freshDesign();
    const names = [named(list, design)].flat().map(String);
    breakIt(list, design);
    const errors = Counters.validateCounters(list, design);
    assert.ok(errors.length > 0, "the mistake is reported");
    assert.ok(errors.some((error) => names.every((name) => error.includes(name))), `a message names ${names.join(" and ")}: ${errors.join(" | ")}`);
  });
}

test("a counter name the design data uses but the list lacks stops the start with a readable message", () => {
  const design = freshDesign();
  design.ascensions.ascensions[0].climb.find((step) => step.type === "counter").teller = "no.such_counter";
  const { code, printed } = catchStop(() => Counters.loadCounters(freshList(), design));
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\]/);
  assert.match(printed, /no\.such_counter/);
});

test("the real list and design data load without stopping the start", () => {
  const { code } = catchStop(() => Counters.loadCounters(freshList(), DesignData.getDesign()));
  assert.equal(code, null);
});

test("without design data the counter names cannot be checked, and the start stops", () => {
  const { code, printed } = catchStop(() => Counters.loadCounters(freshList(), null));
  assert.equal(code, 1);
  assert.match(printed, /\[ascendia\][\s\S]*design data/);
});

test("once every plugin has loaded, each part says which counters it reports; a name not on the list stops the start", () => {
  const handlers = {};
  const reported = [];
  const fakeApi = {
    persistAttribute() {},
    onNpcDeath() {},
    onCustomEvent: (name, handler) => (handlers[name] = handler),
    emitCustomEvent: (name, request) => {
      if (name === "ascendia:counter-names") request.names.push(...reported);
    },
  };
  const info = console.info;
  console.info = () => {};
  try {
    Counters.register(fakeApi);
  } finally {
    console.info = info;
  }
  assert.equal(typeof handlers["plugins:loaded"], "function", "hooked on plugins:loaded");
  reported.push("forge.total", "boss.vexa", "slayer.streak");
  assert.equal(catchStop(() => handlers["plugins:loaded"]({})).code, null, "names on the list pass");
  reported.push("forge.totl");
  const { code, printed } = catchStop(() => handlers["plugins:loaded"]({}));
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\][\s\S]*forge\.totl/);
});

// 2. Content reports through custom events; only this module counts.

test("content counts through ascendia:count, and another part reads through ascendia:counters", () => {
  const player = login("Counting");
  assert.equal(countersOf(player).counters["forge.total"], 0, "a counter starts at 0");
  assert.equal(count(player, "forge.total").counted, true, "by 1 when no amount is given");
  assert.equal(count(player, "forge.total", 3).counted, true);
  assert.equal(count(player, "boss.vexa", 1).counted, true);
  const { counters } = countersOf(player);
  assert.equal(counters["forge.total"], 4);
  assert.equal(counters["boss.vexa"], 1);
  assert.equal(counters["boss.shardback"], 0, "every name on the list is there, 0 when never counted");
  assert.ok(Object.isFrozen(counters), "a reader gets a copy it cannot change");
});

test("an unknown counter name counts nothing and is logged as an error", () => {
  const player = login("Unknown");
  let request;
  const printed = quietly(() => (request = count(player, "no.such_counter", 1)));
  assert.equal(request.counted, false);
  assert.match(request.error, /no\.such_counter/);
  assert.match(printed, /\[ascendia\][\s\S]*no\.such_counter/);
  assert.equal(countersOf(player).counters["no.such_counter"], undefined);
});

test("a monster killed counts for kills.total, for the player who gets the kill", () => {
  const killer = login("Killer");
  const helper = login("Helper");
  const location = { x: 3222, y: 3218, z: 0 };
  PluginManager.emitNpcDeath({ killer, damagers: [killer, helper], lastDamager: helper, npc: {}, npcId: 1, location });
  PluginManager.emitNpcDeath({ killer, damagers: [killer], lastDamager: killer, npc: {}, npcId: 2, location });
  PluginManager.emitNpcDeath({ killer: null, damagers: [], npc: {}, npcId: 3, location });
  assert.equal(countersOf(killer).counters["kills.total"], 2);
  assert.equal(countersOf(helper).counters["kills.total"], 0);
});

test("only this module writes the counters: no other Ascendia file names their attributes", () => {
  const files = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return files(full);
      return /\.(c?js)$/.test(entry.name) ? [full] : [];
    });
  for (const file of files(ASCENDIA_DIR).filter((each) => each !== COUNTERS_SOURCE)) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /ascendia-counters:/, `${path.relative(ASCENDIA_DIR, file)} names the counters' attributes`);
    assert.doesNotMatch(source, /COUNTERS_ATTRIBUTE|HIGHEST_ATTRIBUTE/, `${path.relative(ASCENDIA_DIR, file)} uses the counters' attributes`);
  }
});

// 3. A counter only goes up; stands that can fall are marked apart and keep their highest.

test("a counter only goes up: no amount but a whole number above 0 counts", () => {
  const player = login("Upward");
  count(player, "kills.total", 5);
  for (const by of [0, -1, 1.5, "2", Number.NaN, Infinity]) {
    let request;
    quietly(() => (request = count(player, "kills.total", by)));
    assert.equal(request.counted, false, `by ${String(by)} is refused`);
    assert.ok(request.error, `by ${String(by)} says why`);
  }
  assert.equal(countersOf(player).counters["kills.total"], 5);
});

test("a stand can fall and keeps the highest it ever reached", () => {
  const player = login("Streak");
  assert.equal(setStand(player, "slayer.streak", 7).set, true);
  assert.equal(setStand(player, "slayer.streak", 3).set, true);
  let read = countersOf(player);
  assert.equal(read.counters["slayer.streak"], 3, "the stand fell");
  assert.equal(read.highest["slayer.streak"], 7, "the highest stays");
  setStand(player, "slayer.streak", 10);
  read = countersOf(player);
  assert.equal(read.highest["slayer.streak"], 10, "a new highest");
  assert.ok(Object.isFrozen(read.highest));
});

test("a counter cannot be set as a stand, a stand cannot be counted, and a stand is a whole number of 0 or more", () => {
  const player = login("Kinds");
  let request;
  quietly(() => (request = setStand(player, "kills.total", 0)));
  assert.equal(request.set, false, "kills.total is a counter, not a stand");
  assert.match(request.error, /kills\.total/);
  quietly(() => (request = count(player, "slayer.streak", 1)));
  assert.equal(request.counted, false, "slayer.streak is a stand, not a counter");
  assert.match(request.error, /slayer\.streak/);
  for (const value of [-1, 2.5, "3"]) {
    quietly(() => (request = setStand(player, "slayer.streak", value)));
    assert.equal(request.set, false, `stand ${String(value)} is refused`);
  }
  assert.equal(countersOf(player).counters["slayer.streak"], 0);
});

// 4 and 7. Saved under named attributes; they survive logging out and a restart.

test("counters and stands survive a relog and a restart", () => {
  const player = login("Saved");
  count(player, "kills.total", 12);
  count(player, "raid.skyhold.hard", 1);
  setStand(player, "slayer.streak", 9);
  setStand(player, "slayer.streak", 4);
  const { again, written } = relog(player);
  assert.match(written, /"ascendia-counters:values"/, "the save file holds the counters");
  const read = countersOf(again);
  assert.equal(read.counters["kills.total"], 12);
  assert.equal(read.counters["raid.skyhold.hard"], 1);
  assert.equal(read.counters["slayer.streak"], 4);
  assert.equal(read.highest["slayer.streak"], 9);
  count(again, "kills.total");
  assert.equal(countersOf(again).counters["kills.total"], 13, "counting goes on after the relog");
});

test("a new account starts with no counters, and an account that never counted saves none", () => {
  const player = login("Fresh");
  PlayerSave.applyAttributeDefaults(player);
  const { again, written } = relog(player);
  assert.doesNotMatch(written, /ascendia-counters:/, "the start value is not written");
  assert.equal(countersOf(again).counters["kills.total"], 0);
});

test("the attributes follow TSPS's rules: kebab-case, namespaced, declared once and saved with a start value", () => {
  const source = fs.readFileSync(COUNTERS_SOURCE, "utf8");
  const keys = [Counters.COUNTERS_ATTRIBUTE, Counters.HIGHEST_ATTRIBUTE];
  for (const key of keys) assert.match(key, /^ascendia-counters:[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(new Set(keys).size, keys.length);
  for (const constant of ["COUNTERS_ATTRIBUTE", "HIGHEST_ATTRIBUTE"]) {
    assert.equal(source.match(new RegExp(`const ${constant} = "`, "g"))?.length, 1, `${constant} is declared once`);
    assert.match(source, new RegExp(`persistAttribute\\(${constant}, \\{\\}\\)`), `${constant} is saved with start value {}`);
  }
  assert.equal((source.match(/"ascendia-counters:/g) ?? []).length, keys.length, "the keys are typed only in their constants");
});

// 5. ::asc counter sets a counter for tests; ::asc info shows every counter the player has.

test("::asc counter sets a counter to the value given", () => {
  const owner = login("Setter");
  type(owner, "asc counter kills.total 10");
  assert.equal(countersOf(owner).counters["kills.total"], 10);
  assert.deepEqual(owner.messages, ["kills.total is now 10."]);
  type(owner, "asc counter kills.total 2");
  assert.equal(countersOf(owner).counters["kills.total"], 2, "for tests it may set a counter lower");
  type(owner, "asc counter slayer.streak 6");
  type(owner, "asc counter slayer.streak 1");
  const read = countersOf(owner);
  assert.equal(read.counters["slayer.streak"], 1);
  assert.equal(read.highest["slayer.streak"], 6, "setting a stand keeps its highest");
});

test("::asc counter with an unknown name or a wrong value says so and changes nothing", () => {
  const owner = login("Typo");
  type(owner, "asc counter no.such_counter 5");
  assert.equal(owner.messages.length, 1);
  assert.match(owner.messages[0], /Unknown counter/);
  assert.match(owner.messages[0], /no\.such_counter/);
  for (const text of ["asc counter kills.total -1", "asc counter kills.total ten", "asc counter kills.total", "asc counter"]) {
    owner.messages.length = 0;
    type(owner, text);
    assert.equal(owner.messages.length, 1, text);
    assert.match(owner.messages[0], /::asc counter <name> <value>/, text);
  }
  assert.equal(countersOf(owner).counters["kills.total"], 0);
});

test("::asc lists counter as a subcommand", () => {
  const owner = login("Lister");
  type(owner, "asc");
  assert.match(owner.messages.join("\n"), /\bcounter\b/);
});

test("::asc info shows every counter the player has, a stand with its highest", () => {
  const owner = login("Shower");
  type(owner, "asc info");
  assert.ok(owner.messages.includes("Counters: none yet."), owner.messages.join(" | "));
  count(owner, "kills.total", 10);
  count(owner, "boss.vexa", 2);
  setStand(owner, "slayer.streak", 7);
  setStand(owner, "slayer.streak", 3);
  owner.messages.length = 0;
  type(owner, "asc info");
  const lines = owner.messages.filter((line) => line.startsWith("Counters"));
  const all = lines.join(" ");
  assert.match(all, /kills\.total 10/);
  assert.match(all, /boss\.vexa 2/);
  assert.match(all, /slayer\.streak 3 \(highest 7\)/);
  assert.doesNotMatch(all, /boss\.shardback/, "a counter at 0 is left out");
  for (const line of lines) assert.ok(line.length <= 80, `fits the chatbox: ${line}`);
});

test("::asc info shows a long list over several lines that fit the chatbox", () => {
  const owner = login("Many");
  for (const name of Counters.counterNames()) count(owner, name, 1);
  type(owner, "asc info");
  const lines = owner.messages.filter((line) => line.startsWith("Counters"));
  assert.ok(lines.length > 1);
  for (const line of lines) assert.ok(line.length <= 80, `fits the chatbox: ${line}`);
  for (const name of Counters.counterNames()) assert.ok(lines.some((line) => line.includes(`${name} 1`)), `${name} is shown`);
});

// 8. Other parts use the counters through a described API: the README names the events.

test("core/README.md describes the counters' events and where they are saved", () => {
  const readme = fs.readFileSync(path.join(CORE_DIR, "README.md"), "utf8");
  for (const needed of ["Counters.Ascendia.js", "data/counters.json", "ascendia:count", "ascendia:stand", "ascendia:counters", "ascendia:counter-names", "ascendia-counters:values", "ascendia-counters:highest", "slayer.streak"]) {
    assert.ok(readme.includes(needed), `README names ${needed}`);
  }
});
