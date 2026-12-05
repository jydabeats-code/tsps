// Run after `yarn build`: node --test tests/ascendia-guide-ui-sixty.test.cjs
// R0-017, 'Klaar als' 5: the guide's screen stays usable with sixty tiles. Here every key of
// unlocks.json has a tile, and three tiles are always open, each with long texts: every row still
// reaches the client within its packets, each tile is in the list of its own Ascension, and the
// lists and the panel scroll.
const assert = require("node:assert/strict");
const path = require("node:path");
const { test, before } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { PlayerSession } = require("../dist/net/PlayerSession");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");
const { CustomInterfaceRegistry } = require("../dist/game/interfaces/CustomInterfaceRegistry");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");
const Layout = require("../plugins/ascendia/guide/Layout.AscendiaGuide");

const { GROUP_ID, COMPONENT, ROW_SLOTS, DATA_PART_COMPONENTS, uid } = Layout;
/** A widget text packet carries at most 64 KB. */
const PACKET_BYTES = 65535;
const TILE_COUNT = 60;
const LONG = (what, index) => `${what} ${index}: ${"a long text that a part might write about what this is and why it matters. ".repeat(6)}`.trim();

let core;
const tiles = [];

function silently(fn) {
  const { info, error, warn } = console;
  console.info = () => {};
  console.error = () => {};
  console.warn = () => {};
  try {
    return fn();
  } finally {
    Object.assign(console, { info, error, warn });
  }
}

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  core.World.players = { search: () => null, forEach: () => {} };
  silently(() => Ascendia.register(PluginManager.createApi("Ascendia")));
  silently(() => Guide.register(PluginManager.createApi("AscendiaGuide")));
  const content = PluginManager.createApi("AscendiaTestSixty");
  const keys = DesignData.getDesign().unlocks.sleutels;
  const destination = { x: 3200, y: 3200 };
  keys.forEach((key, index) => tiles.push({ id: `sixty.key${index}`, key: key.id, description: LONG("Tile", index), reward: LONG("Reward", index), destination }));
  for (let index = keys.length; index < TILE_COUNT; index++) {
    tiles.push({ id: `sixty.open${index}`, alwaysOpen: true, name: `Always open part ${index}`, description: LONG("Tile", index), reward: LONG("Reward", index), destination });
  }
  for (const tile of tiles) {
    const request = { tile };
    silently(() => content.emitCustomEvent("ascendia:register-tile", request));
    assert.equal(request.registered, true, request.error);
  }
  silently(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
});

function login(username) {
  const channel = { kind: "test", remoteAddress: "127.0.0.1", isOpen: () => true, send: () => true, close() {}, onData() {}, onError() {}, onClose() {} };
  const player = new Player(new PlayerSession(channel));
  player.setIndex(9900);
  player.setUsername(username);
  player.setRights(core.PlayerRights.OWNER);
  player.sendMessage = () => {};
  const texts = new Map();
  const sender = player.getPacketSender();
  sender.sendSubInterface = () => sender;
  sender.sendString = (text, id) => {
    texts.set(id, text);
    return sender;
  };
  return Object.assign(player, { texts });
}

function open(player) {
  silently(() => CommandPacketListener.execute(player, "guide"));
  const rows = DATA_PART_COMPONENTS.flatMap((component) => JSON.parse(player.texts.get(uid(component)) ?? "[]"));
  const layout = JSON.parse(player.texts.get(uid(COMPONENT.LAYOUT)));
  return { rows, layout };
}

test("sixty tiles are registered: every key has one, and three are always open", () => {
  assert.equal(tiles.length, TILE_COUNT);
});

test("with sixty tiles every row reaches the client, each data part within one text packet", () => {
  const player = login("Sixty");
  const { rows } = open(player);
  for (const component of DATA_PART_COMPONENTS) {
    const text = player.texts.get(uid(component)) ?? "[]";
    assert.ok(Buffer.byteLength(text, "utf8") <= PACKET_BYTES, `part ${component} is ${Buffer.byteLength(text, "utf8")} bytes`);
  }
  const keys = DesignData.getDesign().unlocks.sleutels;
  const names = rows.map((row) => row.name);
  for (const key of keys) assert.equal(names.filter((name) => name === key.naam_en).length, 1, `${key.naam_en} is one row`);
  for (const tile of tiles.filter((each) => each.alwaysOpen)) assert.ok(names.includes(tile.name), `${tile.name} is a row`);
  const total = rows.reduce((bytes, row) => bytes + JSON.stringify(row).length, 0);
  assert.ok(total > PACKET_BYTES, `the rows (${total} bytes) need more than one packet, so the parts are tested`);
});

test("with sixty tiles each tile is in the list of its own Ascension, and the longest list scrolls", () => {
  const { rows, layout } = open(login("Lists"));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const design = DesignData.getDesign();
  for (const ascension of design.ascensions.ascensions) {
    const names = layout.tabs[ascension.nummer - 1].filter((entry) => typeof entry === "number").map((id) => byId.get(id).name);
    for (const key of design.unlocks.sleutels.filter((each) => each.ascension === ascension.nummer)) {
      assert.ok(names.includes(key.naam_en), `${key.naam_en} is under Ascension ${ascension.romeins}`);
    }
  }
  // 'Always open' comes after the Ascensions of the design data.
  const always = layout.tabs[design.ascensions.ascensions.length].filter((entry) => typeof entry === "number");
  assert.equal(always.length, TILE_COUNT - design.unlocks.sleutels.length);
  const longest = Math.max(...layout.tabs.map((tab) => tab.length));
  assert.ok(longest > ROW_SLOTS, `the longest list (${longest}) is longer than the pool of ${ROW_SLOTS} rows`);
  const definition = CustomInterfaceRegistry.get(GROUP_ID);
  assert.ok(Number.isInteger(definition.list.scrollbarComponent), "so the list has a scrollbar");
});

test("with long texts the panel's body says how high it is, so the panel scrolls instead of cutting text off", () => {
  const { rows } = open(login("Long"));
  for (const row of rows) {
    const lines = row.panel.body.split("<br>").length;
    const height = Number(row.panel.bodyHeight);
    assert.ok(height >= 12 * lines, `${row.name}: ${height}px holds ${lines} lines`);
  }
  const longest = Math.max(...rows.map((row) => Number(row.panel.bodyHeight)));
  const definition = CustomInterfaceRegistry.get(GROUP_ID);
  const view = definition.widgets.find((widget) => widget.uid === uid(COMPONENT.BODY_VIEW));
  assert.ok(longest > view.height, "a long body is higher than the panel, and its scroll region takes it");
});
