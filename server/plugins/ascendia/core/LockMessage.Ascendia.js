/**
 * The lock message (design.md › Client en gemak › The Ascent op het scherm): what a player who tries
 * something sealed is told. It names the part, the Ascension that opens it and the first step still
 * missing, in the English of the design data (naam_en, tekst_en), and offers to open the guide on the
 * key's tile. A helper of the guards, not a part: it has no register of its own.
 *
 * The first missing step is on the Climb the player is on: the one after the last completed Ascension.
 * For a small lock whose key is open, it is the requirement of the first small lock still closed.
 *
 *   "ascendia:step-met" { player, lock: null, step, met } -> asked for each step of that Climb, in
 *                                                           order, until one is not met. `step` is the
 *                                                           Climb step from ascensions.json. Until a
 *                                                           step engine answers, the first step is next.
 *   "ascendia:open-guide" { player, key, opened }         -> sent when the player picks 'Open The
 *                                                           Ascent': the guide opens the key's tile and
 *                                                           sets opened = true
 */
const DesignData = require("./DesignData.Ascendia");

const OPEN = "open";
const OPEN_GUIDE = "Open The Ascent";
const NOT_NOW = "Not now";
const NO_GUIDE = "The Ascent is not available yet.";

const label = (ascension) => `Ascension ${ascension.romeins}: ${ascension.naam}`;
const sentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);
const sealed = (part) => `${part.naam_en} is sealed.`;

/** The key or small lock key names in the design data, or undefined. */
function partOf(design, key) {
  return design.unlocks.sleutels.find((each) => each.id === key) ?? design.unlocks.kleine_sloten.find((each) => each.id === key);
}

/**
 * The lock message's first line alone, for where only one line fits (TSPS says it when it refuses an
 * attack); null for a key the design data does not have.
 */
function sealedLine(key) {
  const design = DesignData.getDesign();
  const part = design && partOf(design, key);
  return part ? sealed(part) : null;
}

function isOpen(api, player, key) {
  const request = { player, key, access: null, uniqueDrops: null, error: null };
  api.emitCustomEvent("ascendia:has-unlock", request);
  return request.access === OPEN;
}

function completedOf(api, player) {
  const request = { player, ascension: 0, keys: [] };
  api.emitCustomEvent("ascendia:unlocks", request);
  return request.ascension ?? 0;
}

/** The first step not yet met on the Climb after the last completed Ascension, or null. */
function nextClimbStep(api, player, ascensions) {
  const completed = completedOf(api, player);
  const ascension = ascensions.find((each) => each.nummer === completed + 1);
  if (!ascension) return null;
  for (const step of ascension.climb) {
    const request = { player, lock: null, step, met: false };
    api.emitCustomEvent("ascendia:step-met", request);
    if (request.met !== true) return { ascension, step };
  }
  return null;
}

/** The small locks from key up to (not including) its key, and that key: [locks, root]. */
function chainOf(key, keys, locks) {
  const chain = [];
  const seen = new Set();
  let id = key;
  while (locks.has(id) && !seen.has(id)) {
    seen.add(id);
    chain.push(locks.get(id));
    id = locks.get(id).ouder;
  }
  return [chain, keys.get(id)];
}

/** The lines of the lock message for key, or null for a key the design data does not have. */
function linesFor(api, player, key) {
  const design = DesignData.getDesign();
  if (!design) return null;
  const keys = new Map(design.unlocks.sleutels.map((each) => [each.id, each]));
  const locks = new Map(design.unlocks.kleine_sloten.map((each) => [each.id, each]));
  const part = partOf(design, key);
  if (!part) return null;
  const ascensions = design.ascensions.ascensions;
  const [chain, root] = chainOf(key, keys, locks);
  const lines = [sealed(part)];
  if (root && !isOpen(api, player, root.id)) {
    lines.push(`It opens with ${label(ascensions.find((each) => each.nummer === root.ascension))}.`);
    const next = nextClimbStep(api, player, ascensions);
    if (next) lines.push(`Next step (${label(next.ascension)}): ${sentence(next.step.tekst_en)}`);
    return lines;
  }
  const closed = [...chain].reverse().find((lock) => !isOpen(api, player, lock.id));
  if (closed) lines.push(`Next step (${closed.naam_en}): ${sentence(closed.tekst_en)}`);
  return lines;
}

/** 'Open The Ascent': the guide opens the key's tile; without a guide the player is told so. */
function openGuide(api, key) {
  return function askGuide(player) {
    const request = { player, key, opened: false };
    api.emitCustomEvent("ascendia:open-guide", request);
    if (request.opened !== true) player.sendMessage(NO_GUIDE);
  };
}

function notNow() {}

/** Tells the player why key keeps them out, and offers to open the guide on its tile. */
function send(api, player, key) {
  const lines = linesFor(api, player, key);
  if (!lines) return;
  for (const line of lines) player.sendMessage(line);
  api.sendMultiChatboxPrompt(player, lines[0], OPEN_GUIDE, openGuide(api, key), NOT_NOW, notNow);
}

module.exports = { send, linesFor, sealedLine, OPEN_GUIDE, NOT_NOW, NO_GUIDE };
