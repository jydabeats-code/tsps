// Run after `yarn build`: node --test tests/ascendia-steps-types.test.cjs
// R0-014: the step engine. Each of the thirteen step types derives `current` and `target` from the
// account. A step that was met stays met when the stand falls afterwards; what an account had done
// before a step existed counts at once. Per type three tests: not met, met, stays met. The register
// and the lock message ask the engine through ascendia:step-met.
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
const JsonPersistence = require("../plugins/persistence/JsonPlayerPersistence.plugin");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const Counters = require("../plugins/ascendia/core/Counters.Ascendia");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");
const StepTypes = require("../plugins/ascendia/guide/StepTypes.AscendiaGuide");
const Flags = require("../plugins/ascendia/guide/Flags.AscendiaGuide");

const DESIGN_DIR = path.resolve(__dirname, "../plugins/ascendia/data/design");

/** XP for a level, from the OSRS Wiki's experience table (https://oldschool.runescape.wiki/w/Experience). */
const XP = { 20: 4470, 30: 13363, 40: 37224, 99: 13034431, 109: 35085654, 110: 38737661, 126: 188884740 };

/** Steps a later part names (Trails, Annals): the four types no Climb step uses. */
const PART_STEPS = [
  { id: "test.npc_kill", type: "npc_kill", npc: "Goblin", aantal: 5 },
  { id: "test.own_item", type: "own_item", item: "Bronze dagger", aantal: 2 },
  { id: "test.log_complete", type: "log_complete", log: "Vexa" },
  { id: "test.path_complete", type: "path_complete", trail: "forging" },
];

let core, content, reader;
let online = [];
let next = 7300;
/** What the test part says each player has, per step type: the stand a later part would keep. */
const partStands = new Map();
/** Steps the test part names in ascendia:steps. */
let partSteps = [...PART_STEPS];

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
  const error = console.error;
  const printed = [];
  let code = null;
  process.exit = (value) => {
    code = value;
    throw new Error("stopped");
  };
  console.error = (...args) => printed.push(args.join(" "));
  try {
    fn();
  } catch (stop) {
    if (code === null) throw stop;
  } finally {
    process.exit = exit;
    console.error = error;
  }
  return { code, printed: printed.join("\n") };
}

/** The test part: answers ascendia:step-current from partStands, and names its own steps. */
function answerCurrent(request) {
  const stands = partStands.get(request.player);
  if (!stands || !Object.hasOwn(stands, request.step.type)) return;
  const stand = stands[request.step.type];
  request.current = typeof stand === "function" ? stand(request.step) : stand;
}

function nameSteps(request) {
  request.steps.push(...partSteps);
}

function loadAll() {
  return catchStop(() => silently(() => content.emitCustomEvent("plugins:loaded", { names: new Set() })));
}

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  JsonPersistence.register({
    getSkillManager: () => require("../dist/game/content/skill/SkillManager").SkillManager,
    setPlayerPersistence() {},
    log() {},
  });
  silently(() => Ascendia.register(PluginManager.createApi("Ascendia")));
  silently(() => Guide.register(PluginManager.createApi("AscendiaGuide")));
  content = PluginManager.createApi("AscendiaTestContent");
  reader = PluginManager.createApi("AscendiaTestReader");
  content.onCustomEvent("ascendia:step-current", answerCurrent);
  content.onCustomEvent("ascendia:steps", nameSteps);
  assert.equal(loadAll().code, null, "every plugin loaded without stopping the start");
});

beforeEach(() => {
  online = [];
  partSteps = [...PART_STEPS];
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
const climbStep = (id) => {
  const step = design().ascensions.ascensions.flatMap((ascension) => ascension.climb).find((each) => each.id === id);
  assert.ok(step, `the design data has step ${id}`);
  return step;
};
const partStep = (id) => PART_STEPS.find((step) => step.id === id);

function stateOf(player, step) {
  const request = { player, step };
  reader.emitCustomEvent("ascendia:step-state", request);
  return request;
}

function count(player, counter, by = 1) {
  const request = { player, counter, by };
  content.emitCustomEvent("ascendia:count", request);
  assert.equal(request.counted, true, `${counter} counted: ${request.error}`);
}

function setStand(player, counter, value) {
  const request = { player, counter, value };
  content.emitCustomEvent("ascendia:stand", request);
  assert.equal(request.set, true, `${counter} set: ${request.error}`);
}

function countersOf(player) {
  const request = { player, counters: null, highest: null };
  reader.emitCustomEvent("ascendia:counters", request);
  return request;
}

function setFlag(player, flag) {
  const request = { player, flag };
  content.emitCustomEvent("ascendia:flag", request);
  assert.equal(request.set, true, `${flag} set: ${request.error}`);
}

function report(player, stepType, stand) {
  partStands.set(player, { ...partStands.get(player), [stepType]: stand });
}

function skill(name) {
  return core.Skill.values().find((each) => each.getName().toLowerCase() === name);
}

function setXp(player, name, experience) {
  player.getSkillManager().setExperience(skill(name), experience);
}

const DAGGER = () => core.ItemIdentifiers.BRONZE_DAGGER;
const give = (container, amount = 1) => container.add(new core.Item(DAGGER(), amount), false);

// Every step type, with the step it is tested on and three moments: not reached, reached, fallen.
// Each moment changes the account and returns the current and target the engine must then give.
const CASES = {
  boss_kill: {
    step: () => climbStep("asc4.vexa"),
    notMet(player) {
      count(player, "boss.shardback", 3);
      return { current: 0, target: 1 };
    },
    reach(player) {
      count(player, "boss.vexa");
      return { current: 1, target: 1 };
    },
    fall(player) {
      type(player, "asc counter boss.vexa 0");
      return { current: 0, target: 1 };
    },
  },
  npc_kill: {
    step: () => partStep("test.npc_kill"),
    notMet(player) {
      report(player, "npc_kill", 3);
      return { current: 3, target: 5 };
    },
    reach(player) {
      report(player, "npc_kill", 5);
      return { current: 5, target: 5 };
    },
    fall(player) {
      report(player, "npc_kill", 0);
      return { current: 0, target: 5 };
    },
  },
  skill_level: {
    step: () => climbStep("asc2.verzamelskill"),
    notMet(player) {
      setXp(player, "mining", XP[20]);
      setXp(player, "attack", XP[40]);
      return { current: 20, target: 30 };
    },
    reach(player) {
      setXp(player, "fishing", XP[30]);
      return { current: 30, target: 30 };
    },
    fall(player) {
      setXp(player, "fishing", 0);
      return { current: 1, target: 30 };
    },
  },
  own_item: {
    step: () => partStep("test.own_item"),
    notMet(player) {
      give(player.getInventory());
      return { current: 1, target: 2 };
    },
    reach(player) {
      if (!player.getInventory().contains(DAGGER())) give(player.getInventory());
      give(player.getBank(0));
      return { current: 2, target: 2 };
    },
    fall(player) {
      player.getInventory().delete(DAGGER(), 1);
      player.getBank(0).delete(DAGGER(), 1);
      return { current: 0, target: 2 };
    },
  },
  own_set: {
    step: () => climbStep("asc2.set"),
    notMet(player) {
      report(player, "own_set", 0);
      return { current: 0, target: 1 };
    },
    reach(player) {
      report(player, "own_set", 1);
      return { current: 1, target: 1 };
    },
    fall(player) {
      report(player, "own_set", 0);
      return { current: 0, target: 1 };
    },
  },
  log_complete: {
    step: () => partStep("test.log_complete"),
    notMet(player) {
      report(player, "log_complete", 0);
      return { current: 0, target: 1 };
    },
    reach(player) {
      report(player, "log_complete", 1);
      return { current: 1, target: 1 };
    },
    fall(player) {
      report(player, "log_complete", 0);
      return { current: 0, target: 1 };
    },
  },
  raid_clear: {
    step: () => climbStep("asc9.warfields"),
    notMet(player) {
      count(player, "raid.warfields.easy", 2);
      return { current: 0, target: 1 };
    },
    reach(player) {
      count(player, "raid.warfields.hard");
      return { current: 1, target: 1 };
    },
    fall(player) {
      type(player, "asc counter raid.warfields.hard 0");
      return { current: 0, target: 1 };
    },
  },
  minigame_wave: {
    step: () => climbStep("asc3.bastion"),
    notMet(player) {
      report(player, "minigame_wave", 7);
      return { current: 7, target: 10 };
    },
    reach(player) {
      report(player, "minigame_wave", 10);
      return { current: 10, target: 10 };
    },
    fall(player) {
      report(player, "minigame_wave", 3);
      return { current: 3, target: 10 };
    },
  },
  mastery_level: {
    step: () => climbStep("asc4.attunement"),
    notMet(player) {
      report(player, "mastery_level", 4);
      return { current: 4, target: 10 };
    },
    reach(player) {
      report(player, "mastery_level", 10);
      return { current: 10, target: 10 };
    },
    fall(player) {
      report(player, "mastery_level", 2);
      return { current: 2, target: 10 };
    },
  },
  slayer_streak: {
    step: () => climbStep("asc3.streak"),
    notMet(player) {
      setStand(player, "slayer.streak", 6);
      return { current: 6, target: 10 };
    },
    reach(player) {
      setStand(player, "slayer.streak", 10);
      return { current: 10, target: 10 };
    },
    // The step reads the highest streak ever reached, which never falls in play; the test clears it
    // the hard way, so only the engine's memory keeps the step met.
    fall(player) {
      setStand(player, "slayer.streak", 2);
      assert.equal(stateOf(player, climbStep("asc3.streak")).current, 10, "a streak that falls keeps its highest");
      player.setAttribute(Counters.HIGHEST_ATTRIBUTE, {});
      return { current: 0, target: 10 };
    },
  },
  counter: {
    step: () => climbStep("asc1.kills"),
    notMet(player) {
      count(player, "kills.total", 3);
      return { current: 3, target: 10 };
    },
    reach(player) {
      const { counters } = countersOf(player);
      count(player, "kills.total", 10 - counters["kills.total"]);
      return { current: 10, target: 10 };
    },
    fall(player) {
      type(player, "asc counter kills.total 0");
      return { current: 0, target: 10 };
    },
  },
  path_complete: {
    step: () => partStep("test.path_complete"),
    notMet(player) {
      report(player, "path_complete", 0);
      return { current: 0, target: 1 };
    },
    reach(player) {
      report(player, "path_complete", 1);
      return { current: 1, target: 1 };
    },
    fall(player) {
      report(player, "path_complete", 0);
      return { current: 0, target: 1 };
    },
  },
  flag: {
    step: () => climbStep("asc1.modus"),
    notMet(player) {
      setFlag(player, "tour-done");
      return { current: 0, target: 1 };
    },
    reach(player) {
      setFlag(player, "mode-chosen");
      return { current: 1, target: 1 };
    },
    // Nothing in the game clears a flag; the test clears it the hard way.
    fall(player) {
      player.setAttribute(Flags.FLAGS_ATTRIBUTE, []);
      return { current: 0, target: 1 };
    },
  },
};

function assertState(state, expected, met, what) {
  assert.equal(state.error, undefined, `${what}: no error`);
  assert.equal(state.current, expected.current, `${what}: current`);
  assert.equal(state.target, expected.target, `${what}: target`);
  assert.equal(state.met, met, `${what}: met`);
}

// 1. Every step type has a function that derives current and target from the account.

test("each of the thirteen step types in the design data has a function and its parameters", () => {
  const types = [...design().ascensions.staptypes].sort();
  assert.equal(types.length, 13);
  assert.deepEqual(Object.keys(StepTypes.TYPES).sort(), types);
  for (const name of types) {
    assert.equal(typeof StepTypes.TYPES[name].measure, "function", `${name} has a function`);
    assert.ok(Array.isArray(StepTypes.TYPES[name].parameters), `${name} names its parameters`);
  }
  assert.deepEqual(Object.keys(CASES).sort(), types, "every type is tested below");
});

// 5. Per step type three tests: not met, met, stays met.

for (const [name, moment] of Object.entries(CASES)) {
  test(`${name}: a step not reached is not met, and says how far the account is`, () => {
    const player = login(`${name} not`);
    const step = moment.step();
    assert.equal(step.type, name);
    const expected = moment.notMet(player);
    assertState(stateOf(player, step), expected, false, "not reached");
  });

  test(`${name}: a step reached is met`, () => {
    const player = login(`${name} met`);
    const step = moment.step();
    moment.notMet(player);
    const expected = moment.reach(player);
    assertState(stateOf(player, step), expected, true, "reached");
  });

  test(`${name}: a step met stays met when the stand falls`, () => {
    const player = login(`${name} stays`);
    const step = moment.step();
    moment.reach(player);
    assert.equal(stateOf(player, step).met, true, "met first");
    const expected = moment.fall(player);
    assertState(stateOf(player, step), expected, true, "after the fall");
  });
}

// 2. What a step measured is read again each time; only 'met' is kept.

test("a stand that rises and falls before anyone asks still counts: the engine looks when a counter changes", () => {
  const player = login("never asked");
  count(player, "boss.vexa");
  type(player, "asc counter boss.vexa 0");
  assert.equal(stateOf(player, climbStep("asc4.vexa")).met, true, "reported through ascendia:count");
});

test("a counter set with ::asc counter and set back before anyone asks still counts: the engine looks after every ::asc command", () => {
  const player = login("tester");
  type(player, "asc counter kills.total 10");
  type(player, "asc counter kills.total 0");
  assertState(stateOf(player, climbStep("asc1.kills")), { current: 0, target: 10 }, true, "met at 10");
});

test("kills counted at an NPC's death and set back with ::asc counter before anyone asks still count", () => {
  const player = login("hunter");
  for (let kill = 0; kill < 10; kill += 1) {
    PluginManager.emitNpcDeath({ killer: player, damagers: [player], lastDamager: player, npc: {}, npcId: 1, location: null });
  }
  assert.equal(countersOf(player).counters["kills.total"], 10, "ten kills counted");
  type(player, "asc counter kills.total 0");
  assertState(stateOf(player, climbStep("asc1.kills")), { current: 0, target: 10 }, true, "met at 10");
});

test("a later part's own ::asc subcommand that sets a stand and sets it back still counts", () => {
  const player = login("wave tester");
  // A later part (Bastion Watch) with its own test command: ::asc wave <n> sets the highest wave.
  content.onCustomEvent("ascendia:command", (request) => {
    if (request.sub !== "wave" || request.player !== player) return;
    request.handled = true;
    report(player, "minigame_wave", Number(request.args[0]));
  });
  type(player, "asc wave 10");
  type(player, "asc wave 0");
  assertState(stateOf(player, climbStep("asc3.bastion")), { current: 0, target: 10 }, true, "met at wave 10");
});

test("an item that came into the inventory and left before anyone asked still counts", () => {
  const player = login("passing");
  player.getInventory().add(new core.Item(DAGGER(), 2));
  player.getInventory().delete(DAGGER(), 2);
  assertState(stateOf(player, partStep("test.own_item")), { current: 0, target: 2 }, true, "had two once");
});

test("a step is not met by what never reached its target", () => {
  const player = login("short");
  type(player, "asc counter kills.total 9");
  type(player, "asc counter kills.total 0");
  assert.equal(stateOf(player, climbStep("asc1.kills")).met, false);
});

test("a step without an id that no part named is measured, and not remembered", () => {
  const player = login("loose step");
  const step = { type: "boss_kill", boss: "vexa", aantal: 1 };
  count(player, "boss.vexa");
  assert.equal(stateOf(player, step).met, true);
  type(player, "asc counter boss.vexa 0");
  assert.equal(stateOf(player, step).met, false);
});

// 3. What an account had done before a step existed counts at once.

test("what an account did before a step was asked about counts at once", () => {
  const player = login("veteran");
  count(player, "kills.total", 25);
  setXp(player, "woodcutting", XP[40]);
  setFlag(player, "tour-done");
  assertState(stateOf(player, climbStep("asc1.kills")), { current: 25, target: 10 }, true, "ten kills");
  assertState(stateOf(player, climbStep("asc2.verzamelskill")), { current: 40, target: 30 }, true, "level 30");
  assertState(stateOf(player, climbStep("asc1.rondleiding")), { current: 1, target: 1 }, true, "the tour");
});

test("a step a part names later is met at once for what the account already did", () => {
  const player = login("later");
  setXp(player, "fishing", XP[40]);
  const later = { id: "test.later", type: "skill_level", skill: "fishing", level: 35 };
  partSteps.push(later);
  assert.equal(loadAll().code, null);
  assert.equal(stateOf(player, later).met, true);
  setXp(player, "fishing", 0);
  assert.equal(stateOf(player, later).met, true, "and it is remembered: the part named it");
});

// How each type reads the account.

test("a step with a list takes the one that went furthest, never the sum", () => {
  const player = login("one of");
  const step = { type: "boss_kill", een_van: ["vexa", "shardback"], aantal: 3 };
  count(player, "boss.vexa", 2);
  count(player, "boss.shardback", 1);
  assertState(stateOf(player, step), { current: 2, target: 3 }, false, "two and one");
});

test("raid_clear without a mode adds up every mode of a raid, and one of the raids must reach the target", () => {
  const player = login("raider");
  const step = climbStep("asc5.raid");
  assertState(stateOf(player, step), { current: 0, target: 1 }, false, "no clears");
  count(player, "raid.skyhold.expert");
  assertState(stateOf(player, step), { current: 1, target: 1 }, true, "a clear on Expert");
  const twice = { type: "raid_clear", raid: "skyhold", aantal: 3 };
  count(player, "raid.skyhold.normal");
  count(player, "raid.skyhold.hard");
  count(player, "raid.rimevault.normal", 2);
  assertState(stateOf(player, twice), { current: 3, target: 3 }, true, "one on each mode of The Skyhold");
});

test("raid_clear with a mode counts only that mode", () => {
  const player = login("hard only");
  count(player, "raid.warfields.easy", 5);
  assert.equal(stateOf(player, climbStep("asc9.warfields")).current, 0);
});

test("counter on a stand reads the highest it ever reached", () => {
  const player = login("stand");
  setStand(player, "slayer.streak", 8);
  setStand(player, "slayer.streak", 1);
  assert.equal(stateOf(player, { type: "counter", teller: "slayer.streak", aantal: 5 }).current, 8);
});

test("skill_level above 99 reads a virtual level from the experience", () => {
  const player = login("virtual");
  const step = climbStep("asc6.slayer");
  setXp(player, "slayer", XP[99]);
  assertState(stateOf(player, step), { current: 99, target: 110 }, false, "level 99");
  setXp(player, "slayer", XP[110] - 1);
  assert.equal(stateOf(player, step).current, 109, "one experience short of 110");
  setXp(player, "slayer", XP[110]);
  assertState(stateOf(player, step), { current: 110, target: 110 }, true, "level 110");
  assert.equal(StepTypes.levelForExperience(XP[126]), 126);
  assert.equal(StepTypes.levelForExperience(XP[109]), 109);
  assert.equal(StepTypes.levelForExperience(0), 1);
});

test("own_item counts what is carried, worn and banked, by the item's name", () => {
  const player = login("owner");
  const step = partStep("test.own_item");
  player.getEquipment().setItem(core.Equipment.WEAPON_SLOT, new core.Item(DAGGER(), 1));
  assert.equal(stateOf(player, step).current, 1, "worn");
  give(player.getBank(2));
  assertState(stateOf(player, step), { current: 2, target: 2 }, true, "worn and banked in another tab");
});

test("a type another part keeps is 0 until a part answers, and says so", () => {
  const player = login("unreported");
  for (const id of ["asc3.bastion", "asc4.attunement", "asc2.set"]) {
    const state = stateOf(player, climbStep(id));
    assert.equal(state.current, 0, id);
    assert.equal(state.met, false, id);
    assert.equal(state.reported, false, `${id}: no part reported`);
  }
  report(player, "minigame_wave", 4);
  assert.equal(stateOf(player, climbStep("asc3.bastion")).reported, true);
});

test("an answer that is not a whole number of 0 or more counts as 0, and is logged", () => {
  const player = login("bad answer");
  for (const bad of [-1, 2.5, "10", Number.NaN]) {
    report(player, "minigame_wave", bad);
    const printed = catchStop(() => assert.equal(stateOf(player, climbStep("asc3.bastion")).current, 0, String(bad))).printed;
    assert.match(printed, /\[ascendia\][\s\S]*minigame_wave/, `${String(bad)} is logged`);
  }
});

test("a step asked about under a known id, but not the step known under it, is refused and not remembered", () => {
  const player = login("impostor");
  setFlag(player, "tour-done");
  count(player, "boss.shardback");
  setXp(player, "attack", XP[40]);
  const impostors = [
    { id: "asc4.vexa", type: "flag", vlag: "tour-done" },
    { ...climbStep("asc4.vexa"), boss: "shardback" },
    { ...climbStep("asc2.verzamelskill"), een_van: ["woodcutting", "mining", "attack"] },
  ];
  for (const impostor of impostors) {
    const state = { player, step: impostor };
    catchStop(() => reader.emitCustomEvent("ascendia:step-state", state));
    assert.equal(state.met, false, `${JSON.stringify(impostor)}: not met`);
    assert.match(String(state.error), new RegExp(impostor.id.replace(".", "\\.")), "error names the id");
  }
  assertState(stateOf(player, climbStep("asc4.vexa")), { current: 0, target: 1 }, false, "Vexa was never defeated");
  assertState(stateOf(player, climbStep("asc2.verzamelskill")), { current: 1, target: 30 }, false, "no gathering skill at 30");

  type(player, "asc set 1");
  const lock = { player, lock: "forge.tier3", step: { type: "flag", vlag: "tour-done" }, met: false };
  catchStop(() => reader.emitCustomEvent("ascendia:step-met", lock));
  assert.equal(lock.met, false, "the small lock's question with another requirement is not met");
  assert.match(String(lock.error), /forge\.tier3/, "error names the small lock");
  assert.equal(hasUnlock(player, "forge.tier3"), "closed", "the small lock stays closed");

  const copy = { ...climbStep("asc4.vexa") };
  count(player, "boss.vexa");
  assert.equal(stateOf(player, copy).met, true, "a copy of the known step is the same step");
});

test("a step that is not a valid step is not met and sets error", () => {
  const player = login("broken");
  for (const step of [{ type: "no_such_type" }, { type: "counter", teller: "kills.total" }, null]) {
    const request = { player, step };
    catchStop(() => reader.emitCustomEvent("ascendia:step-state", request));
    assert.equal(request.met, false);
    assert.ok(request.error, `error for ${JSON.stringify(step)}`);
  }
});

// The register and the lock message ask through ascendia:step-met.

test("the lock message's question about a Climb step is answered: met once, met after", () => {
  const player = login("lock line");
  const step = climbStep("asc1.kills");
  const ask = () => {
    const request = { player, lock: null, step, met: false };
    reader.emitCustomEvent("ascendia:step-met", request);
    return request.met;
  };
  assert.equal(ask(), false);
  count(player, "kills.total", 10);
  assert.equal(ask(), true);
  type(player, "asc counter kills.total 0");
  assert.equal(ask(), true, "stays met");
});

function hasUnlock(player, key) {
  const request = { player, key };
  reader.emitCustomEvent("ascendia:has-unlock", request);
  return request.access;
}

test("a small lock that needs a set stays closed until the set was worn, and opens when it was worn once", () => {
  const player = login("forger");
  type(player, "asc set 1");
  // The gear part: a full Duskweave set is worn only while `wearing` is true.
  let wearing = false;
  report(player, "own_set", (step) => (wearing && [step.set, ...(step.een_van ?? [])].includes("duskweave") ? 1 : 0));
  assert.equal(hasUnlock(player, "forge.tier2"), "open", "the tier before is open");
  assert.equal(hasUnlock(player, "forge.tier3"), "closed", "never worn: the third tier stays closed");
  wearing = true;
  content.emitCustomEvent("equipment:changed", { player });
  wearing = false;
  content.emitCustomEvent("equipment:changed", { player });
  assert.equal(hasUnlock(player, "forge.tier3"), "open", "worn once, taken off before anyone asked: open");
});

test("a set worn once also keeps a Climb step met", () => {
  const player = login("wearer");
  let wearing = true;
  report(player, "own_set", () => (wearing ? 1 : 0));
  content.emitCustomEvent("equipment:changed", { player });
  wearing = false;
  content.emitCustomEvent("equipment:changed", { player });
  assertState(stateOf(player, climbStep("asc2.set")), { current: 0, target: 1 }, true, "taken off");
});

test("on login every step is looked at, so a step met then is remembered", () => {
  const player = login("logger");
  setXp(player, "fishing", XP[30]);
  silently(() => PluginManager.emitPlayerLogin({ player, username: player.getUsername() }));
  setXp(player, "fishing", 0);
  assert.equal(stateOf(player, climbStep("asc2.verzamelskill")).met, true);
});

test("every Climb step and every small lock's requirement in the design data can be asked about", () => {
  const player = login("everything");
  const fresh = DesignData.readDesign(DESIGN_DIR);
  for (const step of fresh.ascensions.ascensions.flatMap((ascension) => ascension.climb)) {
    const state = stateOf(player, step);
    assert.equal(state.error, undefined, `${step.id}: ${state.error}`);
    assert.equal(typeof state.current, "number", step.id);
  }
  for (const lock of fresh.unlocks.kleine_sloten) {
    const request = { player, lock: lock.id, step: lock.vereist, met: false };
    reader.emitCustomEvent("ascendia:step-met", request);
    assert.equal(request.error, undefined, `${lock.id}: ${request.error}`);
  }
});
