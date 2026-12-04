// Run after `yarn build`: node --test tests/ascendia-steps-command.test.cjs
// R0-014: `::asc flag <name>` sets a flag for tests, and `::asc info` shows the stand and the target of
// every step of the Climb the account is on. Flags and met steps are saved under named attributes and
// survive logging out. Other parts use the engine through custom events, described in the README; the
// guide loads no file of the core.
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
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");
const Steps = require("../plugins/ascendia/guide/Steps.AscendiaGuide");
const Flags = require("../plugins/ascendia/guide/Flags.AscendiaGuide");

const GUIDE_DIR = path.resolve(__dirname, "../plugins/ascendia/guide");
const CHAT_WIDTH = 80;
/** A flag a part says it sets, though no step reads it. */
const PART_FLAG = "test-flag";

let core, codec, content, reader;
let online = [];
let next = 7500;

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
  content.onCustomEvent("ascendia:flag-names", (request) => request.names.push(PART_FLAG));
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

/** Log out and in again: the real PlayerSave and JSON codec round trip, the same as a restart reads. */
function relog(player) {
  const written = JSON.stringify(PlayerSave.fromPlayer(player), codec.replacer.bind(codec));
  const again = login(player.getUsername());
  codec.hydratePlayerSave(JSON.parse(written, codec.reviver.bind(codec))).applyToPlayer(again);
  return { again, written };
}

function type(player, text) {
  silently(() => CommandPacketListener.execute(player, text));
}

const climbOf = (number) => DesignData.getDesign().ascensions.ascensions.find((ascension) => ascension.nummer === number);
const climbStep = (id) => DesignData.getDesign().ascensions.ascensions.flatMap((ascension) => ascension.climb).find((step) => step.id === id);

function stateOf(player, step) {
  const request = { player, step };
  reader.emitCustomEvent("ascendia:step-state", request);
  return request;
}

function setFlag(player, flag) {
  const request = { player, flag };
  silently(() => content.emitCustomEvent("ascendia:flag", request));
  return request;
}

function count(player, counter, by = 1) {
  content.emitCustomEvent("ascendia:count", { player, counter, by });
}

/** The lines of ::asc info that the guide adds; the core adds its own. */
const guideLines = (lines) => lines.filter((line) => /^(Climb of |asc\d+\.|Flags set: |Every Climb)/.test(line));

function info(player) {
  player.messages.length = 0;
  type(player, "asc info");
  return [...player.messages];
}

// 6. ::asc flag sets a flag for tests.

test("::asc flag <name> sets a flag, and the flag step is met", () => {
  const owner = login("Flagger");
  assert.equal(stateOf(owner, climbStep("asc1.modus")).met, false);
  type(owner, "asc flag mode-chosen");
  assert.deepEqual(owner.messages, ['Flag "mode-chosen" is set.']);
  assert.equal(stateOf(owner, climbStep("asc1.modus")).met, true);
  owner.messages.length = 0;
  type(owner, "asc flag MODE-CHOSEN");
  assert.deepEqual(owner.messages, ['Flag "mode-chosen" was already set.'], "a name in capitals is the same flag");
});

test("::asc flag with an unknown name or without a name says so and sets nothing", () => {
  const owner = login("Typo");
  type(owner, "asc flag mode-chosn");
  assert.equal(owner.messages.length, 1);
  assert.match(owner.messages[0], /Unknown flag "mode-chosn"/);
  assert.match(owner.messages[0], /mode-chosen/, "it names the flags there are");
  owner.messages.length = 0;
  type(owner, "asc flag");
  assert.deepEqual(owner.messages, ["Usage: ::asc flag <name>."]);
  assert.deepEqual(owner.getAttribute(Flags.FLAGS_ATTRIBUTE) ?? [], []);
});

test("::asc lists flag as a subcommand", () => {
  const owner = login("Lister");
  type(owner, "asc");
  assert.match(owner.messages.join("\n"), /\bflag\b/);
});

test("a part sets a flag with ascendia:flag; an unknown flag or no player is refused", () => {
  const player = login("Parted");
  assert.equal(setFlag(player, "order-member").set, true, "a flag a step reads");
  assert.equal(setFlag(player, PART_FLAG).set, true, "a flag a part named in ascendia:flag-names");
  const unknown = setFlag(player, "no-such-flag");
  assert.equal(unknown.set, undefined);
  assert.match(unknown.error, /no-such-flag/);
  assert.match(setFlag(null, "tour-done").error, /player/);
  assert.deepEqual([...player.getAttribute(Flags.FLAGS_ATTRIBUTE)].sort(), ["order-member", PART_FLAG].sort());
});

// 6. ::asc info shows the stand and target of every step of the Climb the account is on.

test("::asc info shows every step of Climb I with its stand and target", () => {
  const owner = login("Shower");
  count(owner, "kills.total", 3);
  type(owner, "asc flag tour-done");
  const lines = info(owner);
  const at = lines.indexOf("Climb of Ascension I: First Light");
  assert.ok(at >= 0, lines.join(" | "));
  const climb = climbOf(1).climb;
  assert.deepEqual(lines.slice(at + 1, at + 1 + climb.length), [
    "asc1.modus: 0/1",
    "asc1.rondleiding: 1/1, met",
    "asc1.kills: 3/10",
    "asc1.smeden: 0/1",
    "asc1.preset: 0/1",
  ]);
  for (const line of guideLines(lines)) assert.ok(line.length <= CHAT_WIDTH, `fits the chatbox: ${line}`);
});

test("::asc info shows a met step as met when its stand fell", () => {
  const owner = login("Faller");
  count(owner, "kills.total", 10);
  assert.ok(info(owner).includes("asc1.kills: 10/10, met"));
  type(owner, "asc counter kills.total 2");
  assert.ok(info(owner).includes("asc1.kills: 2/10, met"));
});

test("::asc info shows the Climb after the last completed Ascension, and says when a part does not report yet", () => {
  const owner = login("Climber");
  type(owner, "asc set 2");
  const lines = info(owner);
  assert.ok(lines.includes("Climb of Ascension III: Proven"), lines.join(" | "));
  assert.ok(lines.includes("asc3.bastion: 0/10 (no part reports minigame_wave yet)"), lines.join(" | "));
  assert.ok(lines.includes("asc3.streak: 0/10"));
  assert.ok(!lines.some((line) => line.startsWith("asc1.")), "not the Climbs before it");
  for (const line of guideLines(lines)) assert.ok(line.length <= CHAT_WIDTH, `fits the chatbox: ${line}`);
});

test("::asc info says when every Climb is completed", () => {
  const owner = login("Ascended");
  type(owner, `asc set ${DesignData.getDesign().ascensions.ascensions.length}`);
  const lines = info(owner);
  assert.ok(lines.includes("Every Climb is completed."), lines.join(" | "));
  assert.ok(!lines.some((line) => /^asc\d+\./.test(line)));
});

test("::asc info shows the flags that are set", () => {
  const owner = login("Flags");
  assert.ok(info(owner).includes("Flags set: none."));
  type(owner, "asc flag mode-chosen");
  type(owner, "asc flag order-member");
  assert.ok(info(owner).includes("Flags set: mode-chosen, order-member"));
});

// 8. Saved under named attributes; they survive logging out.

test("flags and met steps survive a relog and a restart", () => {
  const player = login("Saved");
  setFlag(player, "mode-chosen");
  count(player, "kills.total", 10);
  assert.equal(stateOf(player, climbStep("asc1.kills")).met, true);
  const { again, written } = relog(player);
  assert.match(written, /"ascendia-steps:flags"/, "the save file holds the flags");
  assert.match(written, /"ascendia-steps:met"/, "the save file holds the met steps");
  type(again, "asc counter kills.total 0");
  assert.equal(stateOf(again, climbStep("asc1.kills")).met, true, "the step stays met after the relog");
  assert.equal(stateOf(again, climbStep("asc1.modus")).met, true, "the flag is still set");
});

test("a new account saves no flags and no met steps", () => {
  const player = login("Fresh");
  PlayerSave.applyAttributeDefaults(player);
  const { again, written } = relog(player);
  assert.doesNotMatch(written, /ascendia-steps:/, "the start values are not written");
  assert.equal(stateOf(again, climbStep("asc1.modus")).met, false);
});

test("the attributes follow TSPS's rules: kebab-case, namespaced, declared once and saved with a start value", () => {
  const owners = [
    ["Steps.AscendiaGuide.js", "MET_ATTRIBUTE", Steps.MET_ATTRIBUTE],
    ["Flags.AscendiaGuide.js", "FLAGS_ATTRIBUTE", Flags.FLAGS_ATTRIBUTE],
  ];
  assert.notEqual(Steps.MET_ATTRIBUTE, Flags.FLAGS_ATTRIBUTE);
  for (const [file, constant, key] of owners) {
    assert.match(key, /^ascendia-steps:[a-z0-9]+(-[a-z0-9]+)*$/);
    const source = fs.readFileSync(path.join(GUIDE_DIR, file), "utf8");
    assert.equal(source.match(new RegExp(`const ${constant} = "`, "g"))?.length, 1, `${constant} is declared once`);
    assert.match(source, new RegExp(`persistAttribute\\(${constant}, \\[\\]\\)`), `${constant} is saved with start value []`);
  }
  for (const file of fs.readdirSync(GUIDE_DIR).filter((name) => name.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(GUIDE_DIR, file), "utf8");
    const typed = (source.match(/"ascendia-steps:/g) ?? []).length;
    assert.ok(typed <= 1, `${file} types an attribute key only in its constant`);
  }
});

// 9. Other parts use the engine through custom events: the README describes them.

test("guide/README.md describes the engine's events, its commands and where it saves", () => {
  const readme = fs.readFileSync(path.join(GUIDE_DIR, "README.md"), "utf8");
  const needed = [
    "ascendia:step-state",
    "ascendia:step-met",
    "ascendia:step-current",
    "ascendia:steps",
    "ascendia:flag",
    "ascendia:flag-names",
    "::asc flag",
    "::asc info",
    "ascendia-steps:met",
    "ascendia-steps:flags",
  ];
  for (const text of needed) assert.ok(readme.includes(text), `README names ${text}`);
  for (const name of DesignData.getDesign().ascensions.staptypes) assert.ok(readme.includes(`\`${name}\``), `README names step type ${name}`);
});

test("the guide loads no file of the core: it talks to it through custom events", () => {
  for (const file of fs.readdirSync(GUIDE_DIR).filter((name) => name.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(GUIDE_DIR, file), "utf8");
    for (const [, target] of source.matchAll(/require\(\s*["'`]([^"'`]+)["'`]\s*\)/g)) {
      assert.ok(target.startsWith("./") && !target.includes("/core/") && !target.includes(".."), `${file} requires ${target}`);
    }
  }
  const plugin = require(path.join(GUIDE_DIR, "AscendiaGuide.plugin.js"));
  assert.deepEqual(plugin.dependsOn, ["Ascendia"], "it loads after the core, and not without it");
});
