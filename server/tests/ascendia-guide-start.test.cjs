// Run after `yarn build`: node --test tests/ascendia-guide-start.test.cjs
// R0-015: once every plugin has loaded, the guide checks what parts registered against each other: a
// tile's Trail must be registered, a Trail must not reach itself through path_complete steps, and the
// step engine checks every Trail step. A mistake stops the start with a readable message.
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");

const steps = (id, ...more) => [{ id: `${id}.flag`, type: "flag", vlag: "tour-done", tekst_en: "Follow the tour" }, ...more];

/** Each registration is valid on its own; together they hold every mistake the start must catch. */
const TILES = [
  { id: "test.lost", key: "system.orders", description: "Orders.", reward: "A group.", destination: { x: 3200, y: 3200 }, trail: "test.nowhere" },
];
const TRAILS = [
  { id: "test.ring.a", name: "Ring A", ascension: 1, steps: steps("test.ring.a", { id: "test.ring.a.b", type: "path_complete", trail: "test.ring.b", tekst_en: "Complete Ring B" }) },
  { id: "test.ring.b", name: "Ring B", ascension: 1, steps: steps("test.ring.b", { id: "test.ring.b.a", type: "path_complete", trail: "test.ring.a", tekst_en: "Complete Ring A" }) },
  { id: "test.self", name: "Self", ascension: 2, steps: steps("test.self", { id: "test.self.self", type: "path_complete", trail: "test.self", tekst_en: "Complete Self" }) },
  { id: "test.dangling", name: "Dangling", ascension: 2, steps: steps("test.dangling", { id: "test.dangling.next", type: "path_complete", trail: "test.missing", tekst_en: "Complete Missing" }) },
  { id: "test.wrongtype", name: "Wrong type", ascension: 3, steps: [{ id: "test.wrongtype.one", type: "wear_set", tekst_en: "Wear a set" }] },
  { id: "test.taken", name: "Taken", ascension: 3, steps: [{ id: "asc1.kills", type: "counter", teller: "kills.total", aantal: 3, tekst_en: "Defeat three monsters" }] },
];

let stop;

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
  } catch (failure) {
    if (code === null) throw failure;
  } finally {
    process.exit = exit;
    console.error = error;
    console.info = info;
  }
  return { code, printed: printed.join("\n") };
}

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  PluginManager.getCoreApi();
  const content = PluginManager.createApi("AscendiaTestContent");
  const registering = catchStop(() => {
    Ascendia.register(PluginManager.createApi("Ascendia"));
    Guide.register(PluginManager.createApi("AscendiaGuide"));
    for (const tile of TILES) {
      const request = { tile };
      content.emitCustomEvent("ascendia:register-tile", request);
      assert.equal(request.registered, true, `${tile.id}: ${request.error}`);
    }
    for (const trail of TRAILS) {
      const request = { trail };
      content.emitCustomEvent("ascendia:register-trail", request);
      assert.equal(request.registered, true, `${trail.id}: ${request.error}`);
    }
  });
  assert.equal(registering.code, null, `each registration is valid on its own: ${registering.printed}`);
  stop = catchStop(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
});

test("the start stops when what parts registered does not fit together", () => {
  assert.equal(stop.code, 1);
});

const FOUND = [
  ["a tile whose Trail no part registered", ["test.lost", "test.nowhere"]],
  ["two Trails that reach each other", ["test.ring.a", "test.ring.b", "itself"]],
  ["a Trail that reaches itself", ["test.self", "itself"]],
  ["a path_complete step for a Trail no part registered", ["test.dangling.next", "test.missing"]],
  ["a Trail step of an unknown type", ["test.wrongtype.one", "wear_set"]],
  ["a Trail step with the id of a Climb step", ["asc1.kills", "twice"]],
];

for (const [what, names] of FOUND) {
  test(`the message names ${what}`, () => {
    const lines = stop.printed.split("\n");
    assert.ok(lines.some((line) => names.every((name) => line.includes(name))), `a line names ${names.join(" and ")}:\n${stop.printed}`);
  });
}
