// Run after `yarn build`: node --test tests/ascendia-core-command.test.cjs
// R0-007: ::asc, rank OWNER, takes subcommands; ::asc info shows what each part reports.
// Every use is logged, and on production the command does not exist.
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before, beforeEach } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const Command = require("../plugins/ascendia/core/Command.Ascendia");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");

const NO_PERMISSION = "You do not have permission to use this command.";
let core, Rights;
let online = [];

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  Rights = core.PlayerRights;
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  Ascendia.register(PluginManager.createApi("Ascendia"));

  // A later Ascendia part, attached the way the README says: through custom events only.
  const part = PluginManager.createApi("AscendiaTestPart");
  part.onCustomEvent("ascendia:info", (request) => request.lines.push("Test part: ready"));
  part.onCustomEvent("ascendia:subcommands", (request) => request.names.push("ping"));
  part.onCustomEvent("ascendia:command", (request) => {
    if (request.sub !== "ping") return;
    request.handled = true;
    request.player.sendMessage(`pong ${request.args.join(" ")}`.trim());
  });
});

beforeEach(() => {
  online = [];
});

function login(username, rights) {
  const player = new Player(null);
  player.setUsername(username);
  player.setRights(rights);
  const messages = [];
  const sender = new Proxy({}, { get: () => () => sender });
  player.getPacketSender = () => sender;
  player.sendMessage = (text) => messages.push(text);
  online.push(player);
  return Object.assign(player, { messages });
}

/** Typing ::text in the chatbox; returns what was logged with console.info meanwhile. */
function type(player, text) {
  const info = console.info;
  const logged = [];
  console.info = (...args) => logged.push(args.join(" "));
  try {
    CommandPacketListener.execute(player, text);
  } finally {
    console.info = info;
  }
  return logged;
}

test("::asc info shows what each part reports, for an owner", () => {
  const owner = login("Owner", Rights.OWNER);
  type(owner, "asc info");
  const { keys, ascensions, steps } = DesignData.countDesign(DesignData.getDesign());
  const all = owner.messages.join("\n");
  assert.match(all, new RegExp(`${keys} keys, ${ascensions} Ascensions, ${steps} steps`), "the design data reports its counts");
  assert.match(all, /Id blocks/, "the id blocks report");
  assert.ok(owner.messages.includes("Test part: ready"), "a later part's line is shown");
});

test("without the owner rank ::asc is refused", () => {
  const admin = login("Admin", Rights.ADMINISTRATOR);
  const player = login("Player", Rights.NONE);
  type(admin, "asc info");
  type(player, "asc info");
  assert.deepEqual(admin.messages, [NO_PERMISSION]);
  assert.deepEqual(player.messages, [NO_PERMISSION]);
});

test("every use of ::asc is logged, with who and what", () => {
  const owner = login("Owner", Rights.OWNER);
  const logged = type(owner, "asc info");
  assert.ok(logged.some((line) => line.startsWith("[ascendia]") && line.includes("Owner") && line.includes("::asc info")), logged.join(" | "));
  const again = type(owner, "asc ping 1 2");
  assert.ok(again.some((line) => line.includes("Owner") && line.includes("::asc ping 1 2")), again.join(" | "));
});

test("::asc on its own lists the subcommands, a part's own included", () => {
  const owner = login("Owner", Rights.OWNER);
  type(owner, "asc");
  const all = owner.messages.join("\n");
  assert.match(all, /\binfo\b/);
  assert.match(all, /\bping\b/);
});

test("a part handles its own subcommand", () => {
  const owner = login("Owner", Rights.OWNER);
  type(owner, "asc ping 1 2");
  assert.deepEqual(owner.messages, ["pong 1 2"]);
});

test("an unknown subcommand says so", () => {
  const owner = login("Owner", Rights.OWNER);
  type(owner, "asc dance");
  assert.equal(owner.messages.length, 1);
  assert.match(owner.messages[0], /dance/);
  assert.match(owner.messages[0], /::asc/);
});

test("::asc is registered for owners off production, and not at all on production", () => {
  const registered = (production) => {
    const was = Server.PRODUCTION;
    const calls = [];
    Server.PRODUCTION = production;
    try {
      Command.register({ core, registerCommand: (...args) => calls.push(args), onCustomEvent() {} });
    } finally {
      Server.PRODUCTION = was;
    }
    return calls;
  };
  const development = registered(false);
  assert.equal(development.length, 1);
  assert.equal(development[0][0], "asc");
  assert.equal(development[0][2], Rights.OWNER);
  assert.deepEqual(registered(true), [], "production: no ::asc");
});
