// Run after `yarn build`: node --test tests/ascendia-core-plugin.test.cjs
// R0-007: Ascendia.plugin.js is the one entry point and its register only attaches; world.json
// turns Ascendia on; core/README.md describes how parts attach; other parts reach the core through
// custom events, not requires. R0-008: what the core keeps per player, it keeps only in named,
// saved attributes (server/AGENTS.md, rule 14).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { PluginManager, resolvePluginEnabled } = require("../dist/plugins/PluginManager");

const ASCENDIA_DIR = path.resolve(__dirname, "../plugins/ascendia");
const CORE_DIR = path.join(ASCENDIA_DIR, "core");
const PLUGIN_FILE = path.join(CORE_DIR, "Ascendia.plugin.js");
const WORLD = require("../data/definitions/world.json");

const coreSources = () =>
  fs
    .readdirSync(CORE_DIR)
    .filter((name) => name.endsWith(".js"))
    .map((name) => ({ name, source: fs.readFileSync(path.join(CORE_DIR, name), "utf8") }));

function jsFilesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return jsFilesUnder(full);
    return /\.(c?js)$/.test(entry.name) ? [full] : [];
  });
}

test("Ascendia.plugin.js is the core's one entry point", () => {
  assert.ok(fs.existsSync(PLUGIN_FILE));
  const plugins = fs.readdirSync(CORE_DIR).filter((name) => name.endsWith(".plugin.js"));
  assert.deepEqual(plugins, ["Ascendia.plugin.js"]);
  const Ascendia = require(PLUGIN_FILE);
  assert.equal(Ascendia.name, "Ascendia");
  assert.equal(typeof Ascendia.register, "function");
});

test("register only attaches: one line per part, and every part is attached", () => {
  const source = fs.readFileSync(PLUGIN_FILE, "utf8");
  const body = source.match(/register\(api\)\s*\{([\s\S]*?)\n\s*\},/);
  assert.ok(body, "register(api) { ... } found");
  const lines = body[1].split("\n").map((line) => line.trim()).filter(Boolean);
  assert.ok(lines.length > 0);
  for (const line of lines) {
    assert.match(line, /^require\("\.\/[A-Za-z]+\.Ascendia"\)\.register\(api\);$/, `only attach lines in register: ${line}`);
  }
  const attached = lines.map((line) => line.match(/"\.\/([A-Za-z]+\.Ascendia)"/)[1]).sort();
  // A part is a unit file with a register of its own; a helper without one is not attached.
  const parts = fs
    .readdirSync(CORE_DIR)
    .filter((name) => name.endsWith(".Ascendia.js"))
    .filter((name) => typeof require(path.join(CORE_DIR, name)).register === "function")
    .map((name) => name.replace(/\.js$/, ""))
    .sort();
  assert.deepEqual(attached, parts, "every part file is attached");
});

test("world.json turns Ascendia on; without it Ascendia stays off", () => {
  const Ascendia = require(PLUGIN_FILE);
  assert.equal(Ascendia.enabled, false, "off unless a world turns it on");
  assert.equal(WORLD.plugins.Ascendia, true, "world.json turns it on");
  const on = PluginManager.parsePluginSwitches(WORLD);
  assert.equal(resolvePluginEnabled(on.switches, on.defaultEnabled, Ascendia.name, "Ascendia.plugin.js", Ascendia.enabled), true);
  const off = PluginManager.parsePluginSwitches({ plugins: {} });
  assert.equal(resolvePluginEnabled(off.switches, off.defaultEnabled, Ascendia.name, "Ascendia.plugin.js", Ascendia.enabled), false);
});

test("core/README.md describes the one entry point and how parts attach", () => {
  const readme = fs.readFileSync(path.join(CORE_DIR, "README.md"), "utf8");
  for (const needed of ["Ascendia.plugin.js", "ascendia:design", "ascendia:info", "ascendia:command", "ascendia:subcommands", "dependsOn"]) {
    assert.ok(readme.includes(needed), `README names ${needed}`);
  }
});

test("other parts get the design data through an event", () => {
  const Ascendia = require(PLUGIN_FILE);
  Ascendia.register(PluginManager.createApi("Ascendia"));
  const other = PluginManager.createApi("AscendiaEventReader");
  const request = { design: null };
  other.emitCustomEvent("ascendia:design", request);
  const unlocks = require("../plugins/ascendia/data/design/unlocks.json");
  assert.ok(request.design, "the core answered");
  assert.equal(request.design.unlocks.sleutels.length, unlocks.sleutels.length);
});

test("no Ascendia file outside the core requires a core file", () => {
  const outside = jsFilesUnder(ASCENDIA_DIR).filter((file) => !file.startsWith(CORE_DIR + path.sep));
  for (const file of outside) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /require\([^)]*core\//, `${path.relative(ASCENDIA_DIR, file)} requires the core`);
  }
});

test("the core requires only its own files and Node's", () => {
  for (const { name, source } of coreSources()) {
    for (const [, target] of source.matchAll(/require\("([^"]+)"\)/g)) {
      assert.ok(target.startsWith("./") || ["fs", "path", "node:fs", "node:path"].includes(target), `${name} requires ${target}`);
    }
  }
});

test("the core keeps per-player data only in named attributes, each saved with a start value", () => {
  const ATTRIBUTE_KEY = /^ascendia-[a-z0-9]+(-[a-z0-9]+)*:[a-z0-9]+(-[a-z0-9]+)*$/;
  const declaredIn = new Map();
  for (const { name, source } of coreSources()) {
    const constants = [...source.matchAll(/const ([A-Z][A-Z_]*_ATTRIBUTE) = "([^"]*)"/g)];
    for (const [, constant, key] of constants) {
      assert.match(key, ATTRIBUTE_KEY, `${name}: ${constant} is kebab-case and namespaced ascendia-<part>:`);
      assert.ok(!declaredIn.has(key), `${key} is declared once, not in both ${declaredIn.get(key)} and ${name}`);
      declaredIn.set(key, name);
      assert.match(source, new RegExp(`persistAttribute\\(${constant}, [^)]+\\)`), `${name}: ${constant} is saved with a start value`);
    }
    const declared = new Set(constants.map(([, constant]) => constant));
    for (const [, argument] of source.matchAll(/persistAttribute\(([^,)]*)/g)) {
      assert.ok(declared.has(argument.trim()), `${name}: persistAttribute(${argument}) saves a *_ATTRIBUTE constant declared in the file`);
    }
    assert.doesNotMatch(source, /\b(?:set|get)Attribute\(\s*["'`]/, `${name}: an attribute key is typed in place, not in its constant`);
    assert.equal((source.match(/["'`]ascendia-[a-z0-9-]*:/g) ?? []).length, constants.length, `${name}: an Ascendia attribute key appears outside its constant`);
    if (/\bsetAttribute\(/.test(source)) assert.ok(constants.length > 0, `${name} sets player attributes but declares none to save`);
  }
});
