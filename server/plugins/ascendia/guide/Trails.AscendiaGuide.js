/**
 * Trails (design.md › The Ascent › De onderdelen): a series of steps around one system that a player
 * may follow or leave, under one Ascension. No Trail is ever needed for an Ascension. A part registers
 * its Trails with registerTrail, the custom event ascendia:register-trail, in its own register (with
 * dependsOn: ["AscendiaGuide"]): once every plugin has loaded, registering is closed.
 *
 * The steps of every Trail go to the step engine through ascendia:steps, so the engine checks them at
 * the start and remembers each one met under its id. A Trail is complete once every step was met; a
 * path_complete step that names it reads that. A Trail may build on another through a path_complete
 * step, but never reach itself.
 *
 * Other parts talk to it through custom events, all synchronous:
 *
 *   "ascendia:register-trail" { trail }                   -> registered = true, or error. A mistake
 *                                                            stops the start.
 *   "ascendia:guide"          { player }                  -> trails: every Trail as the player sees
 *                                                            it, frozen: { id, name, ascension,
 *                                                            complete, steps }
 *   "ascendia:step-current"   { player, step, current }   -> for a path_complete step that names a
 *                                                            registered Trail: 1 when it is complete
 */
const { askDesign, stepStateOf, shownStep, refuseWithoutPlayer } = require("./Ask.AscendiaGuide");
const { stopStartup } = require("./Startup.AscendiaGuide");

const TRAIL_FIELDS = new Set(["id", "name", "ascension", "steps"]);
/** An id: lowercase words of letters and digits joined by dots, hyphens or underscores. */
const ID = /^[a-z0-9]+([._-][a-z0-9]+)*$/;
const PATH_COMPLETE = "path_complete";

/** Every registered Trail by id, in the order parts registered them. */
let trails = new Map();
/** The numbers of the Ascensions, from the design data. */
let ascensionNumbers = new Set();
/** Every Climb step, to check the Trails a path_complete step names. */
let climbSteps = [];
/** Once every plugin has loaded, no Trail is taken any more. */
let closed = false;
/** Trails being measured now: a guard, though the start allows no Trail that reaches itself. */
const measuring = new Set();
let api;

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const show = (value) => (value === undefined ? "nothing" : JSON.stringify(value));
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function load(design) {
  if (!design) return; // The step engine has stopped the start already.
  ascensionNumbers = new Set(design.ascensions.ascensions.map((ascension) => ascension.nummer));
  climbSteps = design.ascensions.ascensions.flatMap((ascension) => ascension.climb);
}

function stepErrors(steps, where) {
  if (!Array.isArray(steps) || !steps.length) return [`${where} has no "steps": a Trail has one step or more`];
  const errors = [];
  const seen = new Set();
  steps.forEach((step, index) => {
    if (!isObject(step)) {
      errors.push(`${where}: step ${index + 1} is not a step: ${show(step)}`);
      return;
    }
    if (!isText(step.id)) {
      errors.push(`${where}: step ${index + 1} has no "id"; every step of a Trail needs one of its own`);
      return;
    }
    if (!isText(step.tekst_en)) errors.push(`${where}: step "${step.id}" has no "tekst_en", the text the player sees`);
    if (seen.has(step.id)) errors.push(`${where} has step "${step.id}" twice`);
    seen.add(step.id);
  });
  return errors;
}

/**
 * Every mistake in one Trail on its own, as readable messages; empty when none. The step engine checks
 * the steps' types and parameters, and ids other Trails or Climbs use, once every plugin has loaded.
 */
function trailErrors(trail, numbers = ascensionNumbers) {
  if (!isObject(trail)) return [`A Trail must be an object, not ${show(trail)}`];
  const where = isText(trail.id) ? `Trail "${trail.id}"` : "A Trail";
  const errors = [];
  if (!isText(trail.id)) errors.push(`${where} has no "id"`);
  else if (!ID.test(trail.id)) errors.push(`${where}: "id" must be lowercase words joined by dots, not ${show(trail.id)}`);
  for (const field of Object.keys(trail)) {
    if (!TRAIL_FIELDS.has(field)) errors.push(`${where} has field "${field}", which a Trail does not have`);
  }
  if (!isText(trail.name)) errors.push(`${where} has no "name", the name the player sees`);
  if (!numbers.has(trail.ascension)) {
    errors.push(`${where}: "ascension" must be the number of an Ascension it hangs under (${[...numbers].join(", ")}), not ${show(trail.ascension)}`);
  }
  errors.push(...stepErrors(trail.steps, where));
  return errors;
}

/** A deep copy that nothing can change. */
function frozenCopy(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(frozenCopy));
  if (isObject(value)) return Object.freeze(Object.fromEntries(Object.entries(value).map(([field, each]) => [field, frozenCopy(each)])));
  return value;
}

function answerRegister(request) {
  if (!request || typeof request !== "object") return;
  if (closed) {
    request.error = "a Trail is registered in the part's own register; this one came after every plugin had loaded";
    console.error(`[ascendia] Trail ${show(request.trail?.id)} not taken: ${request.error}.`);
    return;
  }
  const errors = trailErrors(request.trail);
  if (!errors.length && trails.has(request.trail.id)) errors.push(`Trail "${request.trail.id}" is registered twice: a Trail id is used once`);
  if (errors.length) {
    request.error = errors.join("; ");
    stopStartup("A part registers a Trail with mistakes", errors);
    return;
  }
  const trail = frozenCopy(request.trail);
  trails.set(trail.id, trail);
  request.registered = true;
}

/** The steps of every Trail, for the step engine. */
function nameSteps(request) {
  if (!Array.isArray(request?.steps)) return;
  for (const trail of trails.values()) request.steps.push(...trail.steps);
}

/** For every Trail, the Trails its path_complete steps name. */
function links() {
  return new Map(
    [...trails.values()].map((trail) => [trail.id, trail.steps.filter((step) => step.type === PATH_COMPLETE && trails.has(step.trail)).map((step) => step.trail)]),
  );
}

/** The Trails from `from` that lead back to `target`, or null when none does. */
function pathBack(from, target, edges, seen = new Set()) {
  for (const next of edges.get(from) ?? []) {
    if (next === target) return [next];
    if (seen.has(next)) continue;
    seen.add(next);
    const rest = pathBack(next, target, edges, seen);
    if (rest) return [next, ...rest];
  }
  return null;
}

/** Every mistake in how the Trails fit together, and with the Climbs. */
function linkErrors() {
  const errors = [];
  for (const trail of trails.values()) {
    for (const step of trail.steps) {
      if (step.type === PATH_COMPLETE && isText(step.trail) && !trails.has(step.trail)) {
        errors.push(`Step "${step.id}" of Trail "${trail.id}" names Trail "${step.trail}", which no part registered`);
      }
    }
  }
  for (const step of climbSteps) {
    if (step.type === PATH_COMPLETE && !trails.has(step.trail)) errors.push(`Climb step "${step.id}" names Trail "${step.trail}", which no part registered`);
  }
  const edges = links();
  for (const id of edges.keys()) {
    const back = pathBack(id, id, edges);
    if (back) errors.push(`Trail "${id}" reaches itself through path_complete steps: ${[id, ...back].join(" -> ")}`);
  }
  return errors;
}

/** Once every plugin has loaded: registering closes, and the Trails must fit together. */
function close() {
  closed = true;
  const errors = linkErrors();
  if (errors.length) {
    stopStartup("The Trails do not fit together", errors);
    return;
  }
  console.info(`[ascendia] Guide Trails: ${trails.size}.`);
}

/** Whether every step of the Trail was ever met. */
function isComplete(player, trail) {
  if (measuring.has(trail.id)) return false;
  measuring.add(trail.id);
  try {
    return trail.steps.every((step) => stepStateOf(api, player, step).met === true);
  } finally {
    measuring.delete(trail.id);
  }
}

function answerCurrent(request) {
  const step = request?.step;
  if (!request?.player || step?.type !== PATH_COMPLETE || !trails.has(step.trail)) return;
  request.current = isComplete(request.player, trails.get(step.trail)) ? 1 : 0;
}

function answerGuide(request) {
  if (!request || typeof request !== "object" || refuseWithoutPlayer(request)) return;
  request.trails = Object.freeze(
    [...trails.values()].map((trail) => {
      const steps = trail.steps.map((step) => shownStep(api, request.player, step));
      return Object.freeze({
        id: trail.id,
        name: trail.name,
        ascension: trail.ascension,
        complete: steps.every((step) => step.met),
        steps: Object.freeze(steps),
      });
    }),
  );
}

const hasTrail = (id) => trails.has(id);
const trailCount = () => trails.size;

function register(pluginApi) {
  api = pluginApi;
  load(askDesign(api));
  api.onCustomEvent("ascendia:register-trail", answerRegister);
  api.onCustomEvent("ascendia:steps", nameSteps);
  api.onCustomEvent("plugins:loaded", close);
  api.onCustomEvent("ascendia:step-current", answerCurrent);
  api.onCustomEvent("ascendia:guide", answerGuide);
}

module.exports = { register, trailErrors, hasTrail, trailCount };
