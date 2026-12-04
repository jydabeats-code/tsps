/**
 * The bonus function: one sum for damage and one for drop rate (design.md › Het bonusplafond). Every
 * source of bonus goes through it; no other part adds bonus up itself. Each kind's sum stops at the
 * cap, content.json bonusplafond_procent (1,000%, the same for everyone), and never falls below 0%:
 * a source that takes bonus away (the Huntsman's Grimoire's drop rate) eats other bonus, but never
 * makes a player worse off than one without any.
 *
 * A source is one of two kinds:
 *  - announced: a part pushes { id, name, amount(player, kind) } once every plugin has loaded. amount
 *    gives the percent it adds for that player (0 for none; below 0 takes away). Two with one id, or
 *    one that is not a source, stops the start.
 *  - temporary: added for one player with an end time on the real clock, saved with the player. It
 *    survives logging out, and runs out while the player is away too. The same id again replaces it.
 *
 * The sum reaches the game through hooks TSPS already has:
 *  - damage: TSPS's onCombatHitDamage. A player's hit on an NPC is multiplied by 1 + sum / 100, rounded
 *    down as TSPS rounds scaled hits. Hits on players and hits by NPCs are left alone.
 *  - drop rate: NpcDrops's npc-drops:chance. An NPC kill's rare drops, those rarer than content.json
 *    droprate_zeldzamer_dan in the NPC's own table (npc-drops:describe), are 1 + sum / 100 times as
 *    likely. Rollers outside NpcDrops's NPC tables (drops:chance: raids, Barrows, chests, caskets)
 *    pass no table to judge, so they get no drop rate from here.
 *
 * Other parts talk to it through custom events, all synchronous:
 *
 *   "ascendia:bonus-sources" { sources }              -> asked once every plugin has loaded: a part
 *                                                        pushes { id, name, amount(player, kind) }
 *   "ascendia:bonus" { player, kind }                 -> percent: the sum after cap and floor; total:
 *                                                        the sum as it is; cap; sources: every source
 *                                                        that gives this kind, { id, name, percent,
 *                                                        endsAt } (endsAt null when announced). Frozen.
 *                                                        An unknown kind or no player sets error.
 *   "ascendia:bonus-temporary" { player, id, name,    -> added = true, or error. amounts: { damage,
 *        amounts, minutes }                              dropRate }, at least one; minutes above 0
 *   "ascendia:info" { player, lines }                 -> adds each kind's sum and sources
 *   "agent:advance-time" { player, ms, handledBy }    -> moves the player's end times ms closer
 *   ::asc bonus <damage|dropRate> <percent> <minutes> -> a temporary test source; 0 percent removes it
 */
const DesignData = require("./DesignData.Ascendia");
const { stopStartup } = require("./Startup.Ascendia");
const { wrap } = require("./Chat.Ascendia");

const TEMPORARY_ATTRIBUTE = "ascendia-bonus:temporary";

const DAMAGE = "damage";
const DROP_RATE = "dropRate";
const KINDS = Object.freeze([DAMAGE, DROP_RATE]);
const LABELS = { [DAMAGE]: "Damage", [DROP_RATE]: "Drop rate" };
const LOWER = { [DAMAGE]: "damage", [DROP_RATE]: "drop rate" };
const CAP_FIELD = "bonusplafond_procent";
const RARE_FIELD = "droprate_zeldzamer_dan";
const MINUTE = 60_000;
/** Lowercase words of letters, digits and _, joined by dots, as the counters' names: halo.radiant. */
const ID = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;
const FRACTION = /^(\d+)\/(\d+)$/;

const SUBCOMMAND = "bonus";
const USAGE = `Usage: ::asc ${SUBCOMMAND} <damage|dropRate> <percent> <minutes>. 0 percent removes it.`;
const TEST_SOURCE_NAME = "Test bonus";
const TEST_SOURCE_IDS = { [DAMAGE]: "asc.test.damage", [DROP_RATE]: "asc.test.drop_rate" };
const KIND_WORDS = { damage: DAMAGE, droprate: DROP_RATE };

/** The cap and the rare-drop limit from content.json; set by loadLimits. */
let cap = 0;
let rareLimit = 0;
/** Every announced source by id; set once every plugin has loaded. */
let sources = new Map();
/** The ids of announced sources that broke once: logged that time only. */
const reportedBroken = new Set();
let api;

const who = (player) => player?.getUsername?.() ?? "nobody";
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

// The limits in the design data

/** The number a fraction such as "1/10" stands for, or null when it is not one between 0 and 1. */
function fraction(text) {
  const match = typeof text === "string" ? FRACTION.exec(text) : null;
  if (!match) return null;
  const value = Number(match[1]) / Number(match[2]);
  return value > 0 && value <= 1 ? value : null;
}

/** The cap and the rare-drop limit, and every mistake that keeps them from being read. */
function readLimits(design) {
  const content = design?.content ?? {};
  const errors = [];
  const read = { cap: content[CAP_FIELD], rareLimit: fraction(content[RARE_FIELD]) };
  if (!isNumber(read.cap) || read.cap <= 0) errors.push(`content.json ${CAP_FIELD} is ${JSON.stringify(read.cap)}: it must be a number above 0`);
  if (read.rareLimit === null) errors.push(`content.json ${RARE_FIELD} is ${JSON.stringify(content[RARE_FIELD])}: it must be a chance such as "1/10"`);
  return { ...read, errors };
}

/** Reads the cap and the rare-drop limit; a mistake stops the start. */
function loadLimits(design) {
  if (!design) {
    stopStartup("The bonus limits could not be read", ["the design data has not loaded"]);
    return;
  }
  const read = readLimits(design);
  if (read.errors.length) {
    stopStartup("The bonus limits in content.json have mistakes", read.errors);
    return;
  }
  ({ cap, rareLimit } = read);
}

// Announced sources

/** Every mistake in the announced sources, as readable messages; empty when none. */
function validateSources(list) {
  const errors = [];
  const seen = new Set();
  for (const each of list) {
    if (!each || typeof each !== "object") {
      errors.push(`A part announced ${JSON.stringify(each)}, which is not a source: give { id, name, amount(player, kind) }`);
      continue;
    }
    const { id, name, amount } = each;
    if (typeof id !== "string" || !id) {
      errors.push(`A bonus source "${name ?? "?"}" has no id`);
      continue;
    }
    if (!ID.test(id)) errors.push(`Bonus source id "${id}" is not lowercase words joined by dots`);
    if (seen.has(id)) errors.push(`Bonus source "${id}" is announced twice`);
    seen.add(id);
    if (typeof name !== "string" || !name.trim()) errors.push(`Bonus source "${id}" has no name`);
    if (typeof amount !== "function") errors.push(`Bonus source "${id}" has no amount function`);
  }
  return errors;
}

/** Once every plugin has loaded: each part announces its sources; a mistake in one stops the start. */
function loadSources() {
  const request = { sources: [] };
  api.emitCustomEvent("ascendia:bonus-sources", request);
  const errors = validateSources(request.sources);
  if (errors.length) {
    stopStartup("A part announces bonus sources with mistakes", errors);
    return;
  }
  sources = new Map(request.sources.map((each) => [each.id, each]));
  reportedBroken.clear();
  const plural = sources.size === 1 ? "source" : "sources";
  console.info(`[ascendia] Bonus loaded: ${sources.size} ${plural}, cap ${cap}%, drop rate for drops rarer than 1 in ${Math.round(1 / rareLimit)}.`);
}

/** What an announced source gives this player of this kind; 0, logged once, when it breaks. */
function amountOf(each, player, kind) {
  let value;
  try {
    value = each.amount(player, kind);
  } catch (error) {
    value = error;
  }
  if (isNumber(value)) return value;
  if (!reportedBroken.has(each.id)) {
    reportedBroken.add(each.id);
    const why = value instanceof Error ? `threw ${value.message}` : `gave ${String(value)}, not a number`;
    console.error(`[ascendia] Bonus source "${each.id}" ${why} (${kind} for ${who(player)}); it counts as 0%`);
  }
  return 0;
}

// Temporary sources

/** The player's temporary sources that have not run out. */
function temporaryOf(player) {
  const now = Date.now();
  const saved = player?.getAttribute?.(TEMPORARY_ATTRIBUTE);
  return Array.isArray(saved) ? saved.filter((each) => each && each.endsAt > now) : [];
}

/** Saves the given temporary sources, leaving out those that have run out. */
function storeTemporary(player, list) {
  const now = Date.now();
  player.setAttribute(TEMPORARY_ATTRIBUTE, list.filter((each) => each.endsAt > now));
}

/** Why this temporary source cannot be added, or null when it can. */
function temporaryRefusal({ player, id, name, amounts, minutes }) {
  if (!player) return "it names no player";
  if (typeof id !== "string" || !ID.test(id)) return `id "${String(id)}" is not lowercase words joined by dots`;
  if (sources.has(id)) return `"${id}" is the id of an announced source`;
  if (typeof name !== "string" || !name.trim()) return `"${id}" has no name`;
  if (!amounts || typeof amounts !== "object") return `"${id}" has no amounts`;
  const kinds = Object.keys(amounts);
  if (!kinds.length) return `"${id}" has no amounts`;
  const unknown = kinds.filter((kind) => !KINDS.includes(kind));
  if (unknown.length) return `"${id}" has unknown kind ${unknown.join(", ")}; the kinds are ${KINDS.join(" and ")}`;
  const wrong = kinds.filter((kind) => !isNumber(amounts[kind]));
  if (wrong.length) return `"${id}" gives ${wrong.map((kind) => `${kind} ${JSON.stringify(amounts[kind])}`).join(", ")}: a percent is a number`;
  if (!isNumber(minutes) || minutes <= 0) return `"${id}" lasts ${String(minutes)} minutes: it must last above 0`;
  return null;
}

/** Adds or replaces a temporary source, ending `minutes` from now. */
function putTemporary(player, id, name, amounts, minutes) {
  const entry = { id, name, amounts: { ...amounts }, endsAt: Date.now() + Math.round(minutes * MINUTE) };
  storeTemporary(player, [...temporaryOf(player).filter((each) => each.id !== id), entry]);
}

function removeTemporary(player, id) {
  storeTemporary(player, temporaryOf(player).filter((each) => each.id !== id));
}

// The sum

function checkKind(kind) {
  if (!KINDS.includes(kind)) throw new TypeError(`Unknown bonus kind "${String(kind)}"; the kinds are ${KINDS.join(" and ")}`);
}

/** Every source that gives this player some of this kind: announced first, then temporary. */
function sourcesOf(player, kind) {
  checkKind(kind);
  const list = [];
  for (const each of sources.values()) {
    const percent = amountOf(each, player, kind);
    if (percent !== 0) list.push({ id: each.id, name: each.name, percent, endsAt: null });
  }
  for (const each of temporaryOf(player)) {
    const percent = each.amounts?.[kind];
    if (isNumber(percent) && percent !== 0) list.push({ id: each.id, name: each.name, percent, endsAt: each.endsAt });
  }
  return list;
}

/** The sum and its sources, before and after the cap and the floor of 0%. */
function bonusOf(player, kind) {
  const list = sourcesOf(player, kind);
  const total = list.reduce((sum, each) => sum + each.percent, 0);
  return { percent: Math.min(cap, Math.max(0, total)), total, cap, sources: list };
}

/** The percent of this kind the player gets: every source added up, at most the cap, at least 0. */
function getBonus(player, kind) {
  return bonusOf(player, kind).percent;
}

// Damage

/** TSPS's onCombatHitDamage: a player's hit on an NPC, times 1 + the damage bonus. */
function addDamage({ attacker, target, damage }) {
  if (!attacker?.isPlayer?.() || !target?.isNpc?.() || !damage) return;
  const percent = getBonus(attacker.getAsPlayer(), DAMAGE);
  if (percent > 0) damage.multiplyDamage(1 + percent / 100);
}

// Drop rate

/** How likely a drop-table row is, or null when the row does not say. */
function chanceOf(row) {
  const outOf = Number(row.out_of);
  if (!(outOf > 0)) return null;
  const weight = isNumber(row.weight) && row.weight > 0 ? row.weight : 1;
  const accessWeight = Number(row.group_access_weight);
  const accessOutOf = Number(row.group_access_out_of);
  const access = accessWeight > 0 && accessOutOf > 0 ? accessWeight / accessOutOf : 1;
  return (weight / outOf) * access;
}

/** Every row a chance rule can match, as [label, chance]: the label NpcDrops matches rules against. */
function rowsOf(table) {
  const rows = [];
  const add = (label, chance) => {
    if (label) rows.push([String(label), chance]);
  };
  for (const row of table.entries ?? []) {
    // Always-drops, empty slots and shared tables (the rare drop table) are not a rare drop.
    if (row.always || row.nothing || row.shared_table) continue;
    add(row.name || row.key, chanceOf(row));
  }
  for (const row of table.tertiary ?? []) add(row.name || row.key, chanceOf(row));
  for (const group of table.tertiary_groups ?? []) {
    for (const row of group.entries ?? []) add(row.name || row.key, chanceOf(row));
  }
  for (const stage of table.reward_chain?.stages ?? []) {
    const stageChance = chanceOf(stage);
    // NpcDrops scales a stage's chance by the rules on its label and by those on its rows. The rows
    // carry the bonus, each by its own rarity, so the stage itself never counts: naming it too would
    // count the bonus twice (1 + sum / 100, squared).
    add(stage.name || stage.key, null);
    for (const row of stage.entries ?? []) {
      const share = isNumber(row.weight) && stage.main_max_roll > 0 ? row.weight / stage.main_max_roll : null;
      add(row.name || row.key, stageChance !== null && share !== null ? stageChance * share : null);
    }
  }
  return rows;
}

/** The labels whose every row in this table is rarer than `limit`: the drops drop rate makes likelier. */
function rareNames(table, limit) {
  const rare = new Map();
  for (const [label, chance] of rowsOf(table)) {
    const isRare = chance !== null && chance < limit;
    rare.set(label, (rare.get(label) ?? true) && isRare);
  }
  return new Set([...rare].filter(([, isRare]) => isRare).map(([label]) => label));
}

/** NpcDrops's npc-drops:chance: the kill's rare drops are 1 + the drop-rate bonus times as likely. */
function addDropRate(request) {
  if (!request?.player || !Array.isArray(request.rules) || !Number.isInteger(request.npcId)) return;
  const percent = getBonus(request.player, DROP_RATE);
  if (percent <= 0) return;
  const described = { player: request.player, npc: request.npc ?? null, npcId: request.npcId, source: null };
  api.emitCustomEvent("npc-drops:describe", described);
  const table = described.source?.table;
  if (!table) return;
  const names = rareNames(table, rareLimit);
  if (!names.size) return;
  request.rules.push({ pattern: { test: (label) => names.has(String(label ?? "")) }, multiplier: 1 + percent / 100 });
}

// Events

function answerBonus(request) {
  if (!request || typeof request !== "object") return;
  if (!request.player) {
    request.error = "it names no player";
    return;
  }
  if (!KINDS.includes(request.kind)) {
    request.error = `unknown kind "${String(request.kind)}"; the kinds are ${KINDS.join(" and ")}`;
    return;
  }
  const read = bonusOf(request.player, request.kind);
  request.percent = read.percent;
  request.total = read.total;
  request.cap = read.cap;
  request.sources = Object.freeze(read.sources.map((each) => Object.freeze(each)));
}

function answerTemporary(request) {
  if (!request || typeof request !== "object") return;
  const error = temporaryRefusal(request);
  if (error) {
    request.error = error;
    console.error(`[ascendia] Temporary bonus not added for ${who(request.player)}: ${error}`);
    return;
  }
  putTemporary(request.player, request.id, request.name, request.amounts, request.minutes);
  request.added = true;
}

/** agent:advance-time: the player's end times come ms closer, as if that time had passed. */
function advanceTime(event) {
  const ms = Number(event?.ms);
  if (!event?.player || !(ms > 0)) return;
  const list = temporaryOf(event.player);
  if (!list.length) return;
  storeTemporary(event.player, list.map((each) => ({ ...each, endsAt: each.endsAt - ms })));
  event.handledBy?.push?.("Ascendia bonuses");
}

/** A logged-in player's sources that ran out while away are not saved again. */
function pruneOnLogin({ player }) {
  const saved = player?.getAttribute?.(TEMPORARY_ATTRIBUTE);
  if (Array.isArray(saved) && saved.length) storeTemporary(player, saved);
}

const minutesLeft = (endsAt) => Math.max(1, Math.ceil((endsAt - Date.now()) / MINUTE));

function reportInfo(request) {
  if (!request?.player) return;
  for (const kind of KINDS) {
    const read = bonusOf(request.player, kind);
    if (!read.sources.length) {
      request.lines.push(`${LABELS[kind]} bonus: 0% (no sources)`);
      continue;
    }
    request.lines.push(`${LABELS[kind]} bonus: ${read.percent}% (sum ${read.total}%, cap ${read.cap}%)`);
    const entries = read.sources.map((each) => `${each.name} ${each.percent}%${each.endsAt === null ? "" : ` (${minutesLeft(each.endsAt)} min left)`}`);
    request.lines.push(...wrap(`${LABELS[kind]} sources: `, entries));
  }
}

function listSubcommand(request) {
  request.names.push(SUBCOMMAND);
}

function runSubcommand(request) {
  if (request.sub !== SUBCOMMAND) return;
  request.handled = true;
  const { player } = request;
  const [word, written, time] = request.args;
  const kind = KIND_WORDS[(word ?? "").toLowerCase()];
  const percent = /^-?\d+$/.test(written ?? "") ? Number(written) : Number.NaN;
  const minutes = /^\d+$/.test(time ?? "") ? Number(time) : Number.NaN;
  if (!kind || !Number.isSafeInteger(percent)) {
    player.sendMessage(USAGE);
    return;
  }
  if (percent === 0) {
    removeTemporary(player, TEST_SOURCE_IDS[kind]);
    player.sendMessage(`Test bonus: ${LOWER[kind]} removed. The ${LOWER[kind]} bonus is now ${getBonus(player, kind)}%.`);
    return;
  }
  if (!Number.isSafeInteger(minutes) || minutes <= 0) {
    player.sendMessage(USAGE);
    return;
  }
  putTemporary(player, TEST_SOURCE_IDS[kind], TEST_SOURCE_NAME, { [kind]: percent }, minutes);
  player.sendMessage(`Test bonus: ${LOWER[kind]} ${percent}% for ${minutes} minutes. The ${LOWER[kind]} bonus is now ${getBonus(player, kind)}%.`);
}

function register(pluginApi) {
  api = pluginApi;
  loadLimits(DesignData.getDesign());
  api.persistAttribute(TEMPORARY_ATTRIBUTE, []);
  api.onCustomEvent("plugins:loaded", loadSources);
  api.onPlayerLogin(pruneOnLogin);
  api.onCombatHitDamage(addDamage);
  api.onCustomEvent("npc-drops:chance", addDropRate);
  api.onCustomEvent("ascendia:bonus", answerBonus);
  api.onCustomEvent("ascendia:bonus-temporary", answerTemporary);
  api.onCustomEvent("agent:advance-time", advanceTime);
  api.onCustomEvent("ascendia:info", reportInfo);
  api.onCustomEvent("ascendia:subcommands", listSubcommand);
  api.onCustomEvent("ascendia:command", runSubcommand);
}

module.exports = {
  register,
  getBonus,
  validateSources,
  loadLimits,
  rareNames,
  rareLimit: () => rareLimit,
  KINDS,
  TEMPORARY_ATTRIBUTE,
};
