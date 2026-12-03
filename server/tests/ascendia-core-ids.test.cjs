// Run after `yarn build`: node --test tests/ascendia-core-ids.test.cjs
// R0-007: item ids follow the design's id-blokken.json; NPCs, objects and models get blocks of
// their own from core/data/id-blokken.json. An Ascendia custom id outside the blocks, or an id
// used twice, stops the start.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test, before } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { CacheDefinitions } = require("../dist/game/cache/CacheDefinitions");
const { Skill } = require("../dist/game/model/Skill");

const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const IdBlocks = require("../plugins/ascendia/core/IdBlocks.Ascendia");
const DESIGN_BLOCKS = require("../plugins/ascendia/data/design/id-blokken.json");
const CORE_BLOCKS = require("../plugins/ascendia/core/data/id-blokken.json");
const CUSTOM_ITEMS = require("../data/definitions/custom-items.json");

const DESIGN_DIR = path.resolve(__dirname, "../plugins/ascendia/data/design");
const SKILLS = Skill.values().map((skill) => skill.getName().toLowerCase());
const KINDS = ["item", "npc", "object", "model"];
const blocks = IdBlocks.blocksFor(DESIGN_BLOCKS, CORE_BLOCKS);
const first = (kind) => blocks[kind][0].van;
const pastLast = (kind) => blocks[kind].at(-1).tot + 1;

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

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
});

test("item blocks are the design's blocks; every task gets a block of each kind", () => {
  assert.deepEqual(
    blocks.item.map(({ taak, van, tot }) => ({ taak, van, tot })),
    DESIGN_BLOCKS.blokken.map(({ taak, van, tot }) => ({ taak, van, tot })),
  );
  for (const kind of ["npc", "object", "model"]) {
    const { start, grootte } = CORE_BLOCKS[kind];
    assert.equal(blocks[kind].length, blocks.item.length, `${kind}: one block per task`);
    blocks[kind].forEach((block, index) => {
      assert.equal(block.taak, blocks.item[index].taak, `${kind}: same task order as the items`);
      assert.equal(block.tot - block.van + 1, grootte, `${kind}: ${grootte} ids per block`);
      assert.ok(block.van >= start, `${kind}: from ${start}`);
      if (index > 0) assert.ok(block.van > blocks[kind][index - 1].tot, `${kind}: blocks do not overlap`);
    });
  }
});

test("every block fits in what the game allows, above the cache's own ids", () => {
  const counts = CacheDefinitions.getBaseCounts();
  const floor = { item: Math.max(DESIGN_BLOCKS.start, counts.items), npc: Math.max(50000, counts.npcs), object: Math.max(50000, counts.objects), model: 1000000 };
  const ceiling = { item: 65022, npc: 65534, object: 65534, model: Infinity };
  for (const kind of KINDS) {
    assert.ok(first(kind) >= floor[kind], `${kind} blocks start at ${first(kind)}, the cache reaches ${floor[kind]}`);
    assert.ok(pastLast(kind) - 1 <= ceiling[kind], `${kind} blocks end at ${pastLast(kind) - 1}, the limit is ${ceiling[kind]}`);
  }
});

test("the custom items and definitions there are now pass", () => {
  assert.deepEqual(IdBlocks.checkIds(CUSTOM_ITEMS, CacheDefinitions.getCustomDefinitions(), blocks), []);
});

test("ids inside the blocks pass, and TSPS's own ids below them are left alone", () => {
  const items = [{ id: 50000, models: { 1000000: "a.dat" } }, { id: first("item"), models: { [first("model")]: "b.dat" } }];
  const definitions = [
    { kind: "npc", id: first("npc") },
    { kind: "loc", id: first("object") },
    { kind: "npc", id: 50001 },
  ];
  assert.deepEqual(IdBlocks.checkIds(items, definitions, blocks), []);
});

const OUTSIDE = [
  ["an item", () => [[{ id: pastLast("item") }], []], () => pastLast("item")],
  ["an item made as a definition", () => [[], [{ kind: "item", id: pastLast("item") }]], () => pastLast("item")],
  ["an NPC", () => [[], [{ kind: "npc", id: pastLast("npc") }]], () => pastLast("npc")],
  ["an object", () => [[], [{ kind: "loc", id: pastLast("object") }]], () => pastLast("object")],
  ["a model", () => [[{ id: first("item"), models: { [pastLast("model")]: "c.dat" } }], []], () => pastLast("model")],
];

for (const [what, input, id] of OUTSIDE) {
  test(`${what} outside the blocks is reported`, () => {
    const [items, definitions] = input();
    const problems = IdBlocks.checkIds(items, definitions, blocks);
    assert.equal(problems.length, 1, problems.join(" | "));
    assert.ok(problems[0].includes(String(id())), problems[0]);
  });
}

const TWICE = [
  ["an item id in custom-items twice", [{ id: first("item") }, { id: first("item") }], [], () => first("item")],
  ["an item id in custom-items and as a definition", [{ id: first("item") }], [{ kind: "item", id: first("item") }], () => first("item")],
  ["a model id twice", [{ id: first("item"), models: { [first("model")]: "a.dat" } }, { id: first("item") + 1, models: { [first("model")]: "b.dat" } }], [], () => first("model")],
];

for (const [what, items, definitions, id] of TWICE) {
  test(`${what} is reported`, () => {
    const problems = IdBlocks.checkIds(items, definitions, blocks);
    assert.ok(problems.some((problem) => problem.includes(String(id())) && /twice/.test(problem)), problems.join(" | "));
  });
}

test("the check runs once every plugin has loaded, and a bad id stops the start", () => {
  DesignData.loadDesign(DESIGN_DIR, SKILLS);
  const handlers = {};
  const fakeApi = {
    core: {
      CacheDefinitions: { getCustomDefinitions: () => [{ kind: "npc", id: pastLast("npc"), baseId: null, fields: {} }] },
      GameConstants: { DEFINITIONS_DIRECTORY: "./data/definitions/" },
    },
    onCustomEvent: (name, handler) => (handlers[name] = handler),
  };
  IdBlocks.register(fakeApi);
  assert.equal(typeof handlers["plugins:loaded"], "function", "hooked on plugins:loaded");
  const { code, printed } = catchStop(() => handlers["plugins:loaded"]({}));
  assert.equal(code, 1, "the process stops with exit code 1");
  assert.match(printed, /\[ascendia\]/);
  assert.ok(printed.includes(String(pastLast("npc"))), printed);
});

// custom-items.json is read from the file itself: when an id is in it twice, the item loader refuses
// the whole file and the list in memory no longer shows the duplicate.
const ITEMS_IN_FILE = [
  ["an item id twice", () => [{ id: first("item") }, { id: first("item") }], () => first("item")],
  ["an item outside the blocks", () => [{ id: pastLast("item") }], () => pastLast("item")],
];

for (const [what, rows, id] of ITEMS_IN_FILE) {
  test(`custom-items.json with ${what} stops the start`, () => {
    DesignData.loadDesign(DESIGN_DIR, SKILLS);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ascendia-items-"));
    try {
      fs.writeFileSync(path.join(dir, "custom-items.json"), JSON.stringify(rows()));
      const handlers = {};
      IdBlocks.register({
        core: { CacheDefinitions: { getCustomDefinitions: () => [] }, GameConstants: { DEFINITIONS_DIRECTORY: dir } },
        onCustomEvent: (name, handler) => (handlers[name] = handler),
      });
      const { code, printed } = catchStop(() => handlers["plugins:loaded"]({}));
      assert.equal(code, 1);
      assert.ok(printed.includes(String(id())), printed);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

test("with good ids the check does not stop the start", () => {
  DesignData.loadDesign(DESIGN_DIR, SKILLS);
  const handlers = {};
  IdBlocks.register({
    core: { CacheDefinitions: { getCustomDefinitions: () => [] }, GameConstants: { DEFINITIONS_DIRECTORY: "./data/definitions/" } },
    onCustomEvent: (name, handler) => (handlers[name] = handler),
  });
  const info = console.info;
  console.info = () => {};
  try {
    assert.equal(catchStop(() => handlers["plugins:loaded"]({})).code, null);
  } finally {
    console.info = info;
  }
});
