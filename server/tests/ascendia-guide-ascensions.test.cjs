// Run after `yarn build`: node --test tests/ascendia-guide-ascensions.test.cjs
// R0-015: the guide loads the ten Ascensions from the design data. Meeting every step of a Climb
// completes its Ascension: the register saves it, its keys open, and the player is told. The
// Ascensions go in order: progress on a later Climb is kept, but that Ascension completes only after
// the one before it. A completed Ascension is never taken back, survives logging out, and the guide
// talks to the core and other parts through custom events only.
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
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");
const Steps = require("../plugins/ascendia/guide/Steps.AscendiaGuide");
const Flags = require("../plugins/ascendia/guide/Flags.AscendiaGuide");

const GUIDE_DIR = path.resolve(__dirname, "../plugins/ascendia/guide");
const CHAT_WIDTH = 80;
/** Experience for level 30 and 40 on the OSRS curve. */
const LEVEL_30 = 13_363;
const LEVEL_40 = 37_224;

let core, codec, content, reader;
let online = [];
let next = 9100;
/** What the test part answers in ascendia:step-current, per player and step type. */
const partStands = new Map();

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

function answerCurrent(request) {
  const stands = partStands.get(request.player);
  if (stands && Object.hasOwn(stands, request.step.type)) request.current = stands[request.step.type];
}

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
  silently(() => Guide.register(PluginManager.createApi("AscendiaGuide")));
  content = PluginManager.createApi("AscendiaTestContent");
  reader = PluginManager.createApi("AscendiaTestReader");
  content.onCustomEvent("ascendia:step-current", answerCurrent);
  silently(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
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

/** Log out and in again: the real PlayerSave and JSON codec round trip, then TSPS's login hook. */
function relog(player) {
  const written = JSON.stringify(PlayerSave.fromPlayer(player), codec.replacer.bind(codec));
  const again = login(player.getUsername());
  codec.hydratePlayerSave(JSON.parse(written, codec.reviver.bind(codec))).applyToPlayer(again);
  enterWorld(again);
  return { again, written };
}

function enterWorld(player) {
  silently(() => PluginManager.emitPlayerLogin({ player, username: player.getUsername() }));
}

function type(player, text) {
  silently(() => CommandPacketListener.execute(player, text));
}

const design = () => DesignData.getDesign();
const ascensionOf = (number) => design().ascensions.ascensions.find((ascension) => ascension.nummer === number);
const keyName = (id) => design().unlocks.sleutels.find((key) => key.id === id).naam_en;

function setFlag(player, flag) {
  const request = { player, flag };
  silently(() => content.emitCustomEvent("ascendia:flag", request));
  assert.equal(request.set, true, `${flag} set: ${request.error}`);
}

function count(player, counter, by = 1) {
  const request = { player, counter, by };
  silently(() => content.emitCustomEvent("ascendia:count", request));
  assert.equal(request.counted, true, `${counter} counted: ${request.error}`);
}

function setStand(player, counter, value) {
  const request = { player, counter, value };
  silently(() => content.emitCustomEvent("ascendia:stand", request));
  assert.equal(request.set, true, `${counter} set: ${request.error}`);
}

function setXp(player, name, experience) {
  const skill = core.Skill.values().find((each) => each.getName().toLowerCase() === name);
  player.getSkillManager().setExperience(skill, experience);
}

function completed(player) {
  const request = { player, ascension: null, keys: null };
  reader.emitCustomEvent("ascendia:unlocks", request);
  return request.ascension;
}

function access(player, key) {
  const request = { player, key };
  silently(() => reader.emitCustomEvent("ascendia:has-unlock", request));
  return request.access;
}

function guideOf(player) {
  const request = { player };
  silently(() => reader.emitCustomEvent("ascendia:guide", request));
  return request;
}

/** Meets every step of Climb I but the last (the preset); the last one completes it. */
function climbOneButLast(player) {
  setFlag(player, "mode-chosen");
  setFlag(player, "tour-done");
  count(player, "kills.total", 10);
  count(player, "forge.total");
}

/** Meets every step of Climb II, without any trigger of the steps that another part keeps. */
function climbTwo(player) {
  partStands.set(player, { ...partStands.get(player), own_set: 1 });
  setXp(player, "woodcutting", LEVEL_30);
  setXp(player, "attack", LEVEL_40);
  count(player, "slayer.tasks");
}

const completionLine = (number) => `Ascension ${ascensionOf(number).romeins}: ${ascensionOf(number).naam} is completed.`;
const completionLines = (player) => player.messages.filter((line) => / is completed\.$/.test(line));

// 1. The ten Ascensions load from the design data.

test("the guide loads the ten Ascensions from the design data, in order", () => {
  const player = login("Loader");
  const { ascensions, error } = guideOf(player);
  assert.equal(error, undefined);
  const expected = design().ascensions.ascensions;
  assert.equal(expected.length, 10, "the design data has ten Ascensions");
  assert.deepEqual(
    ascensions.map((ascension) => [ascension.number, ascension.numeral, ascension.name, [...ascension.opens]]),
    expected.map((ascension) => [ascension.nummer, ascension.romeins, ascension.naam, ascension.opent]),
  );
  for (const [index, ascension] of ascensions.entries()) {
    assert.deepEqual(
      ascension.steps.map((step) => [step.id, step.text, step.target]),
      expected[index].climb.map((step) => [step.id, step.tekst_en, step.aantal ?? step.level ?? step.golf ?? 1]),
      `the Climb of Ascension ${ascension.numeral}`,
    );
  }
  assert.deepEqual(
    ascensions.map((ascension) => ascension.state),
    ["climbing", ...Array(9).fill("locked")],
    "a new account climbs Ascension I; the rest is locked",
  );
  assert.ok(Object.isFrozen(ascensions), "what the guide answers cannot be changed by the asker");
});

// 1. Every step of a Climb met: Ascension completed and saved, keys open, the player told.

test("meeting the last step of Climb I completes Ascension I, opens its four keys and tells the player", () => {
  const player = login("FirstLight");
  climbOneButLast(player);
  assert.equal(completed(player), 0, "four of five steps complete nothing");
  assert.deepEqual(completionLines(player), []);
  count(player, "presets.saved");
  assert.equal(completed(player), 1, "the register saved Ascension I");
  for (const key of ascensionOf(1).opent) assert.equal(access(player, key), "open", `${key} is open`);
  for (const key of ascensionOf(2).opent) assert.equal(access(player, key), "closed", `${key} stays closed`);
  assert.deepEqual(completionLines(player), [completionLine(1)]);
  const opened = player.messages.filter((line) => line.startsWith("Now open: ")).join(", ");
  for (const key of ascensionOf(1).opent) assert.ok(opened.includes(keyName(key)), `the player is told ${keyName(key)} is open: ${opened}`);
  for (const line of player.messages) assert.ok(line.length <= CHAT_WIDTH, `fits the chatbox: ${line}`);
  assert.deepEqual(
    guideOf(player).ascensions.slice(0, 2).map((ascension) => ascension.state),
    ["completed", "climbing"],
  );
});

const LAST_STEPS = [
  ["a flag a part sets", (player) => setFlag(player, "mode-chosen")],
  ["::asc flag", (player) => type(player, "asc flag mode-chosen")],
  ["::asc counter", (player) => type(player, "asc counter kills.total 10")],
  [
    "an NPC the player kills",
    (player) => {
      type(player, "asc counter kills.total 9");
      silently(() => PluginManager.emitNpcDeath({ killer: player, damagers: [player], lastDamager: player, npc: {}, npcId: 1, location: null }));
    },
  ],
];

for (const [what, last] of LAST_STEPS) {
  test(`Ascension I completes at the moment its last step is met: ${what}`, () => {
    const player = login(`Last${next}`);
    setFlag(player, "tour-done");
    count(player, "forge.total");
    count(player, "presets.saved");
    if (!what.includes("flag")) setFlag(player, "mode-chosen");
    else count(player, "kills.total", 10);
    assert.equal(completed(player), 0);
    last(player);
    assert.equal(completed(player), 1, `completed after ${what}`);
    assert.deepEqual(completionLines(player), [completionLine(1)]);
  });
}

function gainXp(player, name) {
  const skill = core.Skill.values().find((each) => each.getName().toLowerCase() === name);
  silently(() => PluginManager.emitExperienceGained({ player, skill, experience: 1 }));
}

function wearSet(player) {
  partStands.set(player, { ...partStands.get(player), own_set: 1 });
  silently(() => content.emitCustomEvent("equipment:changed", { player }));
}

// Climbs II and III, each with every step met but one; the last is met by the moment the test names.
const LATER_LAST_STEPS = [
  [
    "a stand that is set (Climb III: the Slayer streak)",
    2,
    (player) => {
      partStands.set(player, { minigame_wave: 10 });
      count(player, "boons.unlocked");
      count(player, "forge.tier2");
    },
    (player) => setStand(player, "slayer.streak", 10),
  ],
  [
    "the equipment changing (Climb II: a worn set)",
    1,
    (player) => {
      setXp(player, "woodcutting", LEVEL_30);
      setXp(player, "attack", LEVEL_40);
      count(player, "slayer.tasks");
    },
    (player) => wearSet(player),
  ],
  [
    "experience gained (Climb II: a level)",
    1,
    (player) => {
      setXp(player, "woodcutting", LEVEL_30);
      count(player, "slayer.tasks");
      wearSet(player);
    },
    (player) => {
      setXp(player, "attack", LEVEL_40);
      gainXp(player, "attack");
    },
  ],
];

for (const [what, done, before, last] of LATER_LAST_STEPS) {
  test(`an Ascension completes at the moment its last step is met: ${what}`, () => {
    const player = login(`Later${next}`);
    type(player, `asc set ${done}`);
    before(player);
    assert.equal(completed(player), done, "every step but the last: not completed yet");
    last(player);
    assert.equal(completed(player), done + 1, `completed after ${what}`);
    assert.deepEqual(completionLines(player), [completionLine(done + 1)]);
  });
}

test("an account whose saved steps already meet Climb I completes it when it logs in", () => {
  const player = login("Returning");
  player.setAttribute(Steps.MET_ATTRIBUTE, ascensionOf(1).climb.map((step) => step.id));
  assert.equal(completed(player), 0);
  enterWorld(player);
  assert.equal(completed(player), 1);
  assert.deepEqual(completionLines(player), [completionLine(1)]);
});

test("a part whose stand rose sends ascendia:progress, and the guide completes the Climb at once", () => {
  const player = login("Bastion");
  type(player, "asc set 2");
  setStand(player, "slayer.streak", 10);
  count(player, "boons.unlocked");
  count(player, "forge.tier2");
  partStands.set(player, { minigame_wave: 10 });
  assert.equal(completed(player), 2, "no trigger yet: the wave is the part's own stand");
  silently(() => content.emitCustomEvent("ascendia:progress", { player }));
  assert.equal(completed(player), 3);
  assert.deepEqual(completionLines(player), [completionLine(3)]);
});

// 2. The Ascensions go in order.

/** What fn printed with console.error. */
function errorsDuring(fn) {
  const { info, error } = console;
  const printed = [];
  console.info = () => {};
  console.error = (...args) => printed.push(args.map(String).join(" "));
  try {
    fn();
  } finally {
    console.info = info;
    console.error = error;
  }
  return printed;
}

test("progress on a later Climb is kept, but its Ascension completes only after the one before it", () => {
  const player = login("Ahead");
  climbTwo(player);
  const printed = errorsDuring(() => content.emitCustomEvent("ascendia:progress", { player }));
  assert.deepEqual(printed, [], "the guide never offers the register an Ascension out of order");
  assert.equal(completed(player), 0, "Climb II met, but Ascension I is not completed");
  const view = guideOf(player).ascensions;
  assert.equal(view[1].state, "locked");
  assert.ok(view[1].steps.every((step) => step.met), "the steps of Climb II are kept as met");
  assert.deepEqual(completionLines(player), []);
  climbOneButLast(player);
  count(player, "presets.saved");
  assert.equal(completed(player), 2, "completing I completes II straight after");
  assert.deepEqual(completionLines(player), [completionLine(1), completionLine(2)], "one after the other, in order");
  for (const key of ascensionOf(2).opent) assert.equal(access(player, key), "open", `${key} is open`);
});

test("steps met once count when the Ascension before completes, also when their stand fell since", () => {
  const player = login("Faller");
  climbTwo(player);
  silently(() => content.emitCustomEvent("ascendia:progress", { player }));
  partStands.set(player, { own_set: 0 });
  setXp(player, "attack", 0);
  climbOneButLast(player);
  count(player, "presets.saved");
  assert.equal(completed(player), 2);
});

// 5. A completed Ascension is never taken back.

test("a completed Ascension stays completed when its Climb is not met, as after an update", () => {
  const player = login("Veteran");
  player.setAttribute(Unlocks.ASCENSION_ATTRIBUTE, 2);
  enterWorld(player);
  count(player, "kills.total");
  type(player, "asc info");
  silently(() => PluginManager.emitNpcDeath({ killer: player, damagers: [player], lastDamager: player, npc: {}, npcId: 1, location: null }));
  assert.equal(completed(player), 2, "nothing the guide does takes an Ascension back");
  for (const key of [...ascensionOf(1).opent, ...ascensionOf(2).opent]) assert.equal(access(player, key), "open", `${key} stays open`);
  assert.deepEqual(
    guideOf(player).ascensions.slice(0, 3).map((ascension) => ascension.state),
    ["completed", "completed", "climbing"],
    "the guide reads completed from the register, not from the steps",
  );
  assert.deepEqual(completionLines(player), [], "and tells nothing again");
});

// 7. Saved under the register's named attribute; survives logging out.

test("a completed Ascension survives a relog and is not announced again", () => {
  const player = login("Saved");
  climbOneButLast(player);
  count(player, "presets.saved");
  const { again, written } = relog(player);
  assert.match(written, /"ascendia-unlocks:ascension"/, "the save file holds the completed Ascension");
  assert.equal(completed(again), 1);
  for (const key of ascensionOf(1).opent) assert.equal(access(again, key), "open");
  assert.deepEqual(completionLines(again), [], "logging in again announces nothing");
});

// The owner's choice in the plan: ::asc reset also clears the guide's met steps and flags.

test("::asc reset clears the met steps and flags too, so Ascension I does not complete again at once", () => {
  const player = login("Resetter");
  climbOneButLast(player);
  count(player, "presets.saved");
  assert.equal(completed(player), 1);
  type(player, "asc reset");
  assert.equal(completed(player), 0, "the reset holds");
  assert.deepEqual(player.getAttribute(Flags.FLAGS_ATTRIBUTE), []);
  assert.ok(!player.getAttribute(Steps.MET_ATTRIBUTE).includes("asc1.modus"));
  assert.ok(player.messages.some((line) => /met steps and flags/i.test(line)), player.messages.join(" | "));
  type(player, "asc flag mode-chosen");
  type(player, "asc flag tour-done");
  assert.equal(completed(player), 1, "the counters stayed, so the flags complete it again");
});

// 8. Other parts use the guide through custom events; the guide requires only its own files.

test("the guide requires no file outside its own folder", () => {
  for (const file of fs.readdirSync(GUIDE_DIR).filter((name) => name.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(GUIDE_DIR, file), "utf8");
    for (const [, target] of source.matchAll(/require\(\s*["']([^"']+)["']\s*\)/g)) {
      assert.match(target, /^\.\/[^/]+$/, `${file} requires ${target}: only files of the guide itself`);
    }
  }
});

test("ascendia:guide without a player answers with an error", () => {
  const request = {};
  silently(() => reader.emitCustomEvent("ascendia:guide", request));
  assert.match(request.error, /player/);
  assert.equal(request.ascensions, undefined);
});
