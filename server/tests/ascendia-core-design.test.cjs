// Run after `yarn build`: node --test tests/ascendia-core-design.test.cjs
// R0-007: the design data loads at startup and is checked. Unique ids, every reference
// resolves, every step type is known; a mistake stops the start with a readable message.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const { Skill } = require("../dist/game/model/Skill");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");

const DESIGN_DIR = path.resolve(__dirname, "../plugins/ascendia/data/design");
const SKILLS = Skill.values().map((skill) => skill.getName().toLowerCase());

const fresh = () => DesignData.readDesign(DESIGN_DIR);
const climbSteps = (design) => design.ascensions.ascensions.flatMap((ascension) => ascension.climb);
const stepOfType = (design, type) => {
  const step = climbSteps(design).find((each) => each.type === type);
  assert.ok(step, `the design data has a ${type} step`);
  return step;
};

/** Runs fn with process.exit and console.error caught; returns what the stop printed. */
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

test("the design data as it is has no mistakes", () => {
  assert.deepEqual(DesignData.validateDesign(fresh(), SKILLS), []);
});

test("the counts in the startup log come from the files", () => {
  const design = fresh();
  const counts = DesignData.countDesign(design);
  assert.deepEqual(counts, {
    keys: design.unlocks.sleutels.length,
    ascensions: design.ascensions.ascensions.length,
    steps: climbSteps(design).length,
  });
  assert.ok(counts.keys > 0 && counts.ascensions > 0 && counts.steps > 0);
});

// Each row breaks one thing in a copy of the real data; a message must name what broke (and, where
// another check would name it too, what kind of mistake it is).
const BROKEN = [
  ["a step id used twice", (d) => (climbSteps(d)[1].id = climbSteps(d)[0].id), (d) => climbSteps(d)[0].id],
  ["a key id used twice", (d) => (d.unlocks.sleutels[1].id = d.unlocks.sleutels[0].id), (d) => d.unlocks.sleutels[0].id],
  ["a small lock with a key's id", (d) => (d.unlocks.kleine_sloten[0].id = d.unlocks.sleutels[0].id), (d) => d.unlocks.sleutels[0].id],
  ["an Ascension number used twice", (d) => (d.ascensions.ascensions[1].nummer = d.ascensions.ascensions[0].nummer), () => "Ascension"],
  ["a boss key used twice", (d) => (d.content.bosses[1].key = d.content.bosses[0].key), (d) => d.content.bosses[0].key],
  ["an unknown step type", (d) => (climbSteps(d)[0].type = "dance_off"), () => "dance_off"],
  ["a step type a Climb may not use", (d) => (climbSteps(d)[0].type = d.ascensions.verboden_op_climb[0]), (d) => d.ascensions.verboden_op_climb[0]],
  ["an unknown boss", (d) => (stepOfType(d, "boss_kill").boss = "no_such_boss"), () => "no_such_boss"],
  ["an unknown raid", (d) => (stepOfType(d, "raid_clear").een_van = ["no_such_raid"]), () => "no_such_raid"],
  ["a raid mode the raid does not have", (d) => (d.unlocks.kleine_sloten.find((lock) => lock.vereist.type === "raid_clear").vereist.stand = "mythic"), () => "mythic"],
  ["an unknown minigame", (d) => (stepOfType(d, "minigame_wave").minigame = "no_such_minigame"), () => "no_such_minigame"],
  ["an unknown gear set", (d) => (stepOfType(d, "own_set").een_van = ["no_such_set"]), () => "no_such_set"],
  ["an unknown skill", (d) => (stepOfType(d, "skill_level").een_van = ["juggling"]), () => "juggling"],
  ["an Ascension that opens an unknown key", (d) => d.ascensions.ascensions[0].opent.push("no.such.key"), () => "no.such.key"],
  ["a key of an unknown Ascension", (d) => (d.unlocks.sleutels[0].ascension = 99), () => "99"],
  ["a small lock with an unknown parent", (d) => (d.unlocks.kleine_sloten[0].ouder = "no.such.parent"), () => "no.such.parent"],
  ["content with an unknown key", (d) => (d.content.bosses[0].sleutel = "boss.nobody"), () => "boss.nobody"],
  [
    "a step that names no boss (a typo in the field name)",
    (d) => {
      const step = stepOfType(d, "boss_kill");
      step.bos = step.boss ?? step.een_van;
      delete step.boss;
      delete step.een_van;
    },
    (d) => stepOfType(d, "boss_kill").id,
  ],
  [
    "a key whose Ascension is not the one that opens it",
    (d) => {
      const key = d.unlocks.sleutels[0];
      key.ascension = d.ascensions.ascensions.find((ascension) => ascension.nummer !== key.ascension).nummer;
    },
    (d) => d.unlocks.sleutels[0].id,
  ],
  [
    "a key no Ascension opens",
    (d) => {
      const id = d.unlocks.sleutels[0].id;
      for (const ascension of d.ascensions.ascensions) ascension.opent = ascension.opent.filter((key) => key !== id);
    },
    (d) => [d.unlocks.sleutels[0].id, "does not open"],
  ],
  [
    "a key two Ascensions open",
    (d) => {
      const key = d.unlocks.sleutels[0];
      d.ascensions.ascensions.find((ascension) => ascension.nummer !== key.ascension).opent.push(key.id);
    },
    (d) => [d.unlocks.sleutels[0].id, "twice"],
  ],
  ["two id blocks for one task", (d) => (d.idBlocks.blokken[1].taak = d.idBlocks.blokken[0].taak), (d) => d.idBlocks.blokken[0].taak],
  ["an id block that is not a whole block", (d) => (d.idBlocks.blokken[0].tot -= 1), (d) => d.idBlocks.blokken[0].taak],
  ["an id block off the grid", (d) => ((d.idBlocks.blokken[0].van += 1), (d.idBlocks.blokken[0].tot += 1)), (d) => d.idBlocks.blokken[0].taak],
];

for (const [what, breakIt, named] of BROKEN) {
  test(`a mistake is found: ${what}`, () => {
    const design = fresh();
    // One message names all of these: what broke, and where needed what kind of mistake it is.
    const names = [named(design)].flat().map(String);
    breakIt(design);
    const errors = DesignData.validateDesign(design, SKILLS);
    assert.ok(errors.length > 0, "the mistake is reported");
    assert.ok(
      errors.some((error) => names.every((name) => error.includes(name))),
      `a message names ${names.join(" and ")}: ${errors.join(" | ")}`,
    );
  });
}

test("a mistake in the design data stops the start with a readable message", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ascendia-design-"));
  try {
    for (const file of fs.readdirSync(DESIGN_DIR)) fs.copyFileSync(path.join(DESIGN_DIR, file), path.join(dir, file));
    const design = DesignData.readDesign(dir);
    stepOfType(design, "boss_kill").boss = "no_such_boss";
    fs.writeFileSync(path.join(dir, "ascensions.json"), JSON.stringify(design.ascensions));
    const { code, printed } = catchStop(() => DesignData.loadDesign(dir, SKILLS));
    assert.equal(code, 1, "the process stops with exit code 1");
    assert.match(printed, /\[ascendia\]/);
    assert.match(printed, /no_such_boss/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a design file that is not valid JSON stops the start and names the file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ascendia-design-"));
  try {
    for (const file of fs.readdirSync(DESIGN_DIR)) fs.copyFileSync(path.join(DESIGN_DIR, file), path.join(dir, file));
    fs.writeFileSync(path.join(dir, "unlocks.json"), "{ not json");
    const { code, printed } = catchStop(() => DesignData.loadDesign(dir, SKILLS));
    assert.equal(code, 1);
    assert.match(printed, /unlocks\.json/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a mistake really ends the process, with exit code 1 and the message on screen", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ascendia-design-"));
  try {
    for (const file of fs.readdirSync(DESIGN_DIR)) fs.copyFileSync(path.join(DESIGN_DIR, file), path.join(dir, file));
    fs.writeFileSync(path.join(dir, "unlocks.json"), "{ not json");
    const module = require.resolve("../plugins/ascendia/core/DesignData.Ascendia");
    const script = `require(${JSON.stringify(module)}).loadDesign(${JSON.stringify(dir)}, []); console.log("still running");`;
    const run = spawnSync(process.execPath, ["-e", script], { encoding: "utf8" });
    assert.equal(run.status, 1, run.stderr);
    assert.match(run.stderr, /\[ascendia\][\s\S]*unlocks\.json/);
    assert.doesNotMatch(run.stdout, /still running/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("valid design data loads, logs its counts and does not stop the start", () => {
  const info = console.info;
  const logged = [];
  console.info = (...args) => logged.push(args.join(" "));
  let result;
  try {
    const { code } = catchStop(() => (result = DesignData.loadDesign(DESIGN_DIR, SKILLS)));
    assert.equal(code, null, "no stop");
  } finally {
    console.info = info;
  }
  const { keys, ascensions, steps } = DesignData.countDesign(fresh());
  assert.ok(result, "the design is returned");
  assert.equal(DesignData.getDesign(), result, "and kept for the other parts");
  assert.ok(Object.isFrozen(result.unlocks.sleutels[0]), "frozen, so no part can change it for the others");
  assert.ok(result.lexicon && result.lexicon.namen, "the lexicon comes along for the names a player sees");
  const line = logged.find((each) => each.startsWith("[ascendia]"));
  assert.ok(line, "a startup line is logged");
  assert.match(line, new RegExp(`${keys} keys`));
  assert.match(line, new RegExp(`${ascensions} Ascensions`));
  assert.match(line, new RegExp(`${steps} steps`));
});
