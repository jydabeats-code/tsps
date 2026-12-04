/**
 * The thirteen step types (design.md › Bijlage: staptypes). For each type: the parameters a step must
 * have, and `measure(read, step)`, which derives from the account how far it is (`current`) and what
 * the step asks (`target`). A step is met when current reaches target. A helper of the step engine
 * (Steps.AscendiaGuide), not a part: it has no register of its own.
 *
 * `read` is the account as the engine reads it:
 *   read.counter(name)    a counter's value, or for a stand the highest it ever reached
 *   read.raidModes(raid)  the modes a raid has in content.json
 *   read.level(skill)     the level the experience in a skill reaches, past 99 too (assumption A4)
 *   read.owned(item)      how many of an item, by name, the player carries, wears and banks
 *   read.flag(name)       whether a flag is set
 *   read.fromPart(step)   the stand another part keeps for the step (gear, Bastion Watch, attunement,
 *                         the collection logs, Trails), or null while no part answers
 */

/** Fields every step may have that only describe it. */
const DESCRIBING = new Set(["id", "type", "tekst", "tekst_en"]);
/** The field that offers a choice of names instead of one. */
const CHOICE = "een_van";
const STREAK = "slayer.streak";
/** A flag name: lowercase words of letters and digits joined by hyphens (mode-chosen). */
const FLAG_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Far past the 200 million experience a skill holds now; a guard for the loop, not a cap. */
const HIGHEST_LEVEL = 200;
/** The names a known list holds, as a message names them. */
const LIST_WORDS = { bosses: "boss", raids: "raid", minigames: "minigame", sets: "gear set", skills: "skill" };

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const show = (value) => (value === undefined ? "nothing" : JSON.stringify(value));

/** The names a step field refers to: the `een_van` choice when there is one, else the field. */
function namesIn(step, field) {
  if (Array.isArray(step[CHOICE])) return step[CHOICE];
  return step[field] === undefined ? [] : [step[field]];
}

/** The highest of some whole numbers, 0 for none. */
const most = (values) => values.reduce((highest, value) => (value > highest ? value : highest), 0);

/** A name, or a choice of names in een_van; `list` names the known list the names must be in. */
const named = (field, list) => ({ field, rule: "named", list });
/** One name; `list` names the known list it must be in, `pattern` the form it must have. */
const text = (field, list, pattern) => ({ field, rule: "text", list, pattern });
const optionalText = (field) => ({ field, rule: "text", optional: true });
/** A whole number above 0. */
const whole = (field) => ({ field, rule: "whole" });

/** The stand another part keeps; 0 and not reported while no part answers. */
function fromPart(read, step, target) {
  const current = read.fromPart(step);
  return { current: current ?? 0, target, reported: current !== null };
}

/** Clears of one raid: on the step's mode, or on every mode the raid has added up. */
function raidClears(read, step, raid) {
  const modes = step.stand !== undefined ? [step.stand] : read.raidModes(raid);
  return modes.reduce((total, mode) => total + read.counter(`raid.${raid}.${mode}`), 0);
}

function raidCounters(step, content) {
  return namesIn(step, "raid").flatMap((raid) => {
    const modes = step.stand !== undefined ? [step.stand] : (content.raids ?? []).find((each) => each.key === raid)?.standen ?? [];
    return modes.map((mode) => `raid.${raid}.${mode}`);
  });
}

/**
 * Per type: `parameters`, `measure(read, step)` -> { current, target, reported? }, and for a type that
 * reads counters, `counters(step, content)`: the counter names it reads.
 */
const TYPES = {
  boss_kill: {
    parameters: [named("boss", "bosses"), whole("aantal")],
    measure: (read, step) => ({ current: most(namesIn(step, "boss").map((boss) => read.counter(`boss.${boss}`))), target: step.aantal }),
    counters: (step) => namesIn(step, "boss").map((boss) => `boss.${boss}`),
  },
  npc_kill: {
    parameters: [named("npc"), whole("aantal")],
    measure: (read, step) => fromPart(read, step, step.aantal),
  },
  skill_level: {
    parameters: [named("skill", "skills"), whole("level")],
    measure: (read, step) => ({ current: most(namesIn(step, "skill").map((skill) => read.level(skill))), target: step.level }),
  },
  own_item: {
    parameters: [text("item"), whole("aantal")],
    measure: (read, step) => ({ current: read.owned(step.item), target: step.aantal }),
  },
  own_set: {
    parameters: [named("set", "sets")],
    measure: (read, step) => fromPart(read, step, 1),
  },
  log_complete: {
    parameters: [text("log")],
    measure: (read, step) => fromPart(read, step, 1),
  },
  raid_clear: {
    parameters: [named("raid", "raids"), optionalText("stand"), whole("aantal")],
    measure: (read, step) => ({ current: most(namesIn(step, "raid").map((raid) => raidClears(read, step, raid))), target: step.aantal }),
    counters: raidCounters,
  },
  minigame_wave: {
    parameters: [text("minigame", "minigames"), whole("golf")],
    measure: (read, step) => fromPart(read, step, step.golf),
  },
  mastery_level: {
    parameters: [whole("level")],
    measure: (read, step) => fromPart(read, step, step.level),
  },
  slayer_streak: {
    parameters: [whole("aantal")],
    measure: (read, step) => ({ current: read.counter(STREAK), target: step.aantal }),
    counters: () => [STREAK],
  },
  counter: {
    parameters: [text("teller"), whole("aantal")],
    measure: (read, step) => ({ current: read.counter(step.teller), target: step.aantal }),
    counters: (step) => [step.teller],
  },
  path_complete: {
    parameters: [text("trail")],
    measure: (read, step) => fromPart(read, step, 1),
  },
  flag: {
    parameters: [text("vlag", null, FLAG_NAME)],
    measure: (read, step) => ({ current: read.flag(step.vlag) ? 1 : 0, target: 1 }),
  },
};

/** Names that a known list lacks, as messages. */
function unknownNames(names, parameter, where, known) {
  const list = parameter.list && known?.[parameter.list];
  if (!list) return [];
  return names.filter((name) => isText(name) && !list.has(name)).map((name) => `${where} names unknown ${LIST_WORDS[parameter.list]} "${name}"`);
}

const RULES = {
  named(step, parameter, where, known) {
    const { field } = parameter;
    const one = step[field] !== undefined;
    const choice = step[CHOICE] !== undefined;
    if (one && choice) return [`${where} names both "${field}" and "${CHOICE}"; a step uses one of them`];
    if (!one && !choice) return [`${where} has no "${field}" or "${CHOICE}"`];
    if (one && !isText(step[field])) return [`${where}: "${field}" must be text, not ${show(step[field])}`];
    if (choice && (!Array.isArray(step[CHOICE]) || !step[CHOICE].length || !step[CHOICE].every(isText))) {
      return [`${where}: "${CHOICE}" must be a list of one or more names, not ${show(step[CHOICE])}`];
    }
    return unknownNames(namesIn(step, field), parameter, where, known);
  },
  text(step, parameter, where, known) {
    const value = step[parameter.field];
    if (value === undefined) return parameter.optional ? [] : [`${where} has no "${parameter.field}"`];
    if (!isText(value)) return [`${where}: "${parameter.field}" must be text, not ${show(value)}`];
    if (parameter.pattern && !parameter.pattern.test(value)) {
      return [`${where}: "${parameter.field}" must be lowercase words joined by hyphens, not ${show(value)}`];
    }
    return unknownNames([value], parameter, where, known);
  },
  whole(step, parameter, where) {
    const value = step[parameter.field];
    if (value === undefined) return [`${where} has no "${parameter.field}"`];
    if (!Number.isSafeInteger(value) || value < 1) return [`${where}: "${parameter.field}" must be a whole number above 0, not ${show(value)}`];
    return [];
  },
};

/**
 * Every mistake in one step, as readable messages naming `where`: not a step, an unknown type, a
 * missing or wrong parameter, one its type does not have, or a name `known` lacks. `known` holds the
 * lists: { bosses, raids (a Map of raid to its modes), minigames, sets, skills }; without it, names
 * are not checked.
 */
function stepErrors(step, where, known) {
  if (!step || typeof step !== "object" || Array.isArray(step)) return [`${where} is not a step: ${show(step)}`];
  if (!Object.hasOwn(TYPES, step.type)) return [`${where} has unknown step type ${show(step.type)}`];
  const errors = [];
  const allowed = new Set(DESCRIBING);
  for (const parameter of TYPES[step.type].parameters) {
    allowed.add(parameter.field);
    if (parameter.rule === "named") allowed.add(CHOICE);
    errors.push(...RULES[parameter.rule](step, parameter, where, known));
  }
  for (const field of Object.keys(step)) {
    if (!allowed.has(field)) errors.push(`${where} has parameter "${field}", which a ${step.type} step does not have`);
  }
  if (step.type === "raid_clear" && isText(step.stand) && known?.raids) {
    for (const raid of namesIn(step, "raid")) {
      const modes = known.raids.get(raid);
      if (modes && !modes.has(step.stand)) errors.push(`${where} names raid mode "${step.stand}", which raid "${raid}" does not have`);
    }
  }
  return errors;
}

/** The counter names a valid step reads; none for a type that reads no counter. */
function countersRead(step, content) {
  return TYPES[step.type].counters?.(step, content) ?? [];
}

/** The level an amount of experience reaches on the OSRS curve, past 99 too (assumption A4). */
function levelForExperience(experience) {
  if (!Number.isFinite(experience) || experience < 0) return 1;
  let level = 1;
  let points = 0;
  while (level < HIGHEST_LEVEL) {
    points += Math.floor(level + 300 * 2 ** (level / 7));
    if (experience < Math.floor(points / 4)) break;
    level += 1;
  }
  return level;
}

module.exports = { TYPES, stepErrors, countersRead, levelForExperience, namesIn };
