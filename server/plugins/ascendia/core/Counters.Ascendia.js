/**
 * Counters: one place that keeps what an account has done, under fixed names. The names are one list,
 * data/counters.json, with names made from the design data's content keys (boss.<key>,
 * raid.<key>.<stand>). A counter that a Climb step or small lock reads, or that a part says it
 * reports, and that is not on the list stops the start (Startup.Ascendia).
 *
 * A counter only goes up. A stand, such as the Slayer streak, can fall; it keeps the highest value it
 * ever reached. Only this part writes them, and it saves them with the player. Other parts report and
 * read through custom events, all synchronous:
 *
 *   "ascendia:count"    { player, counter, by }       -> adds by (a whole number above 0, default 1);
 *                                                        sets counted = true, or error
 *   "ascendia:stand"    { player, counter, value }    -> sets the stand (a whole number of 0 or more);
 *                                                        sets set = true, or error
 *   "ascendia:counters" { player, counters, highest } -> counters: every name, 0 when never counted;
 *                                                        highest: every stand's highest. Both frozen.
 *   "ascendia:counter-names" { names }                -> asked once every plugin has loaded: a part
 *                                                        pushes every counter name it reports
 *   "ascendia:info"     { player, lines }             -> adds the player's counters
 *   ::asc counter <name> <value>                      -> sets one to exactly that value, for tests
 *
 * kills.total counts itself: every NPC that dies, for the player TSPS names its killer (who gets the
 * drop).
 */
const LIST = require("./data/counters.json");
const DesignData = require("./DesignData.Ascendia");
const { stopStartup } = require("./Startup.Ascendia");

const COUNTERS_ATTRIBUTE = "ascendia-counters:values";
const HIGHEST_ATTRIBUTE = "ascendia-counters:highest";

const COUNTER = "counter";
const STAND = "stand";
const KILLS = "kills.total";
/** The stand a step type reads: "the highest Slayer streak you ever reached" (design.md, step types). */
const STAND_OF_STEP = { slayer_streak: "slayer.streak" };
const SUBCOMMAND = "counter";
const USAGE = `Usage: ::asc ${SUBCOMMAND} <name> <value>, with a whole number of 0 or more.`;
/** Lowercase words of letters, digits and _, joined by dots: kills.total, raid.skyhold.hard. */
const NAME = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;
const PLACEHOLDER = /<([^>]*)>/g;
const PLACEHOLDERS = new Set(["key", "stand"]);
/** The widest line the chatbox shows whole. */
const CHAT_WIDTH = 80;

/** Every name on the list, in list order: COUNTER or STAND. Empty until loadCounters. */
let kinds = new Map();
let api;

/** One message for every value that occurs more than once. */
function duplicates(values) {
  const seen = new Set();
  const twice = new Set();
  for (const value of values) {
    if (seen.has(value)) twice.add(value);
    seen.add(value);
  }
  return [...twice];
}

/** The names a content pattern makes: one per entry of each list it reads, and per raid mode for <stand>. */
function namesFromPattern(entry, content, errors) {
  const placeholders = [...entry.patroon.matchAll(PLACEHOLDER)].map((match) => match[1]);
  const unknown = placeholders.filter((name) => !PLACEHOLDERS.has(name));
  if (unknown.length) {
    errors.push(`counters.json: pattern "${entry.patroon}" has unknown placeholder ${unknown.map((name) => `<${name}>`).join(", ")}`);
    return [];
  }
  const names = [];
  for (const listName of entry.uit) {
    const items = content[listName];
    if (!Array.isArray(items)) {
      errors.push(`counters.json: pattern "${entry.patroon}" reads content list "${listName}", which content.json does not have`);
      continue;
    }
    for (const item of items) {
      const modes = placeholders.includes("stand") ? item.standen ?? [] : [null];
      for (const mode of modes) names.push(entry.patroon.replace("<key>", item.key).replace("<stand>", mode));
    }
  }
  return names;
}

/** The counters one step reads, with the kind each must be (null: either). */
function readBy(step, content) {
  if (step.type === "counter") return [{ name: step.teller, kind: null }];
  if (step.type === "boss_kill") return DesignData.namesIn(step, "boss").map((boss) => ({ name: `boss.${boss}`, kind: COUNTER }));
  if (step.type === "raid_clear") {
    return DesignData.namesIn(step, "raid").flatMap((raid) => {
      const modes = step.stand !== undefined ? [step.stand] : (content.raids ?? []).find((each) => each.key === raid)?.standen ?? [];
      return modes.map((mode) => ({ name: `raid.${raid}.${mode}`, kind: COUNTER }));
    });
  }
  if (Object.hasOwn(STAND_OF_STEP, step.type)) return [{ name: STAND_OF_STEP[step.type], kind: STAND }];
  return [];
}

/** Every counter the design data reads: Climb steps and small-lock requirements, with where. */
function readInDesign(design) {
  const steps = design.ascensions.ascensions.flatMap((ascension) => ascension.climb.map((step) => [`Step "${step.id}"`, step]));
  const locks = design.unlocks.kleine_sloten.filter((lock) => lock.vereist).map((lock) => [`Small lock "${lock.id}"`, lock.vereist]);
  return [...steps, ...locks].flatMap(([where, step]) => readBy(step, design.content).map((read) => ({ where, ...read })));
}

/** The counters and stands the list makes with this design data, and every mistake in them. */
function readNames(list, design) {
  const errors = [];
  const made = (list.per_content ?? []).flatMap((entry) => namesFromPattern(entry, design.content, errors));
  const counters = [...list.tellers, ...made];
  const stands = [...(list.standen ?? [])];
  const all = [...counters, ...stands];
  for (const name of duplicates(all)) errors.push(`Counter "${name}" is on the list twice`);
  for (const name of all) {
    if (typeof name !== "string" || !NAME.test(name)) errors.push(`Counter "${name}" is not lowercase words joined by dots`);
  }
  if (!counters.includes(KILLS)) errors.push(`Counter "${KILLS}" is not on the list, and every NPC killed counts for it`);
  const kindOf = new Map([...counters.map((name) => [name, COUNTER]), ...stands.map((name) => [name, STAND])]);
  for (const { where, name, kind } of readInDesign(design)) {
    if (!kindOf.has(name)) errors.push(`${where} reads counter "${name}", which is not on the list in core/data/counters.json`);
    else if (kind && kindOf.get(name) !== kind) errors.push(`${where} reads "${name}" as a ${kind}, but the list has it as a ${kindOf.get(name)}`);
  }
  return { counters, stands, errors };
}

/** Every mistake in the counter list against the design data, as readable messages; empty when none. */
function validateCounters(list, design) {
  return readNames(list, design).errors;
}

/** Reads and checks the counter names and keeps them; any mistake stops the start. */
function loadCounters(list, design) {
  if (!design) {
    stopStartup("The counter names could not be checked", ["the design data has not loaded"]);
    return;
  }
  let read;
  try {
    read = readNames(list, design);
  } catch (error) {
    read = { errors: [`counters.json does not have the expected shape: ${error.message}`] };
  }
  if (read.errors.length) {
    stopStartup("The counter names have mistakes", read.errors);
    return;
  }
  kinds = new Map([...read.counters.map((name) => [name, COUNTER]), ...read.stands.map((name) => [name, STAND])]);
  const plural = (amount, word) => `${amount} ${word}${amount === 1 ? "" : "s"}`;
  console.info(`[ascendia] Counters loaded: ${plural(read.counters.length, "counter")}, ${plural(read.stands.length, "stand")}.`);
}

/** Once every plugin has loaded: each part names the counters it reports; one not on the list stops the start. */
function checkReportedNames() {
  const request = { names: [] };
  api.emitCustomEvent("ascendia:counter-names", request);
  const unknown = [...new Set(request.names)].filter((name) => !kinds.has(name));
  if (unknown.length) {
    stopStartup(
      "A part reports counters that are not on the list in core/data/counters.json",
      unknown.map((name) => `Counter "${name}" is not on the list`),
    );
  }
}

const counterNames = () => [...kinds].filter(([, kind]) => kind === COUNTER).map(([name]) => name);
const standNames = () => [...kinds].filter(([, kind]) => kind === STAND).map(([name]) => name);

const isWhole = (value, least) => Number.isSafeInteger(value) && value >= least;
const saved = (player, attribute) => player.getAttribute(attribute) ?? {};

/** Writes one value; a value of 0 is left out, so an account that never counted saves nothing. */
function store(player, attribute, name, value) {
  const values = { ...saved(player, attribute) };
  if (value === 0) delete values[name];
  else values[name] = value;
  player.setAttribute(attribute, values);
}

/** Every name on the list with the player's value, 0 when never counted. */
function valuesOf(player) {
  const values = saved(player, COUNTERS_ATTRIBUTE);
  return Object.fromEntries([...kinds.keys()].map((name) => [name, values[name] ?? 0]));
}

/** Every stand with the highest value the player ever reached. */
function highestOf(player) {
  const highest = saved(player, HIGHEST_ATTRIBUTE);
  return Object.fromEntries(standNames().map((name) => [name, highest[name] ?? 0]));
}

function add(player, name, by) {
  store(player, COUNTERS_ATTRIBUTE, name, (valuesOf(player)[name] ?? 0) + by);
}

/** Sets a value as given; a stand's highest only goes up. */
function setValue(player, name, value) {
  store(player, COUNTERS_ATTRIBUTE, name, value);
  if (kinds.get(name) === STAND && value > highestOf(player)[name]) store(player, HIGHEST_ATTRIBUTE, name, value);
}

/** Why a report on this name cannot be taken, or null when it can. */
function refusal(player, name, kind) {
  if (!player) return "the report names no player";
  if (!kinds.has(name)) return `unknown counter "${name}"`;
  if (kinds.get(name) !== kind) {
    const event = kinds.get(name) === STAND ? "ascendia:stand" : "ascendia:count";
    return `"${name}" is a ${kinds.get(name)}, not a ${kind}; report it with ${event}`;
  }
  return null;
}

function refuse(request, error) {
  request.error = error;
  const who = request.player?.getUsername?.() ?? "nobody";
  console.error(`[ascendia] Counter not changed for ${who}: ${error}`);
}

function answerCount(request) {
  if (!request || typeof request !== "object") return;
  const by = request.by ?? 1;
  const error = refusal(request.player, request.counter, COUNTER) ?? (isWhole(by, 1) ? null : `"${request.counter}" cannot go up by ${String(by)}: only by a whole number above 0`);
  if (error) {
    refuse(request, error);
    return;
  }
  add(request.player, request.counter, by);
  request.counted = true;
}

function answerStand(request) {
  if (!request || typeof request !== "object") return;
  const { value } = request;
  const error = refusal(request.player, request.counter, STAND) ?? (isWhole(value, 0) ? null : `"${request.counter}" cannot be ${String(value)}: only a whole number of 0 or more`);
  if (error) {
    refuse(request, error);
    return;
  }
  setValue(request.player, request.counter, value);
  request.set = true;
}

function answerCounters(request) {
  if (!request?.player) return;
  request.counters = Object.freeze(valuesOf(request.player));
  request.highest = Object.freeze(highestOf(request.player));
}

function countKill({ killer }) {
  if (killer) add(killer, KILLS, 1);
}

/** Entries joined by ", " on lines of at most CHAT_WIDTH, each starting with prefix. */
function wrap(prefix, entries) {
  const lines = [];
  let line = "";
  for (const entry of entries) {
    if (line && prefix.length + line.length + 2 + entry.length > CHAT_WIDTH) {
      lines.push(prefix + line);
      line = "";
    }
    line = line ? `${line}, ${entry}` : entry;
  }
  if (line) lines.push(prefix + line);
  return lines;
}

function reportInfo(request) {
  if (!request?.player) return;
  const values = valuesOf(request.player);
  const highest = highestOf(request.player);
  const entries = [];
  for (const [name, kind] of kinds) {
    if (kind === STAND && (values[name] || highest[name])) entries.push(`${name} ${values[name]} (highest ${highest[name]})`);
    else if (values[name]) entries.push(`${name} ${values[name]}`);
  }
  if (!entries.length) request.lines.push("Counters: none yet.");
  else request.lines.push(...wrap("Counters: ", entries));
}

function listSubcommand(request) {
  request.names.push(SUBCOMMAND);
}

function runSubcommand(request) {
  if (request.sub !== SUBCOMMAND) return;
  request.handled = true;
  const { player } = request;
  const [written, amount] = request.args;
  const name = (written ?? "").toLowerCase();
  if (written !== undefined && !kinds.has(name)) {
    player.sendMessage(`Unknown counter "${written}". The names are in plugins/ascendia/core/data/counters.json.`);
    return;
  }
  const value = /^\d+$/.test(amount ?? "") ? Number(amount) : Number.NaN;
  if (!kinds.has(name) || !Number.isSafeInteger(value)) {
    player.sendMessage(USAGE);
    return;
  }
  setValue(player, name, value);
  player.sendMessage(`${name} is now ${value}.`);
}

function register(pluginApi) {
  api = pluginApi;
  loadCounters(LIST, DesignData.getDesign());
  api.onCustomEvent("plugins:loaded", checkReportedNames);
  api.persistAttribute(COUNTERS_ATTRIBUTE, {});
  api.persistAttribute(HIGHEST_ATTRIBUTE, {});
  api.onNpcDeath(countKill);
  api.onCustomEvent("ascendia:count", answerCount);
  api.onCustomEvent("ascendia:stand", answerStand);
  api.onCustomEvent("ascendia:counters", answerCounters);
  api.onCustomEvent("ascendia:info", reportInfo);
  api.onCustomEvent("ascendia:subcommands", listSubcommand);
  api.onCustomEvent("ascendia:command", runSubcommand);
}

module.exports = {
  register,
  validateCounters,
  loadCounters,
  counterNames,
  standNames,
  COUNTERS_ATTRIBUTE,
  HIGHEST_ATTRIBUTE,
};
