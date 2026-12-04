// Run after `yarn build`: node --test tests/ascendia-guide-ui.test.cjs
// R0-017: the guide's screen, The Ascent. A custom interface the server registers: on the left the ten
// Ascensions with their state, in the middle the tiles of the chosen Ascension and its Climb, on the
// right the chosen tile or step with what it is, what it takes, how far the player is and what it gives.
// It opens with ::guide, through the lock message's 'Open The Ascent' and through ascendia:open-guide
// (Warden Elyra, R0-019), each time on the right Ascension and tile.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test, before, beforeEach } = require("node:test");

const { Server } = require("../dist/Server");
Server.installProductionPathResolver();
const { CachePipeline } = require("../dist/game/cache/CachePipeline");
const { PluginManager } = require("../dist/plugins/PluginManager");
const { Player } = require("../dist/game/entity/impl/player/Player");
const { PlayerSession } = require("../dist/net/PlayerSession");
const { CommandPacketListener } = require("../dist/net/packet/impl/CommandPacketListener");
const { MultiChatboxPrompt } = require("../dist/game/model/menu/MultiChatboxPrompt");
const { CustomInterfaceRegistry } = require("../dist/game/interfaces/CustomInterfaceRegistry");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");
const Guide = require("../plugins/ascendia/guide/AscendiaGuide.plugin");
const Layout = require("../plugins/ascendia/guide/Layout.AscendiaGuide");
const Panel = require("../plugins/ascendia/guide/Panel.AscendiaGuide");

const { GROUP_ID, MAIN_MODAL_UID, COMPONENT, MAX_TABS, ROW_SLOTS, DATA_PART_COMPONENTS, uid } = Layout;
const GUIDE_DIR = path.resolve(__dirname, "../plugins/ascendia/guide");
const PLUGINS_DIR = path.resolve(__dirname, "../plugins");
/** 'Always open' comes after the Ascensions of the design data; set once the design has loaded. */
let ALWAYS_OPEN_TAB;
const SECTIONS = ["About", "Requirements", "Progress", "Reward"];

// What a stand-in part registers. Names and texts here are test fixtures, never shown in play.
const DESTINATION = { x: 3200, y: 3200, level: 0 };
const tile = (fields) => ({ description: "What it is.", reward: "What it gives.", destination: { ...DESTINATION }, ...fields });
const BANK = tile({ id: "test.bank", alwaysOpen: true, name: "Bank", description: "Keep your items safe." });
const TELEPORTS = tile({ id: "test.teleports", key: "travel.network", trail: "test.travel", description: "Travel far and fast.", reward: "Teleports everywhere." });
const BOONS = tile({ id: "test.boons", key: "system.boons", description: "Lasting perks.", reward: "Boons to pick." });
const VEXA = tile({ id: "test.vexa", key: "boss.vexa", description: "A greater foe.", reward: "Her drops." });
const SKYHOLD = tile({ id: "test.skyhold", key: "raid.skyhold", description: "A raid in the sky.", reward: "Raid loot." });
const TRAIL = {
  id: "test.travel",
  name: "Getting around",
  ascension: 1,
  steps: [{ id: "test.travel.kills", type: "counter", teller: "kills.total", aantal: 3, tekst_en: "Defeat three monsters" }],
};
const VEXA_COMMAND = "proofvexa";
const HARD_COMMAND = "proofhard";

let core, content;
let online = [];
let next = 9600;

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

/** Runs fn with console.error caught; returns what it printed. */
function printedBy(fn) {
  const error = console.error;
  const printed = [];
  console.error = (...args) => printed.push(args.map(String).join(" "));
  try {
    fn();
  } finally {
    console.error = error;
  }
  return printed.join("\n");
}

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  silently(() => Ascendia.register(PluginManager.createApi("Ascendia")));
  silently(() => Guide.register(PluginManager.createApi("AscendiaGuide")));
  // A later part, attached the way the README says: tiles and a Trail in its own register, and two
  // entrances that send the lock message.
  content = PluginManager.createApi("AscendiaTestContent");
  for (const each of [BANK, TELEPORTS, BOONS, VEXA, SKYHOLD]) {
    const request = { tile: each };
    silently(() => content.emitCustomEvent("ascendia:register-tile", request));
    assert.equal(request.registered, true, request.error);
  }
  const trail = { trail: TRAIL };
  silently(() => content.emitCustomEvent("ascendia:register-trail", trail));
  assert.equal(trail.registered, true, trail.error);
  content.onCustomEvent("ascendia:entrances", (request) =>
    request.entrances.push({ kind: "command", command: VEXA_COMMAND, key: "boss.vexa" }, { kind: "command", command: HARD_COMMAND, key: "raid.skyhold.hard" }),
  );
  content.registerCommand(VEXA_COMMAND, () => true);
  content.registerCommand(HARD_COMMAND, () => true);
  const exit = process.exit;
  process.exit = (code) => {
    throw new Error(`the start stopped with ${code}`);
  };
  try {
    silently(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
  } finally {
    process.exit = exit;
  }
  ALWAYS_OPEN_TAB = design().ascensions.ascensions.length;
});

beforeEach(() => {
  online = [];
});

/** A player whose screen packets are kept: what was opened, and every text sent since the last open of the guide. */
function login(username, rights = core.PlayerRights.OWNER) {
  const channel = { kind: "test", remoteAddress: "127.0.0.1", isOpen: () => true, send: () => true, close() {}, onData() {}, onError() {}, onClose() {} };
  const player = new Player(new PlayerSession(channel));
  player.setIndex(next++);
  player.setUsername(username);
  player.setRights(rights);
  const messages = [];
  const opened = [];
  const texts = new Map();
  player.sendMessage = (text) => messages.push(text);
  const sender = player.getPacketSender();
  sender.sendSubInterface = (target, group, type, options) => {
    opened.push({ target, group, type, options });
    if (group === GROUP_ID) texts.clear();
    return sender;
  };
  sender.sendString = (text, id) => {
    texts.set(id, text);
    return sender;
  };
  online.push(player);
  return Object.assign(player, { messages, opened, texts });
}

function type(player, text) {
  silently(() => CommandPacketListener.execute(player, text));
}

const design = () => DesignData.getDesign();
const ascensionOf = (number) => design().ascensions.ascensions.find((ascension) => ascension.nummer === number);
const keyOf = (id) => design().unlocks.sleutels.find((key) => key.id === id);
const keysOf = (number) => design().unlocks.sleutels.filter((key) => key.ascension === number);
const label = (number) => `Ascension ${ascensionOf(number).romeins}: ${ascensionOf(number).naam}`;
/** Text as the player reads it: <br> is a new line, other markup goes. */
const plain = (value) => String(value ?? "").replace(/<br>/g, "\n").replace(/<[^>]+>/g, "");

/** The guide as the last open sent it. */
function screenOf(player) {
  const text = (component) => player.texts.get(uid(component));
  const rows = DATA_PART_COMPONENTS.flatMap((component) => JSON.parse(text(component) ?? "[]"));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const layout = JSON.parse(text(COMPONENT.LAYOUT));
  return {
    rows,
    layout,
    active: layout.active,
    tab: (index) => layout.tabs[index].map((entry) => (typeof entry === "number" ? byId.get(entry) : entry)),
    states: layout.tabs.map((_, index) => plain(text(COMPONENT.TAB_STATE_START + index))),
    panel: {
      title: plain(text(COMPONENT.PANEL_TITLE)),
      subtitle: plain(text(COMPONENT.PANEL_SUBTITLE)),
      body: plain(text(COMPONENT.BODY_TEXT)),
      height: Number(text(COMPONENT.BODY_HEIGHT)),
    },
  };
}

const rowsOf = (screen, index) => screen.tab(index).filter((entry) => entry.id !== undefined);
const headersOf = (screen, index) => screen.tab(index).filter((entry) => entry.header !== undefined).map((entry) => entry.header);
const rowNamed = (screen, index, name) => rowsOf(screen, index).find((row) => row.name === name);
const panelOf = (row) => ({
  title: plain(row.panel.title),
  subtitle: plain(row.panel.subtitle),
  body: plain(row.panel.body),
  state: plain(row.panel.state),
  height: Number(row.panel.bodyHeight),
});
/** The text under one heading of a panel's body. */
function section(body, heading) {
  const lines = body.split("\n");
  const start = lines.indexOf(heading);
  assert.ok(start >= 0, `the panel has a "${heading}" section: ${body}`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => SECTIONS.includes(line));
  return rest.slice(0, end < 0 ? rest.length : end).join("\n").trim();
}

function openGuide(player) {
  type(player, "guide");
  const last = player.opened.at(-1);
  assert.ok(last, "something was opened");
  assert.equal(last.group, GROUP_ID, "::guide opens The Ascent");
  return screenOf(player);
}

function count(player, counter, by = 1) {
  const request = { player, counter, by };
  silently(() => content.emitCustomEvent("ascendia:count", request));
  assert.equal(request.counted, true, `${counter} counted: ${request.error}`);
}

function choose(player, option) {
  const pending = MultiChatboxPrompt.getPending(player);
  assert.ok(pending, "a choice is offered");
  const index = pending.options.indexOf(option);
  assert.ok(index >= 0, `the choice offers "${option}"`);
  silently(() =>
    PluginManager.emitInterfaceActionClick({ player, buttonId: MultiChatboxPrompt.OPTIONS_WIDGET_ID, action: 0, slot: index + 1, groupId: 219, childId: 1, handled: false }),
  );
}

// 1. A custom interface, registered by the server; the client is not changed.

test("The Ascent is a custom interface the server registers: every Ascension and 'Always open' on the left", () => {
  const definition = CustomInterfaceRegistry.get(GROUP_ID);
  assert.ok(definition, `group ${GROUP_ID} is registered`);
  assert.ok(definition.widgets.length > 0);
  assert.ok(definition.widgets.every((widget) => widget.groupId === GROUP_ID), "every widget is in the guide's group");
  const labels = design().ascensions.ascensions.map((ascension) => `${ascension.romeins} ${ascension.naam}`);
  assert.deepEqual(definition.tabs.labels, [...labels, "Always open"]);
  const tabButtons = definition.widgets.filter((widget) => (widget.uid & 0xffff) >= COMPONENT.TAB_START && (widget.uid & 0xffff) < COMPONENT.TAB_LABEL_START);
  assert.equal(tabButtons.length, labels.length + 1, "one tab for every Ascension of the design data, and one for 'Always open'");
  assert.ok(labels.length + 1 <= MAX_TABS, "the left column has room for them");
  assert.deepEqual(Object.keys(definition.list.select.texts).sort(), ["body", "bodyHeight", "subtitle", "title"]);
  assert.equal(definition.list.clickable, true, "a row is chosen by clicking it");
  assert.equal(definition.search.focusOnOpen, false, "opening the guide does not take the player's typing");
  assert.deepEqual(definition.search.extraDataComponents, DATA_PART_COMPONENTS.slice(1));
  assert.doesNotThrow(() => JSON.stringify(definition), "the definition goes to the client as JSON");
});

test("no TSPS interface uses the guide's group", () => {
  const files = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return full === path.join(PLUGINS_DIR, "ascendia") ? [] : files(full);
      return entry.name.endsWith(".js") ? [full] : [];
    });
  const users = files(PLUGINS_DIR).filter((file) => new RegExp(`\\b${GROUP_ID}\\b`).test(fs.readFileSync(file, "utf8")));
  assert.deepEqual(users, []);
});

// The number of Ascensions comes from the design data: one more gets a list of its own.

test("an Ascension added to the design data gets its own list, and 'Always open' stays last", () => {
  const guide = { player: login("Added") };
  content.emitCustomEvent("ascendia:guide", guide);
  const last = guide.ascensions.at(-1);
  const added = { ...last, number: last.number + 1, numeral: "XI", name: "Added", state: "locked" };
  const entry = { ...guide.tiles.find((each) => each.ascension === last.number && each.key !== null), key: "test.added", ascension: added.number, name: "Added part" };
  const screen = Panel.buildScreen(
    { ...guide, ascensions: [...guide.ascensions, added], tiles: [...guide.tiles, entry] },
    {
      keyNames: new Map(design().unlocks.sleutels.map((key) => [key.id, key.naam_en])),
      smallLocks: new Map(design().unlocks.kleine_sloten.map((lock) => [lock.id, lock])),
      isOpen: () => false,
    },
  );
  const count = guide.ascensions.length + 1;
  assert.equal(screen.tabs.length, count + 1, "a list for every Ascension, then 'Always open'");
  assert.equal(screen.tabOfKey.get("test.added"), count - 1);
  assert.ok(screen.tabs[count - 1].includes(screen.rowOfKey.get("test.added")), "the added Ascension lists what it opens");
  const always = screen.tabs[count].map((id) => screen.rows[id - 1].name);
  assert.deepEqual(always, guide.tiles.filter((each) => each.key === null).map((each) => each.name));
  assert.deepEqual(screen.states.slice(count - 1).map(plain), ["Locked", ""], "the added Ascension has its state; 'Always open' has none");
});

test("the layout makes a tab for every label; MAX_TABS of them end above the bottom of the list, one more would not", () => {
  const definition = Layout.buildInterface(Array.from({ length: MAX_TABS + 1 }, (_, index) => `Tab ${index}`));
  const bottomOf = (component) => {
    const widget = definition.widgets.find((each) => each.uid === uid(component));
    assert.ok(widget, `component ${component} is built`);
    return widget.rawY + widget.rawHeight;
  };
  const listBottom = bottomOf(COMPONENT.LIST_VIEW);
  assert.ok(bottomOf(COMPONENT.TAB_START + MAX_TABS - 1) <= listBottom, "the last tab that fits ends above the bottom of the list");
  assert.ok(bottomOf(COMPONENT.TAB_START + MAX_TABS) > listBottom, "one more would hang below it");
});

/** Runs fn with process.exit and console.error caught; returns the exit code and what was printed. */
function stoppedBy(fn) {
  const exit = process.exit;
  let code = null;
  process.exit = (value) => {
    code = value;
    throw new Error("the start stopped");
  };
  try {
    const printed = printedBy(() => {
      try {
        fn();
      } catch (error) {
        if (code === null) throw error;
      }
    });
    return { code, printed };
  } finally {
    process.exit = exit;
  }
}

/** A copy of the screen with its own state, so registering it again leaves the loaded guide alone. */
function freshScreen() {
  const file = require.resolve("../plugins/ascendia/guide/Screen.AscendiaGuide");
  const kept = require.cache[file];
  delete require.cache[file];
  try {
    return require(file);
  } finally {
    require.cache[file] = kept;
  }
}

test("more Ascensions than the screen has room for stop the start, with a readable message", () => {
  const real = design();
  const ascensions = real.ascensions.ascensions;
  const extra = Array.from({ length: MAX_TABS - ascensions.length }, (_, index) => ({
    ...ascensions.at(-1), nummer: ascensions.length + index + 1, romeins: `X+${index + 1}`, naam: `Extra ${index + 1}`,
  }));
  const tooMany = { ...real, ascensions: { ...real.ascensions, ascensions: [...ascensions, ...extra] } };
  const registered = [];
  const api = {
    emitCustomEvent: (name, request) => {
      if (name === "ascendia:design") request.design = tooMany;
    },
    registerCustomInterface: (definition) => registered.push(definition),
    registerCommand() {},
    onCustomEvent() {},
    onInterfaceActionButton() {},
  };
  const { code, printed } = stoppedBy(() => freshScreen().register(api));
  assert.equal(code, 1, "the start stops");
  assert.match(printed, /The Ascent/);
  assert.match(printed, new RegExp(`${ascensions.length + extra.length} Ascensions`));
  assert.match(printed, new RegExp(`room for ${MAX_TABS - 1}`));
  assert.deepEqual(registered, [], "no screen is registered that cannot show every Ascension");
});

// 2. Left the ten Ascensions with their state; in the middle the tiles of the chosen Ascension; on the
//    right the chosen step or tile with what it is, what it takes, the progress and the reward.

test("::guide opens The Ascent in the main window, on the Ascension the player climbs", () => {
  const player = login("Opener");
  const screen = openGuide(player);
  const last = player.opened.at(-1);
  assert.equal(last.target, MAIN_MODAL_UID);
  assert.equal(player.getInterfaceId(), GROUP_ID);
  assert.equal(screen.active, 0, "a new account climbs Ascension I");
  assert.deepEqual(screen.states, ["Climbing", ...Array(9).fill("Locked"), ""]);
});

test("the state of each Ascension follows the register", () => {
  const player = login("Climber");
  type(player, "asc set 2");
  const screen = openGuide(player);
  assert.deepEqual(screen.states, ["Completed", "Completed", "Climbing", ...Array(7).fill("Locked"), ""]);
  assert.equal(screen.active, 2, "the guide opens on Ascension III, the one the player climbs");
  type(player, "asc set 10");
  const done = openGuide(player);
  assert.deepEqual(done.states, [...Array(10).fill("Completed"), ""]);
  assert.equal(done.active, 9, "with every Ascension completed, the guide opens on the last");
  assert.equal(done.panel.title, "The Ascent");
  assert.match(done.panel.body, /Select a tile or a step/);
});

test("the middle shows what each Ascension opens, then its Climb", () => {
  const screen = openGuide(login("Browser"));
  for (let number = 1; number <= 10; number++) {
    const index = number - 1;
    assert.deepEqual(headersOf(screen, index), ["What it opens", "The Climb"]);
    const rows = rowsOf(screen, index);
    const keys = keysOf(number);
    assert.deepEqual(rows.slice(0, keys.length).map((row) => row.name), keys.map((key) => key.naam_en), `the keys of ${label(number)}, in order`);
    assert.deepEqual(rows.slice(keys.length).map((row) => row.name), ascensionOf(number).climb.map((step) => step.tekst_en), `the Climb of ${label(number)}`);
    assert.ok(screen.tab(index)[0].header === "What it opens" && screen.tab(index)[keys.length + 1].header === "The Climb");
  }
  assert.deepEqual(rowsOf(screen, ALWAYS_OPEN_TAB).map((row) => row.name), ["Bank"], "'Always open' holds the tiles without a seal");
  const ids = screen.rows.map((row) => row.id);
  assert.equal(new Set(ids).size, ids.length, "every row has an id of its own");
  assert.ok(ids.every((id) => Number.isInteger(id) && id > 0));
});

test("each row says its state: open, almost open, locked or coming soon, and a step its progress", () => {
  const player = login("Stater");
  count(player, "kills.total", 4);
  const screen = openGuide(player);
  const state = (index, name) => panelOf(rowNamed(screen, index, name)).state;
  assert.equal(state(ALWAYS_OPEN_TAB, "Bank"), "Open");
  assert.equal(state(0, keyOf("travel.network").naam_en), "Almost open");
  assert.equal(state(1, keyOf("system.boons").naam_en), "Locked");
  assert.equal(state(0, keyOf("slayer.field").naam_en), "Coming soon");
  const climb = ascensionOf(1).climb;
  assert.equal(state(0, climb.find((step) => step.id === "asc1.kills").tekst_en), "4/10");
  assert.equal(state(0, climb.find((step) => step.id === "asc1.modus").tekst_en), "0/1");
  type(player, "asc flag mode-chosen");
  assert.equal(panelOf(rowNamed(openGuide(player), 0, climb.find((step) => step.id === "asc1.modus").tekst_en)).state, "Done");
});

test("the right shows the chosen row with what it is, what it takes, the progress and the reward", () => {
  const screen = openGuide(login("Reader"));
  for (const row of screen.rows) {
    const panel = panelOf(row);
    assert.equal(panel.title, row.name, "the panel is headed by the row's name");
    assert.ok(panel.subtitle.length > 0, `${row.name} has a subtitle`);
    for (const heading of SECTIONS) assert.ok(section(panel.body, heading).length > 0, `${row.name}: "${heading}" is filled`);
    assert.ok(Number.isInteger(panel.height) && panel.height >= 12 * panel.body.split("\n").length, `${row.name}: the body's height fits its lines`);
  }
  const teleports = panelOf(rowNamed(screen, 0, keyOf("travel.network").naam_en));
  assert.equal(section(teleports.body, "About"), "Travel far and fast.");
  assert.equal(section(teleports.body, "Reward"), "Teleports everywhere.");
  const kills = panelOf(rowNamed(screen, 0, "Defeat ten monsters"));
  assert.equal(kills.subtitle, "To do");
  assert.equal(section(kills.body, "Requirements"), "Defeat ten monsters.");
  assert.equal(section(kills.body, "Progress"), "0/10.");
  const opens = ascensionOf(1).opent.map((id) => keyOf(id).naam_en).join("; ");
  assert.equal(section(kills.body, "Reward"), `${label(1)} opens: ${opens}.`);
  assert.match(section(kills.body, "About"), new RegExp(`Climb of ${label(1)}`));
});

test("::guide shows the first step of the Climb still missing", () => {
  const player = login("Guided");
  type(player, "asc flag mode-chosen");
  const screen = openGuide(player);
  assert.equal(screen.panel.title, ascensionOf(1).climb[1].tekst_en);
  assert.equal(screen.panel.subtitle, "To do");
  const row = rowNamed(screen, 0, ascensionOf(1).climb[1].tekst_en);
  assert.equal(screen.panel.body, panelOf(row).body, "the panel is the row's own panel");
  assert.equal(screen.panel.height, panelOf(row).height);
});

// 4. A locked tile says what it is and with which Ascension it opens; almost open names exactly the
//    steps still missing.

test("a locked tile says what it is and which Ascension opens it", () => {
  const screen = openGuide(login("Locked"));
  const boons = panelOf(rowNamed(screen, 1, keyOf("system.boons").naam_en));
  assert.equal(boons.subtitle, "Locked");
  assert.equal(section(boons.body, "About"), "Lasting perks.");
  assert.equal(section(boons.body, "Requirements"), `Opens with ${label(2)}.`);
  assert.equal(section(boons.body, "Progress"), `You are on ${label(1)}.`);
  assert.equal(section(boons.body, "Reward"), "Boons to pick.");
});

test("almost open names exactly the steps still missing, and how many are done", () => {
  const player = login("Halfway");
  count(player, "kills.total", 10);
  type(player, "asc flag tour-done");
  const teleports = panelOf(rowNamed(openGuide(player), 0, keyOf("travel.network").naam_en));
  assert.equal(teleports.subtitle, "Almost open");
  const climb = ascensionOf(1).climb;
  const missing = climb.filter((step) => !["asc1.kills", "asc1.rondleiding"].includes(step.id)).map((step) => `- ${step.tekst_en}`);
  assert.equal(section(teleports.body, "Requirements"), [`Opens with ${label(1)}. Still to do:`, ...missing].join("\n"));
  assert.equal(section(teleports.body, "Progress"), `2 of ${climb.length} steps of the Climb done.`);
});

test("a key without a tile shows 'coming soon' and the Ascension that opens it", () => {
  const field = panelOf(rowNamed(openGuide(login("Waiting")), 0, keyOf("slayer.field").naam_en));
  assert.equal(field.subtitle, "Coming soon");
  assert.equal(section(field.body, "About"), "Coming soon: nothing is built for this yet.");
  assert.equal(section(field.body, "Requirements"), `Opens with ${label(1)}.`);
});

test("an open tile shows the player's progress in its Trail, and the next small lock", () => {
  const player = login("Traveller");
  type(player, "asc set 1");
  const teleports = panelOf(rowNamed(openGuide(player), 0, keyOf("travel.network").naam_en));
  assert.equal(teleports.subtitle, "Open");
  assert.equal(section(teleports.body, "Requirements"), `Opened with ${label(1)}.`);
  assert.equal(section(teleports.body, "Progress"), "Getting around: 0/1 steps.\nNext: Defeat three monsters.");
  count(player, "kills.total", 3);
  assert.equal(section(panelOf(rowNamed(openGuide(player), 0, keyOf("travel.network").naam_en)).body, "Progress"), "Getting around: complete.");
  const bank = panelOf(rowNamed(openGuide(player), ALWAYS_OPEN_TAB, "Bank"));
  assert.equal(bank.subtitle, "Always open");
  assert.equal(section(bank.body, "Requirements"), "None: it is always open.");
  assert.equal(section(bank.body, "Progress"), "Nothing to track.");
  type(player, "asc set 4");
  const skyhold = panelOf(rowNamed(openGuide(player), 3, keyOf("raid.skyhold").naam_en));
  const hard = design().unlocks.kleine_sloten.find((lock) => lock.id === "raid.skyhold.hard");
  assert.match(section(skyhold.body, "Requirements"), new RegExp(`Next step \\(${hard.naam_en}\\): ${hard.tekst_en.replace(".", "\\.")}`));
});

// 3. It opens through Warden Elyra, ::guide and the lock message, each time on the right tile.

test("the lock message's 'Open The Ascent' opens the guide on the tile of the sealed key", () => {
  const player = login("Sealed");
  type(player, `::${VEXA_COMMAND}`);
  choose(player, "Open The Ascent");
  assert.equal(player.opened.at(-1)?.group, GROUP_ID, "the guide is open");
  assert.ok(!player.messages.includes("The Ascent is not available yet."), "the guide answered");
  const screen = screenOf(player);
  const vexa = keyOf("boss.vexa");
  assert.equal(screen.active, vexa.ascension - 1, "on the Ascension that opens it");
  assert.equal(screen.panel.title, vexa.naam_en, "on its tile");
  assert.equal(screen.panel.subtitle, "Locked");
  assert.equal(screen.panel.body, panelOf(rowNamed(screen, vexa.ascension - 1, vexa.naam_en)).body);
});

test("a small lock opens the guide on the tile of the key it belongs to", () => {
  const player = login("Small");
  type(player, `::${HARD_COMMAND}`);
  choose(player, "Open The Ascent");
  const screen = screenOf(player);
  const skyhold = keyOf("raid.skyhold");
  assert.equal(screen.active, skyhold.ascension - 1);
  assert.equal(screen.panel.title, skyhold.naam_en);
});

test("a key without a tile opens on its 'coming soon' entry", () => {
  const player = login("Soon");
  const request = { player, key: "slayer.field", opened: false };
  silently(() => content.emitCustomEvent("ascendia:open-guide", request));
  assert.equal(request.opened, true);
  const screen = screenOf(player);
  assert.equal(screen.active, keyOf("slayer.field").ascension - 1);
  assert.equal(screen.panel.title, keyOf("slayer.field").naam_en);
  assert.equal(screen.panel.subtitle, "Coming soon");
});

test("Warden Elyra opens the guide through ascendia:open-guide without a key, as ::guide does", () => {
  const player = login("Elyra");
  type(player, "asc set 1");
  const request = { player, key: null, opened: false };
  silently(() => content.emitCustomEvent("ascendia:open-guide", request));
  assert.equal(request.opened, true);
  assert.equal(player.opened.at(-1)?.group, GROUP_ID);
  const screen = screenOf(player);
  assert.equal(screen.active, 1, "on the Ascension the player climbs");
  assert.equal(screen.panel.title, ascensionOf(2).climb[0].tekst_en, "on the first step still missing");
});

test("an unknown key opens the guide as ::guide does, and is logged; no player is refused", () => {
  const player = login("Unknown");
  const request = { player, key: "raid.nowhere", opened: false };
  const printed = printedBy(() => silentInfo(() => content.emitCustomEvent("ascendia:open-guide", request)));
  assert.equal(request.opened, true);
  assert.match(printed, /raid\.nowhere/);
  assert.equal(screenOf(player).active, 0);
  const nobody = { player: null, key: null, opened: false };
  printedBy(() => content.emitCustomEvent("ascendia:open-guide", nobody));
  assert.equal(nobody.opened, false);
  assert.match(nobody.error, /player/);
});

function silentInfo(fn) {
  const info = console.info;
  console.info = () => {};
  try {
    return fn();
  } finally {
    console.info = info;
  }
}

test("clicking a tab or a row is taken while the guide is open, and changes nothing", () => {
  const player = login("Clicker");
  openGuide(player);
  const before = JSON.stringify([...player.texts]);
  const click = (component, slot) =>
    PluginManager.emitInterfaceActionClick({ player, buttonId: uid(component), action: 1, slot, groupId: GROUP_ID, childId: component, handled: false });
  assert.equal(click(COMPONENT.TAB_START + 3, -1), true, "a tab click is taken");
  assert.equal(click(COMPONENT.ROW_LABEL_START, screenOf(player).rows[0].id), true, "a row click is taken");
  assert.equal(JSON.stringify([...player.texts]), before, "nothing is sent for them: the client draws both itself");
  player.setInterfaceId(-1);
  assert.equal(click(COMPONENT.TAB_START + 3, -1), false, "with the guide closed, a forged click is not taken");
});

// Demo tiles, to see every state in play before content registers tiles (owner's choice, R0-017).

test("::asc guide demo shows a demo tile for the first key without one in every Ascension, for that player only", () => {
  const player = login("Demo");
  type(player, "asc set 1");
  type(player, "asc guide demo");
  assert.match(player.messages.at(-1), /Demo tiles are on/);
  const screen = openGuide(player);
  const firstWithout = (number) => keysOf(number).find((key) => ![TELEPORTS, BOONS, VEXA, SKYHOLD].some((each) => each.key === key.id));
  const states = [1, 2, 3].map((number) => panelOf(rowNamed(screen, number - 1, firstWithout(number).naam_en)).subtitle);
  assert.deepEqual(states, ["Open", "Almost open", "Locked"]);
  const demo = panelOf(rowNamed(screen, 2, firstWithout(3).naam_en));
  assert.match(section(demo.body, "About"), /^Demo tile/);
  assert.ok(rowsOf(screen, 0).some((row) => panelOf(row).subtitle === "Coming soon"), "other keys still show 'coming soon'");
  assert.deepEqual(rowsOf(screen, ALWAYS_OPEN_TAB).map((row) => panelOf(row).subtitle), ["Always open", "Always open"]);
  const other = openGuide(login("NoDemo"));
  assert.equal(panelOf(rowNamed(other, 0, firstWithout(1).naam_en)).subtitle, "Coming soon", "another player sees no demo tiles");
  type(player, "asc guide demo");
  assert.match(player.messages.at(-1), /Demo tiles are off/);
  assert.equal(panelOf(rowNamed(openGuide(player), 0, firstWithout(1).naam_en)).subtitle, "Coming soon");
});

test("::asc guide without 'demo' says how to use it", () => {
  const player = login("Usage");
  type(player, "asc guide");
  assert.equal(player.messages.at(-1), "Usage: ::asc guide demo.");
});

test("every player opens The Ascent with ::guide; the demo tiles stay the owner's", () => {
  const player = login("Plain", core.PlayerRights.NONE);
  const screen = openGuide(player);
  assert.equal(screen.active, 0, "a player who is no owner opens it on the Ascension they climb");
  assert.equal(screen.panel.title, ascensionOf(1).climb[0].tekst_en);
  type(player, "asc guide demo");
  assert.ok(!player.messages.some((message) => /Demo tiles/.test(message)), "only an owner turns the demo tiles on");
});

// 7. and 8. Nothing saved per player; other parts open the guide through described events only.

test("the screen saves nothing per player", () => {
  for (const file of ["Screen.AscendiaGuide.js", "Panel.AscendiaGuide.js", "Layout.AscendiaGuide.js", "Widgets.AscendiaGuide.js"]) {
    const source = fs.readFileSync(path.join(GUIDE_DIR, file), "utf8");
    assert.doesNotMatch(source, /persistAttribute|setAttribute/, `${file} keeps nothing on the player`);
  }
});

test("other parts open the guide through events the README describes, never by requiring its files", () => {
  const readme = fs.readFileSync(path.join(GUIDE_DIR, "README.md"), "utf8");
  for (const word of ["`ascendia:open-guide`", "`::guide`", "`::asc guide demo`", String(GROUP_ID)]) {
    assert.ok(readme.includes(word), `the README describes ${word}`);
  }
  const files = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return full === GUIDE_DIR ? [] : files(full);
      return entry.name.endsWith(".js") ? [full] : [];
    });
  const requiring = files(PLUGINS_DIR).filter((file) => /(Screen|Panel|Layout|Widgets)\.AscendiaGuide/.test(fs.readFileSync(file, "utf8")));
  assert.deepEqual(requiring, []);
});

test("the list keeps a pool of rows and a scrollbar, so a long Ascension scrolls", () => {
  const definition = CustomInterfaceRegistry.get(GROUP_ID);
  assert.equal(definition.list.slotCount, ROW_SLOTS);
  assert.ok(Number.isInteger(definition.list.scrollbarComponent));
  assert.deepEqual(definition.scroll.map((region) => region.contentHeightComponent), [COMPONENT.BODY_HEIGHT], "the panel scrolls by its body's height");
});
