/**
 * A helper, not a part: the questions the guide's parts ask, each through its custom event. The
 * design data and the register are the core's (core/README.md › Events); the stand of a step is the
 * step engine's (README.md › Events). The guide loads no file of the core.
 */

/** The checked design data, or null before the core has loaded it. */
function askDesign(api) {
  const request = { design: null };
  api.emitCustomEvent("ascendia:design", request);
  return request.design;
}

/** What the register says: the highest completed Ascension (0 for none) and every open key. */
function unlocksOf(api, player) {
  const request = { player, ascension: null, keys: null };
  api.emitCustomEvent("ascendia:unlocks", request);
  return { ascension: request.ascension ?? 0, keys: new Set(request.keys ?? []) };
}

/** What the step engine says of one step: current, target, met, reported, or error. */
function stepStateOf(api, player, step) {
  const request = { player, step };
  api.emitCustomEvent("ascendia:step-state", request);
  return request;
}

/** One step as the guide shows it, frozen: { id, text, current, target, met, reported }. */
function shownStep(api, player, step) {
  const state = stepStateOf(api, player, step);
  return Object.freeze({
    id: step.id ?? null,
    text: step.tekst_en ?? null,
    current: state.current ?? 0,
    target: state.target ?? 0,
    met: state.met === true,
    reported: state.reported !== false,
  });
}

/** Refuses a question about the guide that names no player; true when it was refused. */
function refuseWithoutPlayer(request) {
  if (request.player) return false;
  request.error = "the question about the guide names no player";
  return true;
}

module.exports = { askDesign, unlocksOf, stepStateOf, shownStep, refuseWithoutPlayer };
