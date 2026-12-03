// Run after `yarn build`: node --test tests/ascendia-unlocks.test.cjs
// R0-009: the register. hasUnlock decides from the completed Ascensions and the requirements of the
// small locks; no list of keys is kept per player, so a key added later to a completed Ascension is
// open at once. A small lock that opened stays open. A key a part asks for that the design data does
// not have stops the start. Without a key a player may come along with a party leader who has it: a
// guest, without unique drops. ::asc set, ::asc reset and ::asc info are for tests.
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
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const Unlocks = require("../plugins/ascendia/core/Unlocks.Ascendia");

const ASCENDIA_DIR = path.resolve(__dirname, "../plugins/ascendia");
const CORE_DIR = path.join(ASCENDIA_DIR, "core");
const DESIGN_DIR = path.join(ASCENDIA_DIR, "data/design");
const UNLOCKS_SOURCE = path.join(CORE_DIR, "Unlocks.Ascendia.js");
const OPEN_KEYS = "Open keys: ";

let core, codec, content, reader;
let online = [];
let next = 7300;
/** How the stand-in step engine answers ascendia:step-met; each test sets its own. */
let judge = () => {};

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
  silently(() => Ascendia.register(PluginManager.createApi("Ascendia")));
  // Later Ascendia parts, attached the way the README says: through custom events only. The step
  // engine (R0-014) answers ascendia:step-met; here a stand-in does, as each test tells it.
  content = PluginManager.createApi("AscendiaTestContent");
  reader = PluginManager.createApi("AscendiaTestReader");
  content.onCustomEvent("ascendia:step-met", (request) => judge(request));
});

beforeEach(() => {
  online = [];
  judge = () => {};
});

const design = () => DesignData.getDesign();
const keys = () => design().unlocks.sleutels;
const smallLocks = () => design().unlocks.kleine_sloten;
const keysUpTo = (number) => keys().filter((key) => key.ascension <= number).map((key) => key.id);
const ascensionOf = (id) => keys().find((key) => key.id === id).ascension;
const highest = () => Math.max(...design().ascensions.ascensions.map((ascension) => ascension.nummer));
function lock(id) {
  const found = smallLocks().find((each) => each.id === id);
  assert.ok(found, `the design data has small lock ${id}`);
  return found;
}
const sameStep = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** A stand-in step engine that finds these small locks' requirements met, and no others. */
const meets = (...locks) => (request) => {
  if (locks.some((each) => sameStep(request.step, each.vereist))) request.met = true;
};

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

/** What logging out writes: the real PlayerSave and JSON codec, the same as a restart reads. */
const save = (player) => JSON.stringify(PlayerSave.fromPlayer(player), codec.replacer.bind(codec));

/** Log in with what an earlier logout wrote. */
function loadSave(username, written) {
  const player = login(username);
  codec.hydratePlayerSave(JSON.parse(written, codec.reviver.bind(codec))).applyToPlayer(player);
  return player;
}

function relog(player) {
  const written = save(player);
  return { again: loadSave(player.getUsername(), written), written };
}

/** Runs fn with console.info silenced. */
function silently(fn) {
  const info = console.info;
  console.info = () => {};
  try {
    return fn();
  } finally {
    console.info = info;
  }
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
        silently(fn);
      } catch (stop) {
        if (code === null) throw stop;
      }
    });
  } finally {
    process.exit = exit;
  }
  return { code, printed };
}

/** Loads the real design data into the register again, after a test loaded another. */
const restore = () => silently(() => Unlocks.loadUnlocks(design()));

function ask(player, key, leader) {
  const request = { player, key, leader, access: null, uniqueDrops: null, error: null };
  content.emitCustomEvent("ascendia:has-unlock", request);
  return request;
}

function complete(player, number) {
  const request = { player, number, completed: false, already: false, error: null };
  content.emitCustomEvent("ascendia:complete-ascension", request);
  return request;
}

function completeUpTo(player, number) {
  for (let each = 1; each <= number; each++) assert.equal(complete(player, each).completed, true, `Ascension ${each} completes`);
}

function unlocksOf(player) {
  const request = { player, ascension: null, keys: null };
  reader.emitCustomEvent("ascendia:unlocks", request);
  return request;
}

function type(player, text) {
  silently(() => CommandPacketListener.execute(player, text));
}

/** The keys ::asc info shows as open. */
const shownOpen = (messages) =>
  messages.filter((line) => line.startsWith(OPEN_KEYS) && line !== `${OPEN_KEYS}none.`).flatMap((line) => line.slice(OPEN_KEYS.length).split(", "));

// 1. hasUnlock decides from the completed Ascensions and the small locks' requirements; no second list.

test("hasUnlock decides from the completed Ascensions: the keys of I to n are open, the rest closed", () => {
  const player = login("Climber");
  for (const key of keys()) assert.equal(Unlocks.hasUnlock(player, key.id), false, `${key.id} is closed on a new account`);
  completeUpTo(player, 3);
  for (const key of keys()) assert.equal(Unlocks.hasUnlock(player, key.id), key.ascension <= 3, key.id);
  for (const key of keys()) assert.equal(ask(player, key.id).access, key.ascension <= 3 ? "open" : "closed", `the event agrees on ${key.id}`);
});

test("no list of keys is kept per player: the save holds the highest completed Ascension and no key", () => {
  const player = login("Keyless");
  completeUpTo(player, 4);
  const { again, written } = relog(player);
  assert.match(written, /"ascendia-unlocks:ascension":\s*4\b/, "the save holds the number 4");
  for (const key of [...keys(), ...smallLocks()]) assert.ok(!written.includes(`"${key.id}"`), `the save does not name ${key.id}`);
  for (const key of keys()) assert.equal(Unlocks.hasUnlock(again, key.id), key.ascension <= 4, `${key.id} after the relog`);
});

test("a small lock follows its requirement, as the step engine judges it", () => {
  const player = login("Judged");
  const hard = lock("raid.skyhold.hard");
  completeUpTo(player, ascensionOf(hard.ouder));
  const asked = [];
  judge = (request) => asked.push(request);
  assert.equal(Unlocks.hasUnlock(player, hard.id), false, "requirement not met: closed");
  assert.ok(
    asked.some((request) => request.player === player && request.lock === hard.id && sameStep(request.step, hard.vereist)),
    "the step engine is asked about the lock, by id, and its requirement",
  );
  judge = meets(hard);
  assert.equal(Unlocks.hasUnlock(player, hard.id), true, "requirement met: open");
  assert.equal(Unlocks.hasUnlock(player, lock("raid.skyhold.expert").id), false, "another small lock's requirement is not met");
});

// 2. A key added later to an Ascension the player already completed is open at once.

test("a key added later to an Ascension the player already completed is open at once", () => {
  const veteran = login("Veteran");
  completeUpTo(veteran, 2);
  const written = save(veteran);
  const updated = DesignData.readDesign(DESIGN_DIR);
  updated.unlocks.sleutels.push({ id: "test.added_later", naam: "Added later", ascension: 2, release: 1, beschrijving: "A key an update adds." });
  updated.ascensions.ascensions.find((ascension) => ascension.nummer === 2).opent.push("test.added_later");
  try {
    silently(() => Unlocks.loadUnlocks(updated));
    const again = loadSave("Veteran", written);
    assert.equal(Unlocks.hasUnlock(again, "test.added_later"), true, "open after the update, with the save from before it");
    const behind = login("Behind");
    completeUpTo(behind, 1);
    assert.equal(Unlocks.hasUnlock(behind, "test.added_later"), false, "closed for an account that has not completed II");
  } finally {
    restore();
  }
});

// 3. A small lock that opened stays open, also when the stand falls afterwards.

test("a small lock that opened stays open when its stand falls, also after a relog", () => {
  const player = login("Raider");
  const hard = lock("raid.skyhold.hard");
  completeUpTo(player, ascensionOf(hard.ouder));
  judge = meets(hard);
  assert.equal(ask(player, hard.id).access, "open");
  judge = () => {};
  assert.equal(ask(player, hard.id).access, "open", "the stand fell; the lock stays open");
  const { again, written } = relog(player);
  assert.match(written, /"ascendia-unlocks:small-locks"/, "the save holds the small locks that opened");
  assert.equal(ask(again, hard.id).access, "open", "still open after the relog");
});

test("a small lock stays closed while the key it belongs to is closed, and is not remembered then", () => {
  const player = login("Early");
  const hard = lock("raid.skyhold.hard");
  completeUpTo(player, ascensionOf(hard.ouder) - 1);
  judge = meets(hard);
  assert.equal(ask(player, hard.id).access, "closed", "the key it belongs to is closed");
  judge = () => {};
  complete(player, ascensionOf(hard.ouder));
  assert.equal(ask(player, hard.id).access, "closed", "it never opened, so its requirement counts again");
});

test("a small lock under another small lock needs that one open too", () => {
  const player = login("Smith");
  const tier3 = lock("forge.tier3");
  const tier4 = lock("forge.tier4");
  assert.equal(tier4.ouder, tier3.id);
  completeUpTo(player, ascensionOf(tier3.ouder));
  judge = meets(tier4);
  assert.equal(ask(player, tier4.id).access, "closed", "its parent, a small lock, is closed");
  judge = meets(tier3, tier4);
  assert.equal(ask(player, tier4.id).access, "open");
  assert.equal(ask(player, tier3.id).access, "open");
});

// 4. An unknown key is a mistake at the start, not during play.

test("every key a part asks for is checked once every plugin has loaded; an unknown key stops the start", () => {
  const handlers = {};
  const named = [];
  const relay = PluginManager.createApi("AscendiaTestRelay");
  const fakeApi = {
    persistAttribute() {},
    onCustomEvent: (name, handler) => (handlers[name] = handler),
    emitCustomEvent: (name, request) => (name === "ascendia:unlock-keys" ? request.keys.push(...named) : relay.emitCustomEvent(name, request)),
  };
  silently(() => Unlocks.register(fakeApi));
  assert.equal(typeof handlers["plugins:loaded"], "function", "hooked on plugins:loaded");
  named.push(keys()[0].id, lock("forge.tier3").id);
  assert.equal(catchStop(() => handlers["plugins:loaded"]({})).code, null, "keys and small locks from the design data pass");
  named.push("boss.no_such_boss");
  const { code, printed } = catchStop(() => handlers["plugins:loaded"]({}));
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\][\s\S]*boss\.no_such_boss/);
});

test("during play an unknown key is closed and logged, and nothing breaks", () => {
  const player = login("Typo");
  completeUpTo(player, highest());
  let request;
  const printed = quietly(() => (request = ask(player, "boss.no_such_boss")));
  assert.equal(request.access, "closed");
  assert.equal(request.uniqueDrops, false);
  assert.match(request.error, /boss\.no_such_boss/);
  assert.match(printed, /\[ascendia\][\s\S]*boss\.no_such_boss/);
  let has;
  quietly(() => (has = Unlocks.hasUnlock(player, "boss.no_such_boss")));
  assert.equal(has, false, "hasUnlock(player, key) says no");
});

test("a question that names no player is closed, never left unanswered", () => {
  let request;
  quietly(() => (request = ask(null, keys()[0].id)));
  assert.equal(request.access, "closed");
  assert.equal(request.uniqueDrops, false);
  assert.ok(request.error, "it says why");
});

test("the design data loads into the register; without it, or with a mistake the register cannot use, the start stops", () => {
  assert.equal(catchStop(() => Unlocks.loadUnlocks(design())).code, null, "the real design data loads");
  const none = catchStop(() => Unlocks.loadUnlocks(null));
  assert.equal(none.code, 1);
  assert.match(none.printed, /\[ascendia\][\s\S]*design data/);

  const gap = DesignData.readDesign(DESIGN_DIR);
  gap.ascensions.ascensions = gap.ascensions.ascensions.filter((ascension) => ascension.nummer !== 2);
  const skipped = catchStop(() => Unlocks.loadUnlocks(gap));
  assert.equal(skipped.code, 1, "the Ascensions go in order from I, so none may be missing");
  assert.match(skipped.printed, /Ascension/);

  const bare = DesignData.readDesign(DESIGN_DIR);
  delete bare.unlocks.kleine_sloten.find((each) => each.id === "forge.tier3").vereist;
  const unopenable = catchStop(() => Unlocks.loadUnlocks(bare));
  assert.equal(unopenable.code, 1, "a small lock without a requirement could never open");
  assert.match(unopenable.printed, /forge\.tier3/);

  const loop = DesignData.readDesign(DESIGN_DIR);
  loop.unlocks.kleine_sloten.find((each) => each.id === "forge.tier3").ouder = "forge.tier4";
  const circular = catchStop(() => Unlocks.loadUnlocks(loop));
  assert.equal(circular.code, 1, "small locks that wait on each other could never open");
  assert.match(circular.printed, /forge\.tier[34][\s\S]*loop/);
  restore();
});

// 5. Coming along: a guest of a party leader who has the key, without unique drops.

test("without the key a player may come along with a party leader who has it: a guest, without unique drops", () => {
  const key = keys().find((each) => each.id.startsWith("raid."));
  const leader = login("Leader");
  completeUpTo(leader, key.ascension);
  const follower = login("Follower");
  completeUpTo(follower, key.ascension - 1);
  const weak = login("WeakLeader");
  completeUpTo(weak, key.ascension - 1);

  const own = ask(leader, key.id, leader);
  assert.equal(own.access, "open");
  assert.equal(own.uniqueDrops, true, "a player with the key gets unique drops");
  const guest = ask(follower, key.id, leader);
  assert.equal(guest.access, "guest", "the register says 'guest'");
  assert.equal(guest.uniqueDrops, false, "a guest gets no unique drops");
  assert.equal(ask(follower, key.id).access, "closed", "without a leader: closed");
  assert.equal(ask(follower, key.id, weak).access, "closed", "a leader without the key takes no one along");
  const led = ask(leader, key.id, follower);
  assert.equal(led.access, "open", "a player with the key is never a guest");
  assert.equal(led.uniqueDrops, true);
  assert.equal(Unlocks.hasUnlock(follower, key.id), false, "coming along opens nothing for the guest");
});

// The guide reports a completed Ascension; the register takes only the next one in order.

test("a completed Ascension is reported through an event, and only the next one in order is taken", () => {
  const player = login("Guided");
  let request;
  quietly(() => (request = complete(player, 2)));
  assert.equal(request.completed, false, "II before I is refused");
  assert.match(request.error, /2/);
  assert.equal(complete(player, 1).completed, true);
  request = complete(player, 1);
  assert.equal(request.completed, false);
  assert.equal(request.already, true, "I again changes nothing");
  assert.equal(request.error, null);
  for (const number of [0, highest() + 1, 1.5, "2", null]) {
    quietly(() => (request = complete(player, number)));
    assert.equal(request.completed, false, `${String(number)} is refused`);
    assert.ok(request.error, `${String(number)} says why`);
  }
  assert.equal(complete(player, 2).completed, true);
  const read = unlocksOf(player);
  assert.equal(read.ascension, 2);
  assert.deepEqual([...read.keys].sort(), keysUpTo(2).sort());
  assert.ok(Object.isFrozen(read.keys), "a reader gets a list it cannot change");
});

// 6. ::asc set <n>, ::asc reset and ::asc info.

test("::asc set <n> completes Ascension I to n, and ::asc info shows exactly their keys as open", () => {
  const owner = login("Setter");
  type(owner, "asc set 4");
  assert.equal(owner.messages.length, 1, owner.messages.join(" | "));
  assert.equal(unlocksOf(owner).ascension, 4);
  owner.messages.length = 0;
  type(owner, "asc info");
  const romans = design().ascensions.ascensions.filter((ascension) => ascension.nummer <= 4).map((ascension) => ascension.romeins);
  assert.ok(owner.messages.includes(`Ascensions completed: ${romans.join(", ")}.`), owner.messages.join(" | "));
  assert.deepEqual(shownOpen(owner.messages).sort(), keysUpTo(4).sort());
  const own = owner.messages.filter((line) => line.startsWith("Ascensions completed") || line.startsWith(OPEN_KEYS));
  assert.ok(own.length > 2, "the open keys take more than one line");
  for (const line of own) assert.ok(line.length <= 80, `fits the chatbox: ${line}`);
});

test("::asc set after a higher set completes exactly I to n", () => {
  const owner = login("Lowered");
  type(owner, "asc set 6");
  type(owner, "asc set 4");
  assert.equal(unlocksOf(owner).ascension, 4);
  const later = keys().find((key) => key.ascension === 5);
  assert.equal(Unlocks.hasUnlock(owner, later.id), false, `${later.id} is closed again`);
});

test("::asc reset closes every key again, small locks included", () => {
  const owner = login("Resetter");
  const hard = lock("raid.skyhold.hard");
  type(owner, "asc set 4");
  judge = meets(hard);
  assert.equal(ask(owner, hard.id).access, "open");
  judge = () => {};
  type(owner, "asc reset");
  const read = unlocksOf(owner);
  assert.equal(read.ascension, 0);
  assert.deepEqual([...read.keys], []);
  for (const key of keys()) assert.equal(Unlocks.hasUnlock(owner, key.id), false, key.id);
  owner.messages.length = 0;
  type(owner, "asc info");
  assert.ok(owner.messages.includes("Ascensions completed: none."), owner.messages.join(" | "));
  assert.ok(owner.messages.includes(`${OPEN_KEYS}none.`), owner.messages.join(" | "));
  type(owner, "asc set 4");
  assert.equal(ask(owner, hard.id).access, "closed", "the reset forgot the small lock that had opened");
  assert.doesNotMatch(save(owner), /"ascendia-unlocks:small-locks"/, "nothing of it is saved");
});

test("::asc set with a wrong number says how to use it and changes nothing", () => {
  const owner = login("Wrong");
  type(owner, "asc set 2");
  for (const text of ["asc set", "asc set 0", `asc set ${highest() + 1}`, "asc set four", "asc set -1", "asc set 2.5"]) {
    owner.messages.length = 0;
    type(owner, text);
    assert.equal(owner.messages.length, 1, text);
    assert.match(owner.messages[0], /::asc set <n>/, text);
  }
  assert.equal(unlocksOf(owner).ascension, 2);
});

test("::asc lists set and reset as subcommands", () => {
  const owner = login("Lister");
  type(owner, "asc");
  const all = owner.messages.join("\n");
  assert.match(all, /\bset\b/);
  assert.match(all, /\breset\b/);
});

// 8. What the register keeps per player is in named attributes, saved with a start value.

test("the register's attributes follow TSPS's rules: kebab-case, namespaced, declared once and saved with a start value", () => {
  const source = fs.readFileSync(UNLOCKS_SOURCE, "utf8");
  const attributes = [
    ["ASCENSION_ATTRIBUTE", "0"],
    ["SMALL_LOCKS_ATTRIBUTE", "\\[\\]"],
  ];
  const names = attributes.map(([constant]) => Unlocks[constant]);
  for (const name of names) assert.match(name, /^ascendia-unlocks:[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(new Set(names).size, names.length);
  for (const [constant, start] of attributes) {
    assert.equal(source.match(new RegExp(`const ${constant} = "`, "g"))?.length, 1, `${constant} is declared once`);
    assert.match(source, new RegExp(`persistAttribute\\(${constant}, ${start}\\)`), `${constant} is saved with its start value`);
  }
  assert.equal((source.match(/"ascendia-unlocks:/g) ?? []).length, names.length, "the keys are typed only in their constants");
});

test("a new account has nothing open and saves nothing of the register", () => {
  const player = login("Newcomer");
  PlayerSave.applyAttributeDefaults(player);
  const { again, written } = relog(player);
  assert.doesNotMatch(written, /ascendia-unlocks:/, "the start values are not written");
  const read = unlocksOf(again);
  assert.equal(read.ascension, 0);
  assert.deepEqual([...read.keys], []);
});

test("the completed Ascensions survive a relog, and completing goes on after it", () => {
  const player = login("Returning");
  completeUpTo(player, 2);
  const { again } = relog(player);
  assert.equal(unlocksOf(again).ascension, 2);
  assert.equal(complete(again, 3).completed, true);
  assert.equal(unlocksOf(again).ascension, 3);
});

test("only the register writes its attributes: no other Ascendia file names them", () => {
  const files = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return files(full);
      return /\.(c?js)$/.test(entry.name) ? [full] : [];
    });
  for (const file of files(ASCENDIA_DIR).filter((each) => each !== UNLOCKS_SOURCE)) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /ascendia-unlocks:/, `${path.relative(ASCENDIA_DIR, file)} names the register's attributes`);
    assert.doesNotMatch(source, /ASCENSION_ATTRIBUTE|SMALL_LOCKS_ATTRIBUTE/, `${path.relative(ASCENDIA_DIR, file)} uses the register's attributes`);
  }
});

// 9. Other parts use the register through events the README describes.

test("core/README.md describes the register's events and where it saves", () => {
  const readme = fs.readFileSync(path.join(CORE_DIR, "README.md"), "utf8");
  const needed = [
    "Unlocks.Ascendia.js",
    "ascendia:has-unlock",
    "ascendia:unlocks",
    "ascendia:complete-ascension",
    "ascendia:unlock-keys",
    "ascendia:step-met",
    "guest",
    "uniqueDrops",
    Unlocks.ASCENSION_ATTRIBUTE,
    Unlocks.SMALL_LOCKS_ATTRIBUTE,
    "::asc set",
    "::asc reset",
  ];
  for (const name of needed) assert.ok(readme.includes(name), `README names ${name}`);
});
