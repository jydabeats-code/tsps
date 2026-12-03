/**
 * The guards: one for every kind of entrance (design.md › De regels van vergrendelen, rules 8 and 9).
 * A part names its entrances and the key each needs. On every request the guard of that kind asks the
 * register, and without the key it refuses the request on the server before any content runs, so
 * nothing changes: no teleport, no item, no currency. The player gets the lock message
 * (LockMessage.Ascendia). A button the client hides is never the only lock.
 *
 *   "ascendia:entrances" { entrances }        -> asked once every plugin has loaded, when the register
 *                                                asks ascendia:unlock-keys; a part pushes its entrances
 *                                                and the guards name their keys to the register. A
 *                                                mistake in one stops the start.
 *     { kind: "object",   name, option?, key }  an option on an object (without option: every one)
 *     { kind: "npc",      name, option?, key }  an option on an NPC (without option: every one); on
 *                                                Attack or without option also every attack on it,
 *                                                a spell and auto-retaliate included
 *     { kind: "item",     name, option?, key }  an option on an item (without option: every click,
 *                                                use and spell on it); on Wear, Wield, Equip or Hold,
 *                                                or without option, also putting it on from the
 *                                                inventory or the bank (TSPS's equip check)
 *     { kind: "teleport", area, key }           every teleport that asks TSPS's teleport check
 *                                                (teleport:can-start) and lands in area
 *                                                { minX, maxX, minY, maxY, levels? }
 *     { kind: "screen",   group, key }          every click in interface group `group`
 *     { kind: "command",  command, key }        ::command
 *   An option matches whatever its case: the object listener lower-cases it, an item click carries
 *   the client's text.
 *   "ascendia:guard" { player, key, leader }  -> for content that decides at its own moment (a raid
 *                                                gate that lets a party leader's guests in, a screen
 *                                                before it opens): sets allowed, access and
 *                                                uniqueDrops; a refusal has sent the lock message
 *   "ascendia:info" { player, lines }         -> adds the number of guarded entrances
 */
const { stopStartup } = require("./Startup.Ascendia");
const LockMessage = require("./LockMessage.Ascendia");

const OPEN = "open";
const GUEST = "guest";
const NAMED = ["object", "npc", "item"];
const KINDS = [...NAMED, "teleport", "screen", "command"];
/** canUseItem's action for a click on an item; "bonus" is a worn item's stats being counted. */
const ITEM_CLICK = "action";
const ITEM_BONUS = "bonus";
/** The options that put an item on (TSPS equips these straight from the menu: NetworkBuilder). */
const EQUIP_OPTIONS = ["wear", "wield", "equip", "hold"];
const ATTACK = "attack";
const COMMAND_WORD = /^[a-z0-9_]+$/;

let api;
/** The entrances by kind, as the parts named them. */
let entrances = tablesOf([]);
let count = 0;

const plural = (amount, word) => `${amount} ${word}${amount === 1 ? "" : "s"}`;
const isText = (value) => typeof value === "string" && value.trim().length > 0;
const isWhole = (value) => Number.isSafeInteger(value);
const lower = (text) => (typeof text === "string" ? text.toLowerCase() : null);

function isArea(area) {
  if (!area || typeof area !== "object") return false;
  const { minX, maxX, minY, maxY, levels } = area;
  if (![minX, maxX, minY, maxY].every(isWhole) || minX > maxX || minY > maxY) return false;
  return levels === undefined || (Array.isArray(levels) && levels.length > 0 && levels.every(isWhole));
}

/** What keeps the guards from using an entrance; empty when nothing does. */
function problemsOf(entrance) {
  if (!entrance || typeof entrance !== "object") return ["is not an object"];
  const problems = [];
  if (!KINDS.includes(entrance.kind)) problems.push(`has unknown kind "${entrance.kind}"; the kinds are ${KINDS.join(", ")}`);
  if (!isText(entrance.key)) problems.push("names no key");
  if (entrance.option !== undefined && !(NAMED.includes(entrance.kind) && isText(entrance.option))) {
    problems.push("has an option that is not the text of an option on an object, NPC or item");
  }
  if (NAMED.includes(entrance.kind) && !isText(entrance.name)) problems.push("has no name");
  if (entrance.kind === "teleport" && !isArea(entrance.area)) problems.push("has no area { minX, maxX, minY, maxY, levels? } with min at or below max");
  if (entrance.kind === "screen" && !(isWhole(entrance.group) && entrance.group >= 0)) problems.push("has no interface group number");
  if (entrance.kind === "command" && !(typeof entrance.command === "string" && COMMAND_WORD.test(entrance.command))) {
    problems.push("has a command that is not one lowercase word");
  }
  return problems;
}

function add(map, name, entry) {
  if (!map.has(name)) map.set(name, []);
  map.get(name).push(entry);
}

/** The entrances in lookup tables: by name for objects, NPCs and items, by group, by command. */
function tablesOf(list) {
  const tables = { object: new Map(), npc: new Map(), item: new Map(), teleport: [], screen: new Map(), command: new Map() };
  for (const entrance of list) {
    const entry = { key: entrance.key, option: lower(entrance.option), area: entrance.area };
    if (NAMED.includes(entrance.kind)) add(tables[entrance.kind], entrance.name, entry);
    if (entrance.kind === "teleport") tables.teleport.push(entry);
    if (entrance.kind === "screen") add(tables.screen, entrance.group, entry);
    if (entrance.kind === "command") add(tables.command, entrance.command, entry);
  }
  return tables;
}

/** Asks every part for its entrances; a mistake stops the start. Returns them, or null. */
function collectEntrances() {
  const request = { entrances: [] };
  api.emitCustomEvent("ascendia:entrances", request);
  const problems = request.entrances.flatMap((entrance) =>
    problemsOf(entrance).map((problem) => `Entrance ${JSON.stringify(entrance)} ${problem}`),
  );
  if (problems.length) {
    stopStartup("A part names entrances the guards cannot use", problems);
    return null;
  }
  entrances = tablesOf(request.entrances);
  count = request.entrances.length;
  console.info(`[ascendia] Guards loaded: ${plural(count, "entrance")}.`);
  return request.entrances;
}

/** The register asks which keys the parts ask about: the guards collect the entrances and name theirs. */
function nameEntranceKeys(request) {
  const named = collectEntrances();
  if (named) request.keys.push(...named.map((entrance) => entrance.key));
}

/**
 * The keys of the entrances in table under name that guard one of options (lower-case; an entry
 * without an option guards every one).
 */
function keysFor(table, name, options) {
  return (table.get(name) ?? []).filter((entry) => entry.option === null || options.includes(entry.option)).map((entry) => entry.key);
}

function askRegister(player, key, leader) {
  const request = { player, key, leader, access: null, uniqueDrops: null, error: null };
  api.emitCustomEvent("ascendia:has-unlock", request);
  return request;
}

/** The first of keys the player does not hold, or null when every one is open. */
function closedKey(player, keys) {
  return keys.find((key) => askRegister(player, key).access !== OPEN) ?? null;
}

function guardObject(event) {
  const key = closedKey(event.player, keysFor(entrances.object, event.definition?.getName?.(), [lower(event.option)]));
  if (!key) return;
  event.handled = true;
  LockMessage.send(api, event.player, key);
}

const npcDefinition = (npc, player) => npc?.getCurrentDefinition?.(player) ?? npc?.getDefinition?.();

function guardNpc(event) {
  const definition = event.definition ?? npcDefinition(event.npc, event.player);
  const option = lower(definition?.getActions?.()?.[event.clickType - 1]);
  const key = closedKey(event.player, keysFor(entrances.npc, definition?.getName?.(), [option]));
  if (!key) return;
  event.handled = true;
  LockMessage.send(api, event.player, key);
}

/**
 * Every attack by a player on a guarded NPC, the ones that skip the Attack option too (a spell cast on
 * it, auto-retaliate). TSPS also asks when nobody attacks, so this sends nothing: TSPS says `message`
 * on the player's own attack.
 */
function guardAttack(event) {
  const { attacker, target } = event ?? {};
  if (!attacker?.isPlayer?.() || !target?.isNpc?.()) return;
  const key = closedKey(attacker, keysFor(entrances.npc, npcDefinition(target, attacker)?.getName?.(), [ATTACK]));
  if (!key) return;
  event.allow = false;
  event.message = LockMessage.sealedLine(key) ?? undefined;
}

function guardItem(event) {
  if (event.action === ITEM_BONUS) return;
  const name = api.core.ItemDefinition.forId(event.itemId)?.getName?.();
  const option = event.action === ITEM_CLICK ? lower(event.option) : null;
  const key = closedKey(event.player, keysFor(entrances.item, name, [option]));
  if (!key) return;
  event.allow = false;
  LockMessage.send(api, event.player, key);
}

/**
 * Putting an item on from the inventory or the bank: the menu's Wear or Wield equips without a click
 * check. A part that fills a worn slot itself (a preset) asks ascendia:guard first.
 */
function guardEquip(event) {
  const key = closedKey(event.player, keysFor(entrances.item, event.item?.getDefinition?.()?.getName?.(), EQUIP_OPTIONS));
  if (!key) return;
  event.allow = false;
  LockMessage.send(api, event.player, key);
}

function inArea({ minX, maxX, minY, maxY, levels }, x, y, z) {
  return x >= minX && x <= maxX && y >= minY && y <= maxY && (!levels || levels.includes(z));
}

function guardTeleport(restriction) {
  const { player, destination } = restriction ?? {};
  if (!player || !destination || restriction.allow === false) return;
  const [x, y, z] = [destination.getX(), destination.getY(), destination.getZ()];
  const key = closedKey(player, entrances.teleport.filter((entry) => inArea(entry.area, x, y, z)).map((entry) => entry.key));
  if (!key) return;
  restriction.allow = false;
  LockMessage.send(api, player, key);
}

function guardScreen(event) {
  const group = isWhole(event.groupId) ? event.groupId : event.buttonId >>> 16;
  const key = closedKey(event.player, keysFor(entrances.screen, group, []));
  if (!key) return;
  event.handled = true;
  event.player.getPacketSender().closeInterface(group);
  LockMessage.send(api, event.player, key);
}

function guardCommand(event) {
  const key = closedKey(event.player, keysFor(entrances.command, event.base, []));
  if (!key) return;
  event.handled = true;
  LockMessage.send(api, event.player, key);
}

function answerGuard(request) {
  if (!request || typeof request !== "object") return;
  const answer = askRegister(request.player, request.key, request.leader);
  request.access = answer.access;
  request.uniqueDrops = answer.uniqueDrops;
  request.allowed = answer.access === OPEN || answer.access === GUEST;
  if (answer.error) {
    request.error = answer.error;
    return;
  }
  if (!request.allowed) LockMessage.send(api, request.player, request.key);
}

function reportInfo(request) {
  if (request?.player) request.lines.push(`Guarded entrances: ${count}.`);
}

function register(pluginApi) {
  api = pluginApi;
  api.onCustomEvent("ascendia:unlock-keys", nameEntranceKeys);
  api.onBeforeObjectInteraction(guardObject);
  api.onBeforeNpcInteraction(guardNpc);
  api.onNpcAttackOption(guardNpc);
  api.onCanAttack(guardAttack);
  api.onCanUseItem(guardItem);
  api.onCanEquip(guardEquip);
  api.onCustomEvent("teleport:can-start", guardTeleport);
  api.onInterfaceActionClick(guardScreen);
  api.onCommand(guardCommand);
  api.onCustomEvent("ascendia:guard", answerGuard);
  api.onCustomEvent("ascendia:info", reportInfo);
}

module.exports = { register, problemsOf };
