/**
 * Ascendia's design data (plugins/ascendia/data/design): read and checked once at startup, then
 * kept for the other parts. Ids are unique, every reference resolves, every step type is known and
 * every name or step a player reads has its English text; a mistake stops the start
 * (Startup.Ascendia).
 *
 *   api.emitCustomEvent("ascendia:design", request)   -> request.design (frozen; null before load):
 *     { ascensions, unlocks, content, idBlocks, lexicon }, one property per design file
 *   "ascendia:info" { player, lines }                 -> adds the counts line
 */
const fs = require("fs");
const path = require("path");
const { stopStartup } = require("./Startup.Ascendia");

const DESIGN_DIR = path.join(__dirname, "..", "data", "design");
const FILES = {
  ascensions: "ascensions.json",
  unlocks: "unlocks.json",
  content: "content.json",
  idBlocks: "id-blokken.json",
  // Not checked here: scripts/ascendia/checks/check-lexicon.mjs checks the names. Loaded so the
  // other parts can read the names a player sees from it.
  lexicon: "lexicon.json",
};

let design = null;

/** Parses the design files in dir; a file that cannot be read throws an error naming it. */
function readDesign(dir = DESIGN_DIR) {
  const read = {};
  for (const [part, file] of Object.entries(FILES)) {
    try {
      read[part] = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    } catch (error) {
      throw new Error(`${file}: ${error.message}`);
    }
  }
  return read;
}

/** One message for every value that occurs more than once. */
function duplicates(values, describe) {
  const seen = new Set();
  const reported = new Set();
  const errors = [];
  for (const value of values) {
    if (seen.has(value) && !reported.has(value)) {
      errors.push(describe(value));
      reported.add(value);
    }
    seen.add(value);
  }
  return errors;
}

const keysOf = (list) => new Set((list ?? []).map((entry) => entry.key));

/** The content lists whose entries carry a `key`. */
const contentLists = (content) =>
  Object.entries(content).filter(([, value]) => Array.isArray(value) && value.some((entry) => entry && typeof entry === "object"));

/** The names a step field refers to: the `een_van` choice when there is one, else the field. */
function namesIn(step, field) {
  if (Array.isArray(step.een_van)) return step.een_van;
  return step[field] === undefined ? [] : [step[field]];
}

/** Checks one Climb step or small-lock requirement against what the design data defines. */
function checkStep(step, where, known, errors) {
  if (!known.stepTypes.has(step.type)) {
    errors.push(`${where} has unknown step type "${step.type}"`);
    return;
  }
  const refer = (field, names, what) => {
    const named = namesIn(step, field);
    if (!named.length) errors.push(`${where} names no ${what} (neither "${field}" nor "een_van")`);
    for (const name of named) {
      if (!names.has(name)) errors.push(`${where} names unknown ${what} "${name}"`);
    }
  };
  if (step.type === "boss_kill") refer("boss", known.bosses, "boss");
  if (step.type === "minigame_wave") refer("minigame", known.minigames, "minigame");
  if (step.type === "own_set") refer("set", known.sets, "gear set");
  if (step.type === "skill_level") refer("skill", known.skills, "skill");
  if (step.type === "raid_clear") {
    refer("raid", known.raids, "raid");
    for (const raid of namesIn(step, "raid")) {
      const modes = known.raids.get(raid);
      if (step.stand !== undefined && modes && !modes.has(step.stand)) {
        errors.push(`${where} names raid mode "${step.stand}", which raid "${raid}" does not have`);
      }
    }
  }
}

const isText = (value) => typeof value === "string" && value.trim().length > 0;

/**
 * The English a player reads (naam_en, tekst_en) that is missing: the lock message names every key
 * and small lock, a small lock's requirement and the steps of a Climb.
 */
function missingEnglish(unlocks, steps) {
  const errors = [];
  for (const key of unlocks.sleutels) {
    if (!isText(key.naam_en)) errors.push(`Key "${key.id}" has no English name (naam_en)`);
  }
  for (const lock of unlocks.kleine_sloten) {
    if (!isText(lock.naam_en)) errors.push(`Small lock "${lock.id}" has no English name (naam_en)`);
    if (!isText(lock.tekst_en)) errors.push(`Small lock "${lock.id}" has no English requirement (tekst_en)`);
  }
  for (const step of steps) {
    if (!isText(step.tekst_en)) errors.push(`Step "${step.id}" has no English text (tekst_en)`);
  }
  return errors;
}

/** Every mistake in the design data, as readable messages; empty when there is none. */
function validateDesign(read, skillNames) {
  const { ascensions: ascensionData, unlocks, content, idBlocks } = read;
  const ascensions = ascensionData.ascensions;
  const steps = ascensions.flatMap((ascension) => ascension.climb);
  const keys = new Set(unlocks.sleutels.map((key) => key.id));
  const locks = new Set(unlocks.kleine_sloten.map((lock) => lock.id));
  const numbers = new Set(ascensions.map((ascension) => ascension.nummer));
  const forbidden = new Set(ascensionData.verboden_op_climb ?? []);
  const known = {
    stepTypes: new Set(ascensionData.staptypes),
    bosses: new Set([...keysOf(content.bosses), ...keysOf(content.echo_lords)]),
    raids: new Map((content.raids ?? []).map((raid) => [raid.key, new Set(raid.standen ?? [])])),
    minigames: keysOf(content.minigames),
    sets: new Set([...keysOf(content.gear_ladder), ...keysOf(content.speciale_gear)]),
    skills: new Set(skillNames),
  };

  const errors = [
    ...duplicates(ascensions.map((ascension) => ascension.nummer), (number) => `Ascension ${number} is defined twice`),
    ...duplicates(steps.map((step) => step.id), (id) => `Step id "${id}" is used twice`),
    ...duplicates([...unlocks.sleutels, ...unlocks.kleine_sloten].map((entry) => entry.id), (id) => `Key or small lock id "${id}" is used twice`),
    ...duplicates(ascensions.flatMap((ascension) => ascension.opent), (key) => `Key "${key}" is opened twice`),
    ...duplicates(idBlocks.blokken.map((block) => block.taak), (task) => `id-blokken.json: task ${task} has two blocks`),
  ];
  for (const [list, entries] of contentLists(content)) {
    errors.push(...duplicates(entries.filter((entry) => entry.key !== undefined).map((entry) => entry.key), (key) => `content.${list}: key "${key}" is used twice`));
  }

  for (const ascension of ascensions) {
    for (const step of ascension.climb) {
      const where = `Step "${step.id}"`;
      checkStep(step, where, known, errors);
      if (forbidden.has(step.type)) errors.push(`${where} uses step type "${step.type}", which a Climb may not use`);
    }
    for (const key of ascension.opent) {
      if (!keys.has(key)) errors.push(`Ascension ${ascension.nummer} opens unknown key "${key}"`);
    }
  }
  // A key names its Ascension, and that Ascension lists the key under `opent`: the two must agree.
  const openedBy = new Map(ascensions.flatMap((ascension) => ascension.opent.map((key) => [key, ascension.nummer])));
  for (const key of unlocks.sleutels) {
    if (!numbers.has(key.ascension)) errors.push(`Key "${key.id}" belongs to unknown Ascension ${key.ascension}`);
    else if (!openedBy.has(key.id)) errors.push(`Key "${key.id}" belongs to Ascension ${key.ascension}, which does not open it`);
    else if (openedBy.get(key.id) !== key.ascension) {
      errors.push(`Key "${key.id}" belongs to Ascension ${key.ascension}, but Ascension ${openedBy.get(key.id)} opens it`);
    }
  }
  for (const lock of unlocks.kleine_sloten) {
    if (!keys.has(lock.ouder) && !locks.has(lock.ouder)) errors.push(`Small lock "${lock.id}" has unknown parent "${lock.ouder}"`);
    if (lock.vereist) checkStep(lock.vereist, `Small lock "${lock.id}"`, known, errors);
  }
  errors.push(...missingEnglish(unlocks, steps));
  for (const [list, entries] of contentLists(content)) {
    for (const entry of entries) {
      if (entry.sleutel !== undefined && !keys.has(entry.sleutel)) {
        errors.push(`content.${list} "${entry.key}" names unknown key "${entry.sleutel}"`);
      }
    }
  }
  for (const block of idBlocks.blokken) {
    const offset = block.van - idBlocks.start;
    if (offset < 0 || offset % idBlocks.grootte !== 0 || block.tot !== block.van + idBlocks.grootte - 1) {
      errors.push(`id-blokken.json: the block of ${block.taak} (${block.van}-${block.tot}) is not a block of ${idBlocks.grootte} from ${idBlocks.start}`);
    }
  }
  return errors;
}

/** How many keys, Ascensions and Climb steps the design data has. */
function countDesign(read) {
  const ascensions = read.ascensions.ascensions;
  return {
    keys: read.unlocks.sleutels.length,
    ascensions: ascensions.length,
    steps: ascensions.reduce((total, ascension) => total + ascension.climb.length, 0),
  };
}

function describeCounts(read) {
  const { keys, ascensions, steps } = countDesign(read);
  return `${keys} keys, ${ascensions} Ascensions, ${steps} steps`;
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Reads and checks the design data in dir and keeps it; any mistake stops the start. */
function loadDesign(dir, skillNames) {
  let read;
  try {
    read = readDesign(dir);
  } catch (error) {
    stopStartup("The design data could not be read", [error.message]);
    return null;
  }
  let errors;
  try {
    errors = validateDesign(read, skillNames);
  } catch (error) {
    errors = [`The design data does not have the expected shape: ${error.message}`];
  }
  if (errors.length) {
    stopStartup("The design data has mistakes", errors);
    return null;
  }
  design = deepFreeze(read);
  console.info(`[ascendia] Design data loaded: ${describeCounts(design)}.`);
  return design;
}

/** The checked design data, or null before it has loaded. */
function getDesign() {
  return design;
}

function answerDesign(request) {
  if (request && typeof request === "object") request.design = design;
}

function reportInfo(request) {
  if (design) request.lines.push(`Design data: ${describeCounts(design)}.`);
}

const skillNamesOf = (Skill) => Skill.values().map((skill) => skill.getName().toLowerCase());

function register(api) {
  loadDesign(DESIGN_DIR, skillNamesOf(api.core.Skill));
  api.onCustomEvent("ascendia:design", answerDesign);
  api.onCustomEvent("ascendia:info", reportInfo);
}

module.exports = { register, readDesign, validateDesign, countDesign, loadDesign, getDesign, namesIn };
