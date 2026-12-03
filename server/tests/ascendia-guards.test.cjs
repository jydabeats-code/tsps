// Run after `yarn build`: node --test tests/ascendia-guards.test.cjs
// R0-010: the guards. A part names its entrances (an object, an NPC, an item, a teleport, a screen or a
// command) with the key each needs; one guard per kind asks the register and refuses the request on
// the server before any content runs. A refused player gets the lock message: the part, the Ascension
// and the first missing step, in English from the design data, and a choice to open the guide.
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
const { ItemActionPacketListener } = require("../dist/net/packet/impl/ItemActionPacketListener");
const { EquipPacketListener } = require("../dist/net/packet/impl/EquipPacketListener");
const { MultiChatboxPrompt } = require("../dist/game/model/menu/MultiChatboxPrompt");

const Ascendia = require("../plugins/ascendia/core/Ascendia.plugin");
const DesignData = require("../plugins/ascendia/core/DesignData.Ascendia");

const ASCENDIA_DIR = path.resolve(__dirname, "../plugins/ascendia");
const CORE_DIR = path.join(ASCENDIA_DIR, "core");
const DESIGN_DIR = path.join(ASCENDIA_DIR, "data/design");
const GUARD_SOURCES = ["Guards.Ascendia.js", "LockMessage.Ascendia.js"].map((file) => path.join(CORE_DIR, file));

// The entrances a stand-in part names. Names and numbers here are test fixtures, never shown in play.
const KEY = "raid.skyhold";
const SMALL_LOCK = "raid.skyhold.hard";
const GATE = "Proof gate";
const HARD_GATE = "Proof hard gate";
const WARDEN = "Proof warden";
const WARDEN_ACTIONS = ["Talk-to", "Attack", null, null, null];
const OPEN_DOOR = "Proof open door";
const SCREEN = 7801;
const COMMAND = "proofcmd";
const AREA = { minX: 3200, maxX: 3210, minY: 3200, maxY: 3210 };
const UPSTAIRS = { minX: 3230, maxX: 3240, minY: 3230, maxY: 3240, levels: [1] };
const INSIDE = [3205, 3205, 0];
const OUTSIDE = [3222, 3222, 0];
const INVENTORY = 149;
/** The inventory interface the equip route names (NetworkBuilder's inventory action). */
const EQUIP_FROM = 3214;
const COINS_START = 100;
const COST = 10;

let core, content, I;
let online = [];
let next = 7400;
/** How the stand-in step engine answers ascendia:step-met; each test sets its own. */
let judge = () => {};
/** How the stand-in guide answers ascendia:open-guide; each test sets its own. */
let guide = () => {};
/** Entrances a test adds to the stand-in part's list for one start. */
let extra = [];
/** Every key the register was asked about, in order. */
let asked = [];

function entrances() {
  return [
    { kind: "object", name: GATE, option: "Enter", key: KEY },
    { kind: "object", name: HARD_GATE, key: SMALL_LOCK },
    { kind: "npc", name: WARDEN, key: KEY },
    { kind: "item", name: "Bones", option: "Bury", key: KEY },
    { kind: "item", name: "Bronze dagger", option: "Wield", key: KEY },
    { kind: "teleport", area: AREA, key: KEY },
    { kind: "teleport", area: UPSTAIRS, key: KEY },
    { kind: "screen", group: SCREEN, key: KEY },
    { kind: "command", command: COMMAND, key: KEY },
    ...extra,
  ];
}

/** What a part pays or loses when its content runs: the proof that a refused request changes nothing. */
function pay(player) {
  player.getInventory().delete(I.COINS, COST);
}

before(async () => {
  await CachePipeline.initialize(path.resolve(__dirname, ".."));
  core = PluginManager.getCoreApi();
  I = core.ItemIdentifiers;
  core.World.players = { search: (match) => online.find(match) ?? null, forEach: (each) => online.forEach(each) };
  silently(() => Ascendia.register(PluginManager.createApi("Ascendia")));
  // A later Ascendia part, attached the way the README says: through custom events only. Its content
  // takes coins, so a test sees whether it ran. The step engine and the guide are stand-ins too.
  content = PluginManager.createApi("AscendiaTestContent");
  content.onCustomEvent("ascendia:entrances", (request) => request.entrances.push(...entrances()));
  content.onCustomEvent("ascendia:step-met", (request) => judge(request));
  content.onCustomEvent("ascendia:open-guide", (request) => guide(request));
  content.onCustomEvent("ascendia:has-unlock", (request) => asked.push(request.key));
  content.onObjectInteraction(GATE, { Enter: ({ player }) => pay(player), Peek: ({ player }) => pay(player) });
  content.onObjectInteraction(HARD_GATE, { Enter: ({ player }) => pay(player) });
  content.onObjectInteraction(OPEN_DOOR, { Open: ({ player }) => pay(player) });
  content.onNpcInteraction(WARDEN, { "Talk-to": ({ player }) => pay(player) });
  content.onNpcAttackOption((event) => {
    if (event.npc.getDefinition().getName() !== WARDEN) return;
    pay(event.player);
    event.handled = true;
  });
  content.onItemAction("Bones", { Bury: ({ player }) => pay(player) });
  content.onInterfaceActionClick((event) => {
    if (event.groupId !== SCREEN) return;
    pay(event.player);
    event.handled = true;
  });
  content.registerCommand(COMMAND, ({ player }) => pay(player));
  assert.equal(start().code, null, "the server starts with these entrances");
});

beforeEach(() => {
  online = [];
  judge = () => {};
  guide = () => {};
  asked = [];
});

/** Every plugin has loaded: the register asks which keys the parts ask about, and the guards collect. */
function start() {
  return catchStop(() => content.emitCustomEvent("plugins:loaded", { names: new Set() }));
}

const design = () => DesignData.getDesign();
const keyOf = (id) => design().unlocks.sleutels.find((key) => key.id === id);
const lockOf = (id) => design().unlocks.kleine_sloten.find((lock) => lock.id === id);
const ascensionOf = (number) => design().ascensions.ascensions.find((ascension) => ascension.nummer === number);
const label = (number) => `Ascension ${ascensionOf(number).romeins}: ${ascensionOf(number).naam}`;
const sameStep = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** A stand-in step engine that finds these steps met, and no others. */
const meets = (...steps) => (request) => {
  if (steps.some((step) => sameStep(request.step, step))) request.met = true;
};

function login(username, rights = core.PlayerRights.OWNER) {
  const channel = { kind: "test", remoteAddress: "127.0.0.1", isOpen: () => true, send: () => true, close() {}, onData() {}, onError() {}, onClose() {} };
  const player = new Player(new PlayerSession(channel));
  player.setIndex(next++);
  player.setUsername(username);
  player.setRights(rights);
  player.getInventory().adds(I.COINS, COINS_START);
  player.getInventory().adds(I.BONES, 1);
  player.setLocation(new core.Location(...OUTSIDE));
  const messages = [];
  player.sendMessage = (text) => messages.push(text);
  online.push(player);
  return Object.assign(player, { messages });
}

const coins = (player) => player.getInventory().getAmount(I.COINS);

function complete(player, number) {
  const request = { player, number, completed: false, already: false, error: null };
  content.emitCustomEvent("ascendia:complete-ascension", request);
  return request;
}

function completeUpTo(player, number) {
  for (let each = 1; each <= number; each++) assert.equal(complete(player, each).completed, true, `Ascension ${each} completes`);
}

/** Runs fn with console.info silenced. */
function silently(fn) {
  const info = console.info;
  console.info = () => {};
  try {
    return fn();
  } finally {
    console.info = info;
  }
}

/** Runs fn with console.error caught; returns what it printed. */
function quietly(fn) {
  const error = console.error;
  const printed = [];
  console.error = (...args) => printed.push(args.join(" "));
  try {
    fn();
  } finally {
    console.error = error;
  }
  return printed.join("\n");
}

/** Runs fn with process.exit and console.error caught; returns the exit code and what was printed. */
function catchStop(fn) {
  const exit = process.exit;
  let code = null;
  process.exit = (value) => {
    code = value;
    throw new Error("stopped");
  };
  let printed;
  try {
    printed = quietly(() => {
      try {
        silently(fn);
      } catch (stop) {
        if (code === null) throw stop;
      }
    });
  } finally {
    process.exit = exit;
  }
  return { code, printed };
}

// Each attempt goes in where the client's packet ends up: the plugin entry its listener calls, with what
// the listener passes on, which is also where a forged request ends up.

/** The object listener passes the option lower-cased (ObjectActionPacketListener), as the menu never shows it. */
function useObject(player, name, option) {
  const definition = { getName: () => name, getInteractions: () => [option] };
  const object = { getDefinition: () => definition };
  const event = { player, object, definition, objectId: 1, clickType: 1, option: option.toLowerCase(), location: { x: 3200, y: 3200, z: 0 }, handled: false };
  PluginManager.emitObjectInteraction(event);
}

const warden = () => {
  const definition = { getName: () => WARDEN, getActions: () => WARDEN_ACTIONS };
  return { getDefinition: () => definition, getCurrentDefinition: () => definition, isNpc: () => true, isPlayer: () => false };
};

function useNpc(player, option) {
  const npc = warden();
  const clickType = WARDEN_ACTIONS.indexOf(option) + 1;
  if (option === "Attack") {
    PluginManager.emitNpcAttackOption({ player, npc, npcId: 1, clickType, handled: false });
    return;
  }
  PluginManager.emitNpcInteraction({ player, npc, npcId: 1, npcIndex: 1, clickType, location: { x: 3200, y: 3200, z: 0 }, handled: false });
}

function useItem(player, option) {
  const slot = player.getInventory().getSlotForItemId(I.BONES);
  ItemActionPacketListener.handleAction(player, INVENTORY, I.BONES, slot, 1, option);
}

/** A teleport as content does it: it asks TSPS whether the destination is allowed, then moves. */
function teleport(player, [x, y, z]) {
  const destination = new core.Location(x, y, z);
  if (core.TeleportHandler.destinationAllowed(player, destination)) player.setLocation(destination);
}

function clickScreen(player) {
  PluginManager.emitInterfaceActionClick({ player, buttonId: (SCREEN << 16) | 3, action: 1, groupId: SCREEN, childId: 3, handled: false });
}

function runCommand(player) {
  CommandPacketListener.execute(player, `::${COMMAND}`);
}

/** One attempt per kind of entrance; each reports whether the content ran. */
const ATTEMPTS = {
  object: (player) => useObject(player, GATE, "Enter"),
  npc: (player) => useNpc(player, "Talk-to"),
  item: (player) => useItem(player, "Bury"),
  teleport: (player) => teleport(player, INSIDE),
  screen: (player) => clickScreen(player),
  command: (player) => runCommand(player),
};

function ran(kind, player) {
  const before = { coins: coins(player), where: player.getLocation().clone() };
  ATTEMPTS[kind](player);
  const moved = !player.getLocation().equals(before.where);
  return coins(player) !== before.coins || moved;
}

function guard(player, key, leader) {
  const request = { player, key, leader, allowed: null, access: null, uniqueDrops: null, error: null };
  content.emitCustomEvent("ascendia:guard", request);
  return request;
}

const pending = (player) => MultiChatboxPrompt.getPending(player);

function choose(player, option) {
  const index = pending(player).options.indexOf(option);
  assert.ok(index >= 0, `the choice offers "${option}"`);
  PluginManager.emitInterfaceActionClick({
    player,
    buttonId: MultiChatboxPrompt.OPTIONS_WIDGET_ID,
    action: 0,
    slot: index + 1,
    groupId: 219,
    childId: 1,
    handled: false,
  });
}

// 1. One guard per kind of entrance, and each asks the register.

for (const kind of Object.keys(ATTEMPTS)) {
  test(`the ${kind} guard refuses without the key and lets the player through with it`, () => {
    const player = login(`Closed ${kind}`);
    assert.equal(ran(kind, player), false, "without the key the content does not run");
    assert.ok(asked.includes(KEY), "the guard asked the register");
    assert.ok(player.messages.includes(`${keyOf(KEY).naam_en} is sealed.`), `the lock message: ${player.messages.join(" | ")}`);
    completeUpTo(player, keyOf(KEY).ascension);
    asked = [];
    assert.equal(ran(kind, player), true, "with the key the content runs");
    assert.ok(asked.includes(KEY), "the guard asked the register again");
  });
}

test("the NPC guard covers every option of the NPC, Attack too", () => {
  const player = login("Attacker");
  const before = coins(player);
  useNpc(player, "Attack");
  assert.equal(coins(player), before, "Attack is refused");
  completeUpTo(player, keyOf(KEY).ascension);
  useNpc(player, "Attack");
  assert.equal(coins(player), before - COST, "with the key the attack goes on");
});

// A spell cast on an NPC, auto-retaliate and every other attack skip the Attack option: each asks TSPS
// whether the attack may happen (canAttack), and TSPS says the refusing line on the player's own attack.
test("the NPC guard refuses every attack on the NPC, a spell too, and the core says it is sealed", () => {
  const player = login("Caster");
  const npc = warden();
  const refused = PluginManager.emitCanAttackDecision(player, npc);
  assert.equal(refused.allow, false, "the attack is refused");
  assert.equal(refused.message, `${keyOf(KEY).naam_en} is sealed.`, "the line the core says");
  assert.equal(player.messages.length, 0, "the check itself sends nothing: it also runs when nobody attacks");
  assert.notEqual(PluginManager.emitCanAttackDecision(npc, player).allow, false, "the NPC may still attack the player");
  completeUpTo(player, keyOf(KEY).ascension);
  assert.notEqual(PluginManager.emitCanAttackDecision(player, npc).allow, false, "with the key the attack goes on");
});

test("an item entrance on Wield refuses putting the item on, whatever route equips it", () => {
  const player = login("Wielder");
  player.getInventory().adds(I.BRONZE_DAGGER, 1);
  const worn = () => player.getEquipment().getAmount(I.BRONZE_DAGGER);
  const sealed = () => player.messages.filter((line) => line === `${keyOf(KEY).naam_en} is sealed.`).length;
  ItemActionPacketListener.handleAction(player, INVENTORY, I.BRONZE_DAGGER, player.getInventory().getSlotForItemId(I.BRONZE_DAGGER), 1, "Wield");
  assert.equal(worn(), 0, "the click on Wield is refused");
  assert.equal(sealed(), 1, "one lock message for one click");
  EquipPacketListener.equip(player, I.BRONZE_DAGGER, player.getInventory().getSlotForItemId(I.BRONZE_DAGGER), EQUIP_FROM);
  assert.equal(worn(), 0, "the menu's Wield, which equips straight away, is refused too");
  assert.equal(player.getInventory().getAmount(I.BRONZE_DAGGER), 1, "the dagger stays in the inventory");
  assert.equal(sealed(), 2);
  completeUpTo(player, keyOf(KEY).ascension);
  EquipPacketListener.equip(player, I.BRONZE_DAGGER, player.getInventory().getSlotForItemId(I.BRONZE_DAGGER), EQUIP_FROM);
  assert.equal(worn(), 1, "with the key the dagger goes on");
});

// The object listener lower-cases the option (useObject above), an item click carries the client's text,
// and an object click that comes without one gets the menu's own text from TSPS (emitObjectInteraction).
test("an entrance's option is matched whatever its case", () => {
  const player = login("Shouter");
  const before = coins(player);
  useItem(player, "BURY");
  useItem(player, "bury");
  assert.equal(coins(player), before, "a forged BURY or bury is refused like Bury");
  const definition = { getName: () => GATE, getInteractions: () => ["Enter"] };
  PluginManager.emitObjectInteraction({ player, object: { getDefinition: () => definition }, definition, objectId: 1, clickType: 1, handled: false });
  assert.equal(coins(player), before, "Enter, as the menu writes it, is refused like enter");
  assert.equal(player.messages.filter((line) => line === `${keyOf(KEY).naam_en} is sealed.`).length, 3, player.messages.join(" | "));
});

test("an entrance that names an option guards only that option; other entrances are left alone", () => {
  const player = login("Peeker");
  const before = coins(player);
  useObject(player, GATE, "Peek");
  assert.equal(coins(player), before - COST, "Peek on the gate is not guarded");
  useObject(player, OPEN_DOOR, "Open");
  assert.equal(coins(player), before - 2 * COST, "a door no part named is not guarded");
  teleport(player, OUTSIDE.map((value, index) => (index < 2 ? value + 1 : value)));
  assert.deepEqual([player.getLocation().getX(), player.getLocation().getY()], [OUTSIDE[0] + 1, OUTSIDE[1] + 1], "a teleport outside the area is not guarded");
  assert.equal(asked.length, 0, "nothing unguarded asks the register");
  assert.equal(player.messages.length, 0, "and no lock message");
});

test("a teleport into the area is refused on every level unless the entrance names its levels", () => {
  const player = login("Climber");
  teleport(player, [INSIDE[0], INSIDE[1], 1]);
  assert.notEqual(player.getLocation().getZ(), 1, "refused on level 1 too");
  teleport(player, [UPSTAIRS.minX, UPSTAIRS.minY, 1]);
  assert.notEqual(player.getLocation().getX(), UPSTAIRS.minX, "refused on the level the entrance names");
  teleport(player, [UPSTAIRS.minX, UPSTAIRS.minY, 0]);
  assert.deepEqual(
    [player.getLocation().getX(), player.getLocation().getZ()],
    [UPSTAIRS.minX, 0],
    "allowed on a level the entrance does not name",
  );
});

test("ascendia:guard: content that decides at its own moment asks the same guard", () => {
  const player = login("Asker");
  const refused = guard(player, KEY);
  assert.equal(refused.allowed, false);
  assert.equal(refused.access, "closed");
  assert.ok(player.messages.includes(`${keyOf(KEY).naam_en} is sealed.`), "the refusal sends the lock message");
  completeUpTo(player, keyOf(KEY).ascension);
  const open = guard(player, KEY);
  assert.equal(open.allowed, true);
  assert.equal(open.uniqueDrops, true);
});

test("ascendia:guard: a guest of a party leader with the key comes along, without unique drops", () => {
  const leader = login("Leader");
  completeUpTo(leader, keyOf(KEY).ascension);
  const follower = login("Follower");
  const along = guard(follower, KEY, leader);
  assert.equal(along.allowed, true);
  assert.equal(along.access, "guest");
  assert.equal(along.uniqueDrops, false);
  assert.equal(follower.messages.length, 0, "a guest gets no lock message");
});

test("ascendia:guard: an unknown key is refused and logged", () => {
  const player = login("Lost");
  let request;
  const printed = quietly(() => (request = guard(player, "boss.no_such_boss")));
  assert.equal(request.allowed, false);
  assert.match(request.error, /boss\.no_such_boss/);
  assert.match(printed, /boss\.no_such_boss/);
});

// 2. The lock message: the part, the Ascension and the first missing step, and 'Open The Ascent'.

test("the lock message names the part, the Ascension and the first missing step of the Climb the player is on", () => {
  const climb = ascensionOf(1).climb;
  judge = meets(climb[0], climb[1]);
  const player = login("Newcomer");
  useObject(player, GATE, "Enter");
  assert.deepEqual(player.messages, [
    `${keyOf(KEY).naam_en} is sealed.`,
    `It opens with ${label(keyOf(KEY).ascension)}.`,
    `Next step (${label(1)}): ${climb[2].tekst_en}.`,
  ]);
});

test("the first missing step comes from the Climb after the last completed Ascension", () => {
  const climb = ascensionOf(3).climb;
  judge = meets(climb[0]);
  const player = login("Halfway");
  completeUpTo(player, 2);
  useObject(player, GATE, "Enter");
  assert.ok(player.messages.includes(`Next step (${label(3)}): ${climb[1].tekst_en}.`), player.messages.join(" | "));
});

test("without a step engine the first step of the Climb is the next one", () => {
  const player = login("Early");
  useObject(player, GATE, "Enter");
  assert.ok(player.messages.includes(`Next step (${label(1)}): ${ascensionOf(1).climb[0].tekst_en}.`), player.messages.join(" | "));
});

test("a small lock whose key is open names its own requirement", () => {
  const player = login("Raider");
  completeUpTo(player, keyOf(KEY).ascension);
  useObject(player, HARD_GATE, "Enter");
  assert.deepEqual(player.messages, [`${lockOf(SMALL_LOCK).naam_en} is sealed.`, `Next step (${lockOf(SMALL_LOCK).naam_en}): ${lockOf(SMALL_LOCK).tekst_en}`]);
  judge = meets(lockOf(SMALL_LOCK).vereist);
  const before = coins(player);
  useObject(player, HARD_GATE, "Enter");
  assert.equal(coins(player), before - COST, "with the requirement met the gate opens");
});

test("a small lock whose key is closed names the Ascension of that key", () => {
  const player = login("Eager");
  useObject(player, HARD_GATE, "Enter");
  assert.equal(player.messages[0], `${lockOf(SMALL_LOCK).naam_en} is sealed.`);
  assert.equal(player.messages[1], `It opens with ${label(keyOf(KEY).ascension)}.`);
  assert.match(player.messages[2], new RegExp(`^Next step \\(${label(1)}\\): `));
});

test("the lock message offers 'Open The Ascent', which asks the guide to open the tile of the key", () => {
  const player = login("Reader");
  useObject(player, GATE, "Enter");
  assert.deepEqual(pending(player).options, ["Open The Ascent", "Not now"]);
  const opened = [];
  guide = (request) => {
    opened.push([request.player, request.key]);
    request.opened = true;
  };
  choose(player, "Open The Ascent");
  assert.deepEqual(opened, [[player, KEY]], "the guide is asked to open the tile of the key");
  assert.equal(pending(player), null, "the choice is closed");
});

test("'Open The Ascent' says so when there is no guide yet; 'Not now' does nothing", () => {
  const player = login("Patient");
  useObject(player, GATE, "Enter");
  const before = player.messages.length;
  choose(player, "Not now");
  assert.equal(player.messages.length, before, "'Not now' sends nothing");
  useObject(player, GATE, "Enter");
  choose(player, "Open The Ascent");
  assert.equal(player.messages.at(-1), "The Ascent is not available yet.");
});

test("every key and small lock has the English texts the lock message reads, and the start checks it", () => {
  const SKILLS = core.Skill.values().map((skill) => skill.getName().toLowerCase());
  const broken = [
    [(d) => delete d.unlocks.sleutels[0].naam_en, (d) => [d.unlocks.sleutels[0].id, "naam_en"]],
    [(d) => delete d.unlocks.kleine_sloten[0].naam_en, (d) => [d.unlocks.kleine_sloten[0].id, "naam_en"]],
    [(d) => (d.unlocks.kleine_sloten[0].tekst_en = " "), (d) => [d.unlocks.kleine_sloten[0].id, "tekst_en"]],
    [(d) => delete d.ascensions.ascensions[0].climb[0].tekst_en, (d) => [d.ascensions.ascensions[0].climb[0].id, "tekst_en"]],
  ];
  assert.deepEqual(DesignData.validateDesign(DesignData.readDesign(DESIGN_DIR), SKILLS), [], "the design data as it is has every text");
  for (const [breakIt, named] of broken) {
    const read = DesignData.readDesign(DESIGN_DIR);
    const names = named(read);
    breakIt(read);
    const errors = DesignData.validateDesign(read, SKILLS);
    assert.ok(errors.some((error) => names.every((name) => error.includes(name))), `a message names ${names.join(" and ")}: ${errors.join(" | ")}`);
  }
});

// 3. A refused request changes nothing: no teleport, no item gone, no currency gone.

for (const kind of Object.keys(ATTEMPTS)) {
  test(`a refused ${kind} request changes nothing`, () => {
    const player = login(`Unchanged ${kind}`);
    const where = player.getLocation().clone();
    const items = JSON.stringify(player.getInventory().getItems().map((item) => item && [item.getId(), item.getAmount()]));
    ATTEMPTS[kind](player);
    assert.ok(player.getLocation().equals(where), "no teleport");
    assert.equal(JSON.stringify(player.getInventory().getItems().map((item) => item && [item.getId(), item.getAmount()])), items, "no item and no coin gone");
  });
}

// 4. The server decides: a request the client should never send is refused all the same.

test("a click on a guarded screen the server never opened is refused, and the screen is closed", () => {
  const player = login("Forger");
  assert.notEqual(player.getInterfaceId(), SCREEN, "the server never opened the screen");
  const closed = [];
  const sender = player.getPacketSender();
  const closeInterface = sender.closeInterface.bind(sender);
  sender.closeInterface = (group) => {
    closed.push(group);
    return closeInterface(group);
  };
  const before = coins(player);
  clickScreen(player);
  assert.equal(coins(player), before, "the forged click does nothing");
  assert.deepEqual(closed, [SCREEN], "the screen is closed");
  assert.ok(player.messages.includes(`${keyOf(KEY).naam_en} is sealed.`));
});

test("a guarded command typed by hand is refused before any handler or rank check", () => {
  const player = login("Typist", core.PlayerRights.NONE);
  const before = coins(player);
  runCommand(player);
  assert.equal(coins(player), before);
  assert.ok(player.messages.includes(`${keyOf(KEY).naam_en} is sealed.`), player.messages.join(" | "));
});

// Entrances are named once every plugin has loaded; a mistake stops the start.

test("an entrance with a key the register does not know stops the start", () => {
  extra = [{ kind: "object", name: GATE, option: "Enter", key: "boss.no_such_boss" }];
  try {
    const { code, printed } = start();
    assert.equal(code, 1, "the process stops with exit code 1");
    assert.match(printed, /boss\.no_such_boss/);
  } finally {
    extra = [];
    assert.equal(start().code, null, "the entrances as they were start again");
  }
});

const MALFORMED = [
  ["an unknown kind", { kind: "door", name: GATE, key: KEY }, "door"],
  ["an object without a name", { kind: "object", key: KEY }, "name"],
  ["an option that is not text", { kind: "npc", name: WARDEN, option: 2, key: KEY }, "option"],
  ["an entrance without a key", { kind: "item", name: "Bones" }, "key"],
  ["a teleport area turned inside out", { kind: "teleport", area: { minX: 10, maxX: 5, minY: 0, maxY: 5 }, key: KEY }, "area"],
  ["a screen without a group number", { kind: "screen", group: "bank", key: KEY }, "group"],
  ["a command with a space", { kind: "command", command: "proof cmd", key: KEY }, "command"],
];

for (const [what, entrance, named] of MALFORMED) {
  test(`a mistake in an entrance stops the start: ${what}`, () => {
    extra = [entrance];
    try {
      const { code, printed } = start();
      assert.equal(code, 1, "the process stops with exit code 1");
      assert.match(printed, /\[ascendia\]/);
      assert.ok(printed.includes(named), `the message names ${named}: ${printed}`);
    } finally {
      extra = [];
      assert.equal(start().code, null, "the entrances as they were start again");
    }
  });
}

test("::asc info shows how many entrances are guarded", () => {
  const player = login("Owner");
  CommandPacketListener.execute(player, "::asc info");
  assert.ok(player.messages.includes(`Guarded entrances: ${entrances().length}.`), player.messages.join(" | "));
});

// 6. The guards keep nothing per player.

test("the guards store nothing per player", () => {
  for (const file of GUARD_SOURCES) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /persistAttribute|setAttribute/, `${path.basename(file)} stores nothing per player`);
  }
});

// 7. Other parts use the guards through custom events, described in the README.

test("other parts reach the guards through events described in the README, never by requiring them", () => {
  const readme = fs.readFileSync(path.join(CORE_DIR, "README.md"), "utf8");
  for (const event of ["ascendia:entrances", "ascendia:guard", "ascendia:open-guide"]) {
    assert.ok(readme.includes(`\`${event}\``), `the README describes ${event}`);
  }
  for (const kind of Object.keys(ATTEMPTS)) assert.ok(readme.includes(`\`${kind}\``), `the README describes the ${kind} entrance`);
  const files = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return full === CORE_DIR ? [] : files(full);
      return /\.(c?js)$/.test(entry.name) ? [full] : [];
    });
  for (const file of files(ASCENDIA_DIR)) {
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /Guards\.Ascendia|LockMessage\.Ascendia/, `${path.relative(ASCENDIA_DIR, file)} requires a guard file`);
  }
});
