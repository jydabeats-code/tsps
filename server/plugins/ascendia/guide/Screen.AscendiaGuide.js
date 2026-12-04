/**
 * The Ascent on the screen (design.md › Client en gemak › The Ascent op het scherm): the guide's own
 * screen, a custom interface the server registers (Layout.AscendiaGuide.js), filled with what the
 * player sees of the guide (Panel.AscendiaGuide.js). It saves nothing: every open asks the guide anew.
 *
 * It opens three ways, each on the right Ascension and tile:
 *
 *   ::guide                                   on the Ascension the player climbs, at its first step
 *                                             still missing
 *   "ascendia:open-guide" { player, key }     on the tile of `key`; a small lock on the tile of the key
 *                                             it belongs to. The lock message sends it for 'Open The
 *                                             Ascent'. Without a key, as ::guide does: Warden Elyra
 *                                             (R0-019) opens it this way. Sets opened = true; no player
 *                                             sets error.
 *   ::asc guide demo                          for owners, never on production: demo tiles for this
 *                                             player only, until they log out, so every state can be
 *                                             seen before content registers tiles
 *
 * The client switches the Ascensions, filters the list and fills the panel itself; a click on an
 * Ascension or a row is taken here and changes nothing.
 */
const { askDesign } = require("./Ask.AscendiaGuide");
const Layout = require("./Layout.AscendiaGuide");
const Panel = require("./Panel.AscendiaGuide");
const { stopStartup } = require("./Startup.AscendiaGuide");

const { GROUP_ID, MAIN_MODAL_UID, COMPONENT, MAX_TABS, ROW_SLOTS, DATA_PART_COMPONENTS, uid } = Layout;
const TITLE = "The Ascent";
const ALWAYS_OPEN_LABEL = "Always open";
/** A data part stays well under the 64 KB of one widget text packet. */
const DATA_PART_BYTES = 40000;
const FRAME_TITLE_SCRIPT = 227;
const SUBCOMMAND = "guide";
const DEMO = "demo";
const USAGE = `Usage: ::asc ${SUBCOMMAND} ${DEMO}.`;
const DEMO_ON = "Demo tiles are on: open The Ascent with ::guide. Only you see them, until you log out.";
const DEMO_OFF = "Demo tiles are off.";
const DEMO_TILE = Object.freeze({
  description: "Demo tile: a stand-in to check the screen. Nothing is built for this yet.",
  reward: "Demo: what it gives is shown here.",
});

const tabUids = (count) => Array.from({ length: count }, (_, index) => [uid(COMPONENT.TAB_START + index), uid(COMPONENT.TAB_LABEL_START + index)]).flat();
const ROW_UIDS = Array.from({ length: ROW_SLOTS }, (_, slot) => [
  uid(COMPONENT.ROW_BACKGROUND_START + slot), uid(COMPONENT.ROW_LABEL_START + slot), uid(COMPONENT.ROW_STATE_START + slot),
]).flat();

/** The name a player sees of every key. */
let keyNames = new Map();
/** Every key of unlocks.json by id. */
let keys = new Map();
/** Every small lock of unlocks.json by id. */
let smallLocks = new Map();
/** Players who turned the demo tiles on: in memory only, so they are gone at the next login. */
const demoPlayers = new WeakSet();
let api;

const who = (player) => player?.getUsername?.() ?? "nobody";
const isShowing = (player) => player?.getInterfaceId?.() === GROUP_ID;

function load(design) {
  keys = new Map(design.unlocks.sleutels.map((key) => [key.id, key]));
  keyNames = new Map(design.unlocks.sleutels.map((key) => [key.id, key.naam_en]));
  smallLocks = new Map(design.unlocks.kleine_sloten.map((lock) => [lock.id, lock]));
}

function tabLabels(design) {
  const ascensions = [...design.ascensions.ascensions].sort((one, other) => one.nummer - other.nummer);
  return [...ascensions.map((ascension) => `${ascension.romeins} ${ascension.naam}`), ALWAYS_OPEN_LABEL];
}

/** The key a key or small lock belongs to: itself for a key, the key at the top of its chain for a small lock. */
function rootOf(id) {
  const seen = new Set();
  let current = id;
  while (smallLocks.has(current) && !seen.has(current)) {
    seen.add(current);
    current = smallLocks.get(current).ouder;
  }
  return keys.has(current) ? current : null;
}

function hasUnlock(player, key) {
  const request = { player, key, access: null, uniqueDrops: null };
  api.emitCustomEvent("ascendia:has-unlock", request);
  return request.access === "open";
}

function guideOf(player) {
  const request = { player };
  api.emitCustomEvent("ascendia:guide", request);
  return request;
}

/**
 * A demo stand-in for a key no part made a tile for, in the state the player's Ascensions give it. It
 * is no tile: nothing registers it and it has no tile id, as a 'coming soon' entry has none.
 */
function demoEntry(entry, ascension) {
  const unmet = ascension.steps.filter((step) => !step.met).map((step) => Object.freeze({ id: step.id, text: step.text }));
  const state = { completed: "open", climbing: "almost", locked: "locked" }[ascension.state];
  return { ...entry, ...DEMO_TILE, state, missing: state === "almost" ? unmet : [] };
}

/** With demo tiles on: the first key without a tile in every Ascension gets one, and one entry is always open. */
function withDemo(player, guide) {
  if (!demoPlayers.has(player)) return guide;
  const demoKeys = new Set(guide.ascensions.map((ascension) => guide.tiles.find((entry) => entry.ascension === ascension.number && entry.state === "soon")?.key).filter(Boolean));
  const byNumber = new Map(guide.ascensions.map((ascension) => [ascension.number, ascension]));
  const always = { ...DEMO_TILE, id: null, key: null, ascension: null, state: "open", name: "Demo: always open", destination: null, trail: null, missing: [] };
  const tiles = guide.tiles.map((entry) => (demoKeys.has(entry.key) ? demoEntry(entry, byNumber.get(entry.ascension)) : entry));
  return { ...guide, tiles: [...tiles.filter((entry) => entry.key === null), always, ...tiles.filter((entry) => entry.key !== null)] };
}

/** The rows in order, in parts that each fit a widget text packet with room to spare. */
function splitRows(rows) {
  const parts = [[]];
  let bytes = 2;
  for (const row of rows) {
    const size = Buffer.byteLength(JSON.stringify(row), "utf8") + 1;
    if (bytes + size > DATA_PART_BYTES && parts.at(-1).length > 0) {
      parts.push([]);
      bytes = 2;
    }
    parts.at(-1).push(row);
    bytes += size;
  }
  if (parts.length > DATA_PART_COMPONENTS.length) {
    const lost = parts.slice(DATA_PART_COMPONENTS.length).reduce((total, part) => total + part.length, 0);
    console.error(`[ascendia] The Ascent has ${rows.length} rows in ${parts.length} parts; the screen holds ${DATA_PART_COMPONENTS.length}, so ${lost} rows are left out.`);
  }
  return parts;
}

/** Opens The Ascent for the player: on the tile of `key`, or without one where the player climbs. */
function open(player, key) {
  const guide = withDemo(player, guideOf(player));
  const screen = Panel.buildScreen(guide, { keyNames, smallLocks, isOpen: (id) => hasUnlock(player, id) });
  let tab = screen.climbingTab;
  let target = screen.firstMissing;
  if (key !== null && key !== undefined) {
    const root = rootOf(key);
    if (root === null) {
      console.error(`[ascendia] The Ascent was asked to open on "${key}", which is no key or small lock; it opens as ::guide does.`);
    } else {
      tab = screen.tabOfKey.get(root);
      target = screen.rowOfKey.get(root);
    }
  }
  const chosen = target === null ? Panel.emptyPanel() : screen.rows[target - 1].panel;
  const sender = player.getPacketSender();
  player.setInterfaceId(GROUP_ID);
  sender.sendSubInterface(MAIN_MODAL_UID, GROUP_ID, 0, {
    postScripts: [{ scriptId: FRAME_TITLE_SCRIPT, args: [uid(COMPONENT.FRAME), TITLE] }],
  });
  const parts = splitRows(screen.rows);
  DATA_PART_COMPONENTS.forEach((component, index) => sender.sendString(JSON.stringify(parts[index] ?? []), uid(component)));
  sender.sendString(JSON.stringify({ active: tab, tabs: screen.tabs }), uid(COMPONENT.LAYOUT));
  screen.states.forEach((state, index) => sender.sendString(state, uid(COMPONENT.TAB_STATE_START + index)));
  sender.sendString(chosen.title, uid(COMPONENT.PANEL_TITLE));
  sender.sendString(chosen.subtitle, uid(COMPONENT.PANEL_SUBTITLE));
  sender.sendString(chosen.body, uid(COMPONENT.BODY_TEXT));
  sender.sendString(chosen.bodyHeight, uid(COMPONENT.BODY_HEIGHT));
}

function openCommand({ player }) {
  open(player, null);
  return true;
}

function answerOpen(request) {
  if (!request || typeof request !== "object") return;
  if (!request.player) {
    request.error = "opening The Ascent names no player";
    console.error(`[ascendia] ${request.error}.`);
    return;
  }
  open(request.player, request.key ?? null);
  request.opened = true;
}

/** The client has switched the Ascension or filled the panel itself; the server only takes the click. */
function takeClick({ player }) {
  return isShowing(player);
}

/** Once every plugin has loaded, the register asks which keys the screen asks about: the small locks. */
function nameKeys(request) {
  if (Array.isArray(request?.keys)) request.keys.push(...smallLocks.keys());
}

function listSubcommand(request) {
  request.names.push(SUBCOMMAND);
}

/** ::asc guide demo: turns the demo tiles on or off for this player. */
function runSubcommand(request) {
  if (request.sub !== SUBCOMMAND) return;
  request.handled = true;
  const { player } = request;
  if (request.args[0]?.toLowerCase() !== DEMO) {
    player.sendMessage(USAGE);
    return;
  }
  if (demoPlayers.has(player)) {
    demoPlayers.delete(player);
    player.sendMessage(DEMO_OFF);
  } else {
    demoPlayers.add(player);
    player.sendMessage(DEMO_ON);
  }
  console.info(`[ascendia] ${who(player)} turned the guide's demo tiles ${demoPlayers.has(player) ? "on" : "off"}.`);
}

function register(pluginApi) {
  const design = askDesign(pluginApi);
  if (!design) return; // The step engine has stopped the start already.
  const labels = tabLabels(design);
  if (labels.length > MAX_TABS) {
    stopStartup("The Ascent cannot show every Ascension", [
      `the design data has ${labels.length - 1} Ascensions, and the screen has room for ${MAX_TABS - 1} next to '${ALWAYS_OPEN_LABEL}': give its left column more room in Layout.AscendiaGuide.js`,
    ]);
    return;
  }
  api = pluginApi;
  load(design);
  api.registerCustomInterface(Layout.buildInterface(labels));
  // ascendia-open: Every player may open The Ascent; it shows every part, open or not, and opens none.
  api.registerCommand("guide", openCommand, undefined, "Open The Ascent, the guide to everything Ascendia has");
  api.onCustomEvent("ascendia:open-guide", answerOpen);
  api.onCustomEvent("ascendia:unlock-keys", nameKeys);
  const TAB_UIDS = tabUids(labels.length);
  // ascendia-open: The Ascent is never sealed; it shows every part, open or not. A click opens nothing.
  api.onInterfaceActionButton(TAB_UIDS, takeClick);
  // ascendia-open: The Ascent is never sealed; it shows every part, open or not. A click opens nothing.
  api.onInterfaceActionButton(ROW_UIDS, takeClick);
  api.onCustomEvent("ascendia:subcommands", listSubcommand);
  api.onCustomEvent("ascendia:command", runSubcommand);
}

module.exports = { register };
