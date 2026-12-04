// Run after `yarn build`: node --test tests/ascendia-steps-check.test.cjs
// R0-014: an unknown step type or a missing parameter is a mistake at the start. The engine checks
// every Climb step, every small lock's requirement and every step another part names in
// ascendia:steps once every plugin has loaded; a mistake stops the start with a readable message.
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");

const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const Steps = require("../plugins/ascendia/guide/Steps.AscendiaGuide");

const DESIGN_DIR = path.resolve(__dirname, "../plugins/ascendia/data/design");

let core, skillNames;

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  skillNames = core.Skill.values().map((skill) => skill.getName().toLowerCase());
});

const freshDesign = () => DesignData.readDesign(DESIGN_DIR);
const stepIn = (design, id) => design.ascensions.ascensions.flatMap((ascension) => ascension.climb).find((step) => step.id === id);
const lockIn = (design, id) => design.unlocks.kleine_sloten.find((lock) => lock.id === id);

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
  console.error = (...args) => printed.push(args.join(" "));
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

/** Steps a later part could name, one of every type no Climb step uses, all valid. */
const VALID_PART_STEPS = () => [
  { id: "test.npc_kill", type: "npc_kill", npc: "Goblin", aantal: 5, tekst: "Versla vijf goblins", tekst_en: "Defeat five goblins" },
  { id: "test.npc_kill.list", type: "npc_kill", een_van: ["Goblin", "Imp"], aantal: 5 },
  { id: "test.own_item", type: "own_item", item: "Bronze dagger", aantal: 1 },
  { id: "test.log_complete", type: "log_complete", log: "Vexa" },
  { id: "test.path_complete", type: "path_complete", trail: "forging" },
  { id: "test.counter", type: "counter", teller: "forge.total", aantal: 3 },
];

test("the real design data, and valid steps a part names, have no mistakes", () => {
  assert.deepEqual(Steps.validateSteps(freshDesign(), skillNames), []);
  assert.deepEqual(Steps.validateSteps(freshDesign(), skillNames, VALID_PART_STEPS()), []);
});

// Each row breaks one thing; a message must name the step and what is wrong.
const BROKEN = [
  ["a Climb step with an unknown type", (d) => (stepIn(d, "asc1.kills").type = "no_such_type"), ["asc1.kills", "no_such_type"]],
  ["a counter step without aantal", (d) => delete stepIn(d, "asc1.kills").aantal, ["asc1.kills", "aantal"]],
  ["aantal 0", (d) => (stepIn(d, "asc1.kills").aantal = 0), ["asc1.kills", "aantal"]],
  ["aantal as text", (d) => (stepIn(d, "asc1.kills").aantal = "10"), ["asc1.kills", "aantal"]],
  ["aantal not whole", (d) => (stepIn(d, "asc1.kills").aantal = 1.5), ["asc1.kills", "aantal"]],
  ["a counter step without teller", (d) => delete stepIn(d, "asc1.kills").teller, ["asc1.kills", "teller"]],
  ["a flag step without vlag", (d) => delete stepIn(d, "asc1.modus").vlag, ["asc1.modus", "vlag"]],
  ["a flag step with an empty vlag", (d) => (stepIn(d, "asc1.modus").vlag = " "), ["asc1.modus", "vlag"]],
  ["a flag name that is not lowercase words with hyphens", (d) => (stepIn(d, "asc1.modus").vlag = "Mode chosen"), ["asc1.modus", "vlag", "Mode chosen"]],
  ["a skill_level step without level", (d) => delete stepIn(d, "asc2.verzamelskill").level, ["asc2.verzamelskill", "level"]],
  ["a skill_level step without skills", (d) => delete stepIn(d, "asc2.verzamelskill").een_van, ["asc2.verzamelskill", "skill"]],
  ["an empty een_van", (d) => (stepIn(d, "asc2.set").een_van = []), ["asc2.set", "een_van"]],
  ["both a boss and een_van", (d) => (stepIn(d, "asc4.vexa").een_van = ["vexa"]), ["asc4.vexa", "een_van"]],
  ["a boss_kill step without aantal", (d) => delete stepIn(d, "asc4.vexa").aantal, ["asc4.vexa", "aantal"]],
  ["a minigame_wave step without golf", (d) => delete stepIn(d, "asc3.bastion").golf, ["asc3.bastion", "golf"]],
  ["a minigame_wave step without minigame", (d) => delete stepIn(d, "asc3.bastion").minigame, ["asc3.bastion", "minigame"]],
  ["a mastery_level step without level", (d) => delete stepIn(d, "asc4.attunement").level, ["asc4.attunement", "level"]],
  ["a slayer_streak step without aantal", (d) => delete stepIn(d, "asc3.streak").aantal, ["asc3.streak", "aantal"]],
  ["a raid_clear step without aantal", (d) => delete stepIn(d, "asc5.raid").aantal, ["asc5.raid", "aantal"]],
  ["a raid_clear step whose mode is not text", (d) => (stepIn(d, "asc9.warfields").stand = 2), ["asc9.warfields", "stand"]],
  ["a parameter the type does not have", (d) => (stepIn(d, "asc1.kills").aantel = 10), ["asc1.kills", "aantel"]],
  ["a small lock's requirement without aantal", (d) => delete lockIn(d, "raid.skyhold.hard").vereist.aantal, ["raid.skyhold.hard", "aantal"]],
  ["a small lock's requirement with an unknown type", (d) => (lockIn(d, "forge.tier3").vereist.type = "wear_set"), ["forge.tier3", "wear_set"]],
  ["a small lock's requirement without its set", (d) => delete lockIn(d, "forge.tier3").vereist.set, ["forge.tier3", "set"]],
  ["a Climb step with the id of a small lock", (d) => (stepIn(d, "asc1.kills").id = "forge.tier3"), ["forge.tier3", "twice"]],
];

for (const [what, breakIt, names] of BROKEN) {
  test(`a mistake in a step is found: ${what}`, () => {
    const design = freshDesign();
    breakIt(design);
    const errors = Steps.validateSteps(design, skillNames);
    assert.ok(errors.length > 0, "the mistake is reported");
    assert.ok(errors.some((error) => names.every((name) => error.includes(name))), `a message names ${names.join(" and ")}: ${errors.join(" | ")}`);
  });
}

// Steps another part names: the same rules, an id that is theirs alone, and names that exist.
const BROKEN_PART_STEPS = [
  ["a step without an id", { type: "counter", teller: "forge.total", aantal: 1 }, ["id"]],
  ["a step that is not an object", "asc1.kills", ["asc1.kills"]],
  ["an id a Climb step has", { id: "asc1.kills", type: "counter", teller: "forge.total", aantal: 1 }, ["asc1.kills", "twice"]],
  ["an id a small lock has", { id: "forge.tier3", type: "counter", teller: "forge.total", aantal: 1 }, ["forge.tier3", "twice"]],
  ["an unknown type", { id: "test.x", type: "wear_ring" }, ["test.x", "wear_ring"]],
  ["an unknown boss", { id: "test.x", type: "boss_kill", boss: "no_such_boss", aantal: 1 }, ["test.x", "no_such_boss"]],
  ["an unknown raid", { id: "test.x", type: "raid_clear", raid: "no_such_raid", aantal: 1 }, ["test.x", "no_such_raid"]],
  ["a mode the raid does not have", { id: "test.x", type: "raid_clear", raid: "rimevault", stand: "expert", aantal: 1 }, ["test.x", "expert"]],
  ["an unknown minigame", { id: "test.x", type: "minigame_wave", minigame: "no_such_game", golf: 5 }, ["test.x", "no_such_game"]],
  ["an unknown gear set", { id: "test.x", type: "own_set", set: "no_such_set" }, ["test.x", "no_such_set"]],
  ["an unknown skill", { id: "test.x", type: "skill_level", skill: "sailing2", level: 5 }, ["test.x", "sailing2"]],
  ["npc_kill without npc", { id: "test.x", type: "npc_kill", aantal: 5 }, ["test.x", "npc"]],
  ["npc_kill without aantal", { id: "test.x", type: "npc_kill", npc: "Goblin" }, ["test.x", "aantal"]],
  ["own_item without item", { id: "test.x", type: "own_item", aantal: 1 }, ["test.x", "item"]],
  ["own_item without aantal", { id: "test.x", type: "own_item", item: "Bronze dagger" }, ["test.x", "aantal"]],
  ["log_complete without log", { id: "test.x", type: "log_complete" }, ["test.x", "log"]],
  ["path_complete without trail", { id: "test.x", type: "path_complete" }, ["test.x", "trail"]],
];

for (const [what, step, names] of BROKEN_PART_STEPS) {
  test(`a mistake in a step a part names is found: ${what}`, () => {
    const errors = Steps.validateSteps(freshDesign(), skillNames, [step]);
    assert.ok(errors.length > 0, "the mistake is reported");
    assert.ok(errors.some((error) => names.every((name) => error.includes(name))), `a message names ${names.join(" and ")}: ${errors.join(" | ")}`);
  });
}

test("two steps a part names with one id are a mistake", () => {
  const step = { id: "test.same", type: "flag", vlag: "tour-done" };
  const errors = Steps.validateSteps(freshDesign(), skillNames, [step, { ...step }]);
  assert.ok(errors.some((error) => error.includes("test.same") && error.includes("twice")), errors.join(" | "));
});

test("a mistake in the design data's steps stops the start with a readable message", () => {
  const design = freshDesign();
  delete stepIn(design, "asc1.kills").aantal;
  const { code, printed } = catchStop(() => Steps.loadSteps(design, skillNames));
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\]/);
  assert.match(printed, /asc1\.kills[\s\S]*aantal/);
});

test("the real design data loads without stopping the start", () => {
  assert.equal(catchStop(() => Steps.loadSteps(freshDesign(), skillNames)).code, null);
});

test("without design data the steps cannot be checked, and the start stops", () => {
  const { code, printed } = catchStop(() => Steps.loadSteps(null, skillNames));
  assert.equal(code, 1);
  assert.match(printed, /\[ascendia\][\s\S]*design data/);
});

/** The engine attached to an api that answers only what this test gives it. */
function fakeEngine(named) {
  const handlers = {};
  const fakeApi = {
    core,
    persistAttribute() {},
    onPlayerLogin() {},
    onNpcDeath() {},
    onCustomEvent: (name, handler) => (handlers[name] = handler),
    emitCustomEvent: (name, request) => {
      if (name === "ascendia:design") request.design = freshDesign();
      if (name === "ascendia:steps") request.steps.push(...named);
    },
  };
  assert.equal(catchStop(() => Steps.register(fakeApi)).code, null, "the engine registers");
  return handlers;
}

test("once every plugin has loaded, a step a part names with a mistake stops the start", () => {
  const named = VALID_PART_STEPS();
  const handlers = fakeEngine(named);
  assert.equal(typeof handlers["plugins:loaded"], "function", "hooked on plugins:loaded");
  assert.equal(catchStop(() => handlers["plugins:loaded"]({})).code, null, "valid steps pass");
  named.push({ id: "test.broken", type: "minigame_wave", minigame: "bastion.standard" });
  const { code, printed } = catchStop(() => handlers["plugins:loaded"]({}));
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\][\s\S]*test\.broken[\s\S]*golf/);
});

test("the counters a part's steps read are named to the counters, so a wrong name stops the start there", () => {
  const named = [
    { id: "test.counter", type: "counter", teller: "forge.total", aantal: 3 },
    { id: "test.boss", type: "boss_kill", een_van: ["vexa", "shardback"], aantal: 1 },
    { id: "test.raid", type: "raid_clear", raid: "warfields", aantal: 1 },
    { id: "test.streak", type: "slayer_streak", aantal: 5 },
    { id: "test.flag", type: "flag", vlag: "tour-done" },
  ];
  const handlers = fakeEngine(named);
  assert.equal(typeof handlers["ascendia:counter-names"], "function", "answers ascendia:counter-names");
  const request = { names: [] };
  handlers["ascendia:counter-names"](request);
  for (const name of ["forge.total", "boss.vexa", "boss.shardback", "raid.warfields.easy", "raid.warfields.hard", "slayer.streak"]) {
    assert.ok(request.names.includes(name), `names ${name}: ${request.names.join(", ")}`);
  }
});
