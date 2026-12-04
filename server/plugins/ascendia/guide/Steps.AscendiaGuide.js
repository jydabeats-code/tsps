/**
 * The step engine: for every step, how far an account is (`current`) and what the step asks
 * (`target`), derived from the account each time it is asked (design.md › Bijlage: staptypes; the
 * types are in StepTypes.AscendiaGuide). A step that was met stays met: only 'met' is saved, under the
 * step's id, so a stand that falls afterwards takes nothing back (design.md › De regels van
 * vergrendelen, rules 10 and 11). What an account did before a step existed counts at once, because
 * nothing but 'met' is saved.
 *
 * It knows three kinds of step, each with an id of its own: the Climb steps (ascensions.json), the
 * small locks' requirements (unlocks.json, under the small lock's id) and the steps parts name in
 * ascendia:steps (Trails, Annals). It checks them all at the start; a mistake stops it. Under an id it
 * measures only the step known under that id. It looks at the steps that are not met yet whenever a
 * stand may have reached them, so a stand that rises and falls before anyone asks still counts: every
 * step when a player logs in and at every ::asc command, the steps that read counters when a counter
 * goes up (ascendia:count) and when an NPC dies (kills.total), the set steps when the equipment
 * changes and the item steps when an item comes into the inventory. A stand needs no look: a step
 * reads its highest, which never falls. A part whose own stand rose (a wave, an attunement level) says
 * so with ascendia:progress, and the engine looks at every step at once.
 *
 * ::asc reset, the core's test tool, also clears the steps that were met and the flags, so a test can
 * start over (the owner's choice in R0-015). The counters stay, as the core leaves them.
 *
 * Other parts talk to it through custom events, all synchronous:
 *
 *   "ascendia:step-state"   { player, step }            -> current, target, met; reported = false when
 *                                                           no part answered for the step's type yet.
 *                                                           A step that is not valid, or not the step
 *                                                           known under its id, sets error.
 *   "ascendia:step-met"     { player, lock, step, met } -> met = true when the step was ever met. The
 *                                                           register asks it for a small lock's
 *                                                           requirement; the lock message with lock null
 *   "ascendia:step-current" { player, step, current }   -> asked by the engine: the part that keeps the
 *                                                           stand of a step (gear, Bastion Watch,
 *                                                           attunement, the collection logs, Trails) sets
 *                                                           current to a whole number of 0 or more
 *   "ascendia:steps"        { steps }                   -> asked once every plugin has loaded: a part
 *                                                           pushes every step it asks about
 *   "ascendia:counter-names" { names }                  -> answered: the counters the parts' steps read
 *   "ascendia:info"         { player, lines }           -> adds every step of the Climb the account is on
 *   "ascendia:progress"     { player }                  -> a part whose own stand rose: every step is
 *                                                           looked at
 */
const StepTypes = require("./StepTypes.AscendiaGuide");
const Flags = require("./Flags.AscendiaGuide");
const { stopStartup } = require("./Startup.AscendiaGuide");

const MET_ATTRIBUTE = "ascendia-steps:met";
/** The core's ::asc subcommand that completes no Ascension; the engine then forgets too. */
const RESET = "reset";

/** The checked design data; null before it has loaded. */
let design = null;
/** The names the design data defines, for checking a step: { bosses, raids, minigames, sets, skills }. */
let known = null;
/** Every step the engine remembers, by the id it is remembered under. */
let remembered = new Map();
/** Step objects already found valid, so a question checks each one once. */
let valid = new WeakSet();
/** Ids already warned about, so a log names each once. */
const warned = new Set();
let api;

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const plural = (amount, word) => `${amount} ${word}${amount === 1 ? "" : "s"}`;
const who = (player) => player?.getUsername?.() ?? "nobody";
const metOf = (player) => player.getAttribute(MET_ATTRIBUTE) ?? [];
const skillNamesOf = (Skill) => Skill.values().map((skill) => skill.getName().toLowerCase());

/** The names the design data defines that a step may name. */
function knownNames(read, skillNames) {
  const keys = (list) => new Set((list ?? []).map((entry) => entry.key));
  const { content } = read;
  return {
    bosses: new Set([...keys(content.bosses), ...keys(content.echo_lords)]),
    raids: new Map((content.raids ?? []).map((raid) => [raid.key, new Set(raid.standen ?? [])])),
    minigames: keys(content.minigames),
    sets: new Set([...keys(content.gear_ladder), ...keys(content.speciale_gear)]),
    skills: new Set(skillNames),
  };
}

/** The Climb steps and the small locks' requirements: { id, where, step }. */
function designSteps(read) {
  const climb = read.ascensions.ascensions.flatMap((ascension) => ascension.climb.map((step) => ({ id: step.id, where: `Step "${step.id}"`, step })));
  const locks = read.unlocks.kleine_sloten.map((lock) => ({ id: lock.id, where: `Small lock "${lock.id}"`, step: lock.vereist }));
  return [...climb, ...locks];
}

/** The steps parts name: { id, where, step, named }. */
function partEntries(steps) {
  return steps.map((step, index) => {
    const id = step && typeof step === "object" ? step.id : undefined;
    const where = isText(id) ? `Step "${id}"` : `Step ${index + 1} a part names in ascendia:steps`;
    return { id, where, step, named: true };
  });
}

/** One message for every id that occurs more than once. */
function duplicates(ids) {
  const seen = new Set();
  const twice = new Set();
  for (const id of ids) {
    if (seen.has(id)) twice.add(id);
    seen.add(id);
  }
  return [...twice].map((id) => `Step or small lock id "${id}" is used twice: the engine remembers a step under its id`);
}

/**
 * Every mistake in the steps, as readable messages; empty when none. It checks the design data's Climb
 * steps and small-lock requirements, and `named`: the steps parts name, each with an id of its own.
 */
function validateSteps(read, skillNames, named = []) {
  const names = knownNames(read, skillNames);
  const entries = [...designSteps(read), ...partEntries(named)];
  const errors = [];
  for (const entry of entries) {
    const isObject = entry.step && typeof entry.step === "object" && !Array.isArray(entry.step);
    if (entry.named && isObject && !isText(entry.step.id)) errors.push(`${entry.where} has no id: every step a part names needs one of its own`);
    errors.push(...StepTypes.stepErrors(entry.step, entry.where, names));
  }
  errors.push(...duplicates(entries.map((entry) => entry.id).filter(isText)));
  return errors;
}

/** Keeps the steps the engine remembers, and tells the flags which ones the steps read. */
function keep(entries) {
  remembered = new Map(entries.map((entry) => [entry.id, entry.step]));
  valid = new WeakSet();
  Flags.knowStepFlags([...remembered.values()].filter((step) => step.type === "flag").map((step) => step.vlag));
}

/** Reads and checks the steps of the design data and keeps them; any mistake stops the start. */
function loadSteps(read, skillNames) {
  if (!read) {
    stopStartup("The step engine could not load", ["the design data has not loaded"]);
    return;
  }
  let errors;
  try {
    errors = validateSteps(read, skillNames);
  } catch (error) {
    errors = [`ascensions.json or unlocks.json does not have the expected shape: ${error.message}`];
  }
  if (errors.length) {
    stopStartup("The steps in the design data have mistakes", errors);
    return;
  }
  design = read;
  known = knownNames(read, skillNames);
  keep(designSteps(read));
  console.info(`[ascendia] Step engine loaded: ${plural(remembered.size, "step")} (Climb steps and small locks).`);
}

/** The steps parts name in ascendia:steps. */
function namedByParts() {
  const request = { steps: [] };
  api.emitCustomEvent("ascendia:steps", request);
  return request.steps;
}

/** Once every plugin has loaded: each part names its steps; a mistake in one stops the start. */
function loadPartSteps() {
  if (!design) return;
  const named = namedByParts();
  let errors;
  try {
    errors = validateSteps(design, skillNamesOf(api.core.Skill), named);
  } catch (error) {
    errors = [`a step in ascendia:steps does not have the expected shape: ${error.message}`];
  }
  if (errors.length) {
    stopStartup("A part names steps with mistakes", errors);
    return;
  }
  keep([...designSteps(design), ...partEntries(named)]);
}

/** Once every plugin has loaded, the counters ask which names are read: the parts' valid steps say. */
function nameCounters(request) {
  if (!design || !Array.isArray(request?.names)) return;
  for (const step of namedByParts()) {
    if (StepTypes.stepErrors(step, "", known).length) continue;
    request.names.push(...StepTypes.countersRead(step, design.content));
  }
}

/** What is wrong with a step that is asked about, or null when it is a valid step. */
function stepProblem(step) {
  if (step && typeof step === "object" && valid.has(step)) return null;
  if (!known) return "the step engine has not loaded";
  const errors = StepTypes.stepErrors(step, `Step ${isText(step?.id) ? `"${step.id}"` : "asked about"}`, known);
  if (errors.length) return errors.join("; ");
  valid.add(step);
  return null;
}

function warnOnce(id, message) {
  if (warned.has(id)) return;
  warned.add(id);
  console.error(`[ascendia] ${message}`);
}

/** Whether two steps are the same: the same fields with the same values, lists in the same order. */
function sameStep(one, other) {
  if (one === other) return true;
  if (Array.isArray(one) || Array.isArray(other)) {
    return Array.isArray(one) && Array.isArray(other) && one.length === other.length && one.every((value, index) => sameStep(value, other[index]));
  }
  if (!one || !other || typeof one !== "object" || typeof other !== "object") return false;
  const fields = Object.keys(one);
  return fields.length === Object.keys(other).length && fields.every((field) => Object.hasOwn(other, field) && sameStep(one[field], other[field]));
}

/**
 * Why a step may not be asked about under `id`, or null: only the step known under an id is measured
 * under it, so a part that asks with another step under that id cannot get it saved as met.
 */
function otherStep(id, step) {
  if (id === undefined || sameStep(remembered.get(id), step)) return null;
  return `the step asked about under "${id}" is not the step known under that id`;
}

/** The id a step is remembered under, or undefined: a step no part named is measured, not remembered. */
function idOf(step) {
  if (!isText(step.id)) return undefined;
  if (remembered.has(step.id)) return step.id;
  warnOnce(step.id, `Step "${step.id}" is asked about, but no part named it in ascendia:steps: it is measured and not remembered.`);
  return undefined;
}

const skillNamed = (name) => api.core.Skill.values().find((skill) => skill.getName().toLowerCase() === name);

/** The level the experience in a skill reaches; past 99 a virtual level (assumption A4). */
function levelOf(player, name) {
  const skill = skillNamed(name);
  return skill ? StepTypes.levelForExperience(player.getSkillManager().getExperience(skill)) : 0;
}

/** How many of an item, by its name, the player carries, wears and banks (not the bank's search tab). */
function ownedOf(player, item) {
  const wanted = item.toLowerCase();
  const { Bank } = api.core;
  const banks = player.getBanks().filter((bank, tab) => bank && tab !== Bank.BANK_SEARCH_TAB_INDEX);
  let amount = 0;
  for (const container of [player.getInventory(), player.getEquipment(), ...banks]) {
    for (const held of container.getValidItems()) {
      if (String(held.getDefinition()?.getName?.() ?? "").toLowerCase() === wanted) amount += held.getAmount();
    }
  }
  return amount;
}

/** The stand the part that keeps it gives, or null when no part answers. */
function askPart(player, step) {
  const request = { player, step, current: null };
  api.emitCustomEvent("ascendia:step-current", request);
  const { current } = request;
  if (current === null || current === undefined) return null;
  if (Number.isSafeInteger(current) && current >= 0) return current;
  console.error(`[ascendia] A part answered ascendia:step-current for a ${step.type} step with ${JSON.stringify(current)} (for ${who(player)}); only a whole number of 0 or more counts, so it counts as 0.`);
  return 0;
}

/** The account as the step types read it; the counters are asked once per reader. */
function readerOf(player) {
  let read = null;
  const counters = () => {
    if (!read) {
      read = { player, counters: null, highest: null };
      api.emitCustomEvent("ascendia:counters", read);
    }
    return read;
  };
  return {
    counter(name) {
      const { counters: values, highest } = counters();
      if (highest && Object.hasOwn(highest, name)) return highest[name];
      return values?.[name] ?? 0;
    },
    raidModes: (raid) => (design.content.raids ?? []).find((each) => each.key === raid)?.standen ?? [],
    level: (name) => levelOf(player, name),
    owned: (item) => ownedOf(player, item),
    flag: (name) => Flags.hasFlag(player, name),
    fromPart: (step) => askPart(player, step),
  };
}

/** How far the player is on a valid step, and whether it is met; a step newly met under an id is saved. */
function stateOf(player, step, id, read) {
  const measured = StepTypes.TYPES[step.type].measure(read, step);
  const metBefore = id !== undefined && metOf(player).includes(id);
  const met = metBefore || measured.current >= measured.target;
  if (met && id !== undefined && !metBefore) player.setAttribute(MET_ATTRIBUTE, [...metOf(player), id]);
  return { current: measured.current, target: measured.target, met, reported: measured.reported !== false };
}

/** Looks at every remembered step `wanted` picks that is not met yet, so one met now is saved. */
function lookAt(player, wanted) {
  if (!player) return;
  const read = readerOf(player);
  const met = metOf(player);
  for (const [id, step] of remembered) {
    if (!met.includes(id) && wanted(step)) stateOf(player, step, id, read);
  }
}

function lookAtAll(request) {
  lookAt(request?.player, () => true);
}

/** A set worn once counts, also when it is off by the time anyone asks. */
function lookAtSets({ player }) {
  lookAt(player, (step) => step.type === "own_set");
}

/** An item held once counts, also when it is gone by the time anyone asks. */
function lookAtItems({ player }) {
  lookAt(player, (step) => step.type === "own_item");
}

const readsCounters = (step) => Boolean(StepTypes.TYPES[step.type].counters);

/**
 * After a counter went up (its listener in the core ran first): the steps that read counters. A stand
 * needs no look: a step reads its highest, which never falls.
 */
function lookAtCounters(request) {
  if (request?.counted) lookAt(request.player, readsCounters);
}

/** After an NPC's death, which the core counts in kills.total without ascendia:count. */
function lookAtKills({ killer }) {
  lookAt(killer, readsCounters);
}

/**
 * At every ::asc command, the test tools: every step. The core's subcommands (counter, set, reset) have
 * run by then; a later part's subcommand runs after this, and what it set is seen at the next command,
 * the next login, or when anyone asks. So a test that sets a stand and sets it back still counts.
 * After the core's ::asc reset it first forgets the met steps and the flags.
 */
function lookAtCommand(request) {
  if (request?.player && request.sub === RESET && request.handled) forget(request.player);
  lookAt(request?.player, () => true);
}

/** ::asc reset: no step met and no flag set, so the Climbs can be tested again. */
function forget(player) {
  player.setAttribute(MET_ATTRIBUTE, []);
  Flags.clearFlags(player);
  player.sendMessage("The guide's met steps and flags are cleared too.");
}

function refuse(request, error) {
  request.error = error;
  console.error(`[ascendia] Step engine: ${error} (for ${who(request.player)})`);
}

function answerStepState(request) {
  if (!request || typeof request !== "object") return;
  const problem = request.player ? stepProblem(request.step) : "the question names no player";
  const id = problem ? undefined : idOf(request.step);
  const refusal = problem ?? otherStep(id, request.step);
  if (refusal) {
    request.met = false;
    refuse(request, refusal);
    return;
  }
  Object.assign(request, stateOf(request.player, request.step, id, readerOf(request.player)));
}

function answerStepMet(request) {
  if (!request || typeof request !== "object") return;
  const problem = request.player ? stepProblem(request.step) : "the question names no player";
  if (problem) {
    refuse(request, problem);
    return;
  }
  const id = request.lock ? (remembered.has(request.lock) ? request.lock : undefined) : idOf(request.step);
  const refusal = otherStep(id, request.step);
  if (refusal) {
    refuse(request, refusal);
    return;
  }
  request.met = stateOf(request.player, request.step, id, readerOf(request.player)).met;
}

function stepLine(step, state) {
  const note = state.met ? ", met" : state.reported ? "" : ` (no part reports ${step.type} yet)`;
  return `${step.id}: ${state.current}/${state.target}${note}`;
}

/** ::asc info: every step of the Climb after the last completed Ascension, with its stand and target. */
function reportInfo(request) {
  if (!request?.player || !design) return;
  const unlocks = { player: request.player, ascension: null, keys: null };
  api.emitCustomEvent("ascendia:unlocks", unlocks);
  const next = (unlocks.ascension ?? 0) + 1;
  const ascension = design.ascensions.ascensions.find((each) => each.nummer === next);
  if (!ascension) {
    request.lines.push("Every Climb is completed.");
    return;
  }
  request.lines.push(`Climb of Ascension ${ascension.romeins}: ${ascension.naam}`);
  const read = readerOf(request.player);
  for (const step of ascension.climb) request.lines.push(stepLine(step, stateOf(request.player, step, step.id, read)));
}

function askDesign(pluginApi) {
  const request = { design: null };
  pluginApi.emitCustomEvent("ascendia:design", request);
  return request.design;
}

function register(pluginApi) {
  api = pluginApi;
  loadSteps(askDesign(api), skillNamesOf(api.core.Skill));
  api.persistAttribute(MET_ATTRIBUTE, []);
  api.onCustomEvent("plugins:loaded", loadPartSteps);
  api.onCustomEvent("ascendia:counter-names", nameCounters);
  api.onPlayerLogin(lookAtAll);
  api.onCustomEvent("equipment:changed", lookAtSets);
  api.onCustomEvent("inventory:acquired", lookAtItems);
  api.onCustomEvent("ascendia:count", lookAtCounters);
  api.onNpcDeath(lookAtKills);
  api.onCustomEvent("ascendia:command", lookAtCommand);
  api.onCustomEvent("ascendia:progress", lookAtAll);
  api.onCustomEvent("ascendia:step-state", answerStepState);
  api.onCustomEvent("ascendia:step-met", answerStepMet);
  api.onCustomEvent("ascendia:info", reportInfo);
}

module.exports = { register, validateSteps, loadSteps, MET_ATTRIBUTE };
