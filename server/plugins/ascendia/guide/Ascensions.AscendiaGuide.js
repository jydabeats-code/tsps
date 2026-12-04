/**
 * The ten Ascensions (design.md › De tien Ascensions), read from ascensions.json. When every step of
 * the next Climb is met, the Ascension is completed: the guide reports it to the register, which saves
 * it and opens its keys, and tells the player. It keeps no number of its own (notes/ascendia/
 * findings.md, R0-009): what the register says is completed, is completed, so a completed Ascension
 * is never taken back, not even when an update gives its Climb a step the account has not met
 * (design.md › De regels van vergrendelen, rule 11).
 *
 * The Ascensions go in order. The step engine keeps progress on every Climb, a later one too, but the
 * register takes only the next Ascension; once one completes, the guide looks at the one after it.
 *
 * It looks whenever a step of a Climb may have been met, after the step engine looked: a player logs
 * in, an ::asc command, a counter goes up, a stand is set, a flag is set, an NPC dies, the equipment
 * changes, experience is gained (only when the next Climb has a skill_level or path_complete step),
 * and when a part says its own stand rose (ascendia:progress). An item coming in is no moment: no Climb
 * may ask for an item (ascensions.json › verboden_op_climb).
 *
 * Which Ascension is next it asks the register one key at a time: an Ascension is completed exactly
 * when its keys are open, and asking for one key is far less work than for every open key, at every
 * kill and every experience drop.
 *
 * Other parts talk to it through custom events, all synchronous:
 *
 *   "ascendia:guide"    { player } -> ascensions: the ten Ascensions as the player sees them, frozen:
 *                                     { number, numeral, name, state, opens, steps }; state is
 *                                     "completed", "climbing" (the next one) or "locked"
 *   "ascendia:progress" { player } -> a part whose own stand rose: the guide looks at once
 */
const { askDesign, unlocksOf, stepStateOf, shownStep, refuseWithoutPlayer } = require("./Ask.AscendiaGuide");
const { wrap } = require("./Chat.AscendiaGuide");

const COMPLETED = "completed";
const CLIMBING = "climbing";
const LOCKED = "locked";
const NOW_OPEN = "Now open: ";

/** The Ascensions of the design data, by number. */
let ascensions = [];
/** The name a player sees of every key: naam_en in unlocks.json. */
let keyNames = new Map();
/** Players the guide is looking at now, so a look never starts inside another for the same player. */
const looking = new Set();
let api;

const who = (player) => player?.getUsername?.() ?? "nobody";
const titleOf = (ascension) => `Ascension ${ascension.romeins}: ${ascension.naam}`;

function load(design) {
  if (!design) return; // The step engine has stopped the start already.
  ascensions = [...design.ascensions.ascensions].sort((one, other) => one.nummer - other.nummer);
  keyNames = new Map(design.unlocks.sleutels.map((key) => [key.id, key.naam_en]));
  console.info(`[ascendia] Guide loaded: ${ascensions.length} Ascensions.`);
}

/** The key the guide asks the register about for each Ascension: the first it opens. */
const keyOf = (ascension) => ascension.opent[0];

/** Whether the register has the Ascension completed: its key is open. */
function isCompleted(player, ascension) {
  if (keyOf(ascension) === undefined) return ascension.nummer <= unlocksOf(api, player).ascension;
  const request = { player, key: keyOf(ascension) };
  api.emitCustomEvent("ascendia:has-unlock", request);
  return request.access === "open";
}

/** The first Ascension the register does not have completed, or null when every one is. */
function nextOf(player) {
  return ascensions.find((ascension) => !isCompleted(player, ascension)) ?? null;
}

/** Whether every step of the Ascension's Climb was ever met. */
function climbMet(player, ascension) {
  return ascension.climb.every((step) => stepStateOf(api, player, step).met === true);
}

function announce(player, ascension) {
  player.sendMessage(`${titleOf(ascension)} is completed.`);
  for (const line of wrap(NOW_OPEN, ascension.opent.map((key) => keyNames.get(key) ?? key), "; ")) player.sendMessage(line);
  console.info(`[ascendia] ${who(player)} completed ${titleOf(ascension)}.`);
}

/**
 * Completes the next Ascension while its Climb is met, one after the other. With `relevant`, it looks
 * only when the next Climb has a step that `relevant` picks: a moment that can meet no other step.
 */
function advance(player, relevant) {
  if (!player || !ascensions.length || looking.has(player)) return;
  looking.add(player);
  try {
    let next = nextOf(player);
    if (relevant && next && !next.climb.some(relevant)) return;
    while (next && climbMet(player, next)) {
      const report = { player, number: next.nummer };
      api.emitCustomEvent("ascendia:complete-ascension", report);
      if (report.completed !== true) {
        if (report.error) console.error(`[ascendia] The register did not take ${titleOf(next)} for ${who(player)}: ${report.error}`);
        return;
      }
      announce(player, next);
      next = nextOf(player);
    }
  } finally {
    looking.delete(player);
  }
}

/** Steps that experience can meet: a level, or a Trail that may hold one. */
const readsLevels = (step) => step.type === "skill_level" || step.type === "path_complete";

function stateOf(number, completed) {
  if (number <= completed) return COMPLETED;
  return number === completed + 1 ? CLIMBING : LOCKED;
}

function answerGuide(request) {
  if (!request || typeof request !== "object" || refuseWithoutPlayer(request)) return;
  const { player } = request;
  const completed = unlocksOf(api, player).ascension;
  request.ascensions = Object.freeze(
    ascensions.map((ascension) =>
      Object.freeze({
        number: ascension.nummer,
        numeral: ascension.romeins,
        name: ascension.naam,
        state: stateOf(ascension.nummer, completed),
        opens: Object.freeze([...ascension.opent]),
        steps: Object.freeze(ascension.climb.map((step) => shownStep(api, player, step))),
      }),
    ),
  );
}

const advanceFor = (request) => advance(request?.player);

/** Once every plugin has loaded, the register asks which keys the guide asks about. */
function nameKeys(request) {
  if (Array.isArray(request?.keys)) request.keys.push(...ascensions.map(keyOf).filter((key) => key !== undefined));
}

function register(pluginApi) {
  api = pluginApi;
  load(askDesign(api));
  api.onCustomEvent("ascendia:unlock-keys", nameKeys);
  api.onCustomEvent("ascendia:guide", answerGuide);
  // Registered after the step engine and the flags, so each of these runs after they looked.
  api.onPlayerLogin(advanceFor);
  api.onCustomEvent("ascendia:command", advanceFor);
  api.onCustomEvent("ascendia:count", (request) => request?.counted && advance(request.player));
  api.onCustomEvent("ascendia:stand", (request) => request?.set && advance(request.player));
  api.onCustomEvent("ascendia:flag", (request) => request?.set && advance(request.player));
  api.onNpcDeath(({ killer }) => advance(killer));
  api.onCustomEvent("equipment:changed", advanceFor);
  api.onExperienceGained(({ player }) => advance(player, readsLevels));
  api.onCustomEvent("ascendia:progress", advanceFor);
}

module.exports = { register };
