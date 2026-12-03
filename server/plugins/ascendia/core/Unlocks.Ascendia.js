/**
 * The register: one place that says whether an account holds a key (design.md › De regels van
 * vergrendelen, rule 8). Every entrance asks it, and it decides from two things only:
 *
 *  - the highest Ascension the account completed. The Ascensions go in order, so 4 means I to IV. A
 *    key is open when the Ascension unlocks.json gives it is completed. No key is kept per player, so
 *    a key an update adds to a completed Ascension is open at once (rule 11).
 *  - for a small lock: the key it belongs to is open, and the step engine finds its requirement met.
 *    A small lock that opened is remembered, so it stays open when the stand falls afterwards.
 *
 * A player without the key may come along with a party leader who has it: a guest, who gets no unique
 * drops (rule 5). The entrance decides whether coming along is allowed there, by naming the leader.
 *
 * Other parts talk to it through custom events, all synchronous:
 *
 *   "ascendia:has-unlock" { player, key, leader }    -> access: "open", "guest" or "closed";
 *                                                       uniqueDrops: true only when "open". An
 *                                                       unknown key, or no player, is "closed" and
 *                                                       sets error.
 *   "ascendia:unlocks" { player, ascension, keys }   -> ascension: the highest completed, 0 for none;
 *                                                       keys: every open key and small lock, frozen
 *   "ascendia:complete-ascension" { player, number } -> completed = true when number is the next one;
 *                                                       already = true when it was done; else error
 *   "ascendia:unlock-keys" { keys }                  -> asked once every plugin has loaded: a part
 *                                                       pushes every key it asks about
 *   "ascendia:step-met" { player, lock, step, met }  -> asked by the register: the step engine sets
 *                                                       met = true when small lock lock's requirement
 *                                                       (step) was ever met, not only when it is now
 *   "ascendia:info" { player, lines }                -> adds the completed Ascensions and open keys
 *   ::asc set <n>                                    -> Ascension I to n completed, for tests
 *   ::asc reset                                      -> nothing completed and no small lock open
 */
const DesignData = require("./DesignData.Ascendia");
const { stopStartup } = require("./Startup.Ascendia");
const { wrap } = require("./Chat.Ascendia");

const ASCENSION_ATTRIBUTE = "ascendia-unlocks:ascension";
const SMALL_LOCKS_ATTRIBUTE = "ascendia-unlocks:small-locks";

const OPEN = "open";
const GUEST = "guest";
const CLOSED = "closed";
const OPEN_KEYS = "Open keys: ";

/** Every key with the number of the Ascension that opens it, in the design data's order. */
let keyAscensions = new Map();
/** Every small lock by id, as unlocks.json has it: { id, ouder, vereist, ... }. */
let smallLocks = new Map();
/** The Roman numeral of each Ascension: numerals[n - 1] is Ascension n's. */
let numerals = [];
let api;

const plural = (amount, word) => `${amount} ${word}${amount === 1 ? "" : "s"}`;
const who = (player) => player?.getUsername?.() ?? "nobody";

/** The register's view of the design data, and every mistake that keeps it from using it. */
function readRegister(design) {
  const errors = [];
  const ascensions = [...design.ascensions.ascensions].sort((a, b) => a.nummer - b.nummer);
  const numbers = ascensions.map((ascension) => ascension.nummer);
  if (numbers.some((number, index) => number !== index + 1)) {
    errors.push(`The Ascensions are numbered ${numbers.join(", ")}; they go in order from 1, so none may be missing`);
  }
  const locks = new Map(design.unlocks.kleine_sloten.map((lock) => [lock.id, lock]));
  for (const lock of locks.values()) {
    if (!lock.vereist || typeof lock.vereist !== "object") errors.push(`Small lock "${lock.id}" has no requirement, so it could never open`);
    const seen = new Set([lock.id]);
    let parent = lock.ouder;
    while (locks.has(parent) && !seen.has(parent)) {
      seen.add(parent);
      parent = locks.get(parent).ouder;
    }
    if (seen.has(parent)) errors.push(`Small lock "${lock.id}" is in a loop of parents, so it could never open`);
  }
  return {
    keys: new Map(design.unlocks.sleutels.map((key) => [key.id, key.ascension])),
    locks,
    numerals: ascensions.map((ascension) => ascension.romeins),
    errors,
  };
}

/** Reads the keys, small locks and Ascensions from the checked design data; a mistake stops the start. */
function loadUnlocks(design) {
  if (!design) {
    stopStartup("The register could not load", ["the design data has not loaded"]);
    return;
  }
  let read;
  try {
    read = readRegister(design);
  } catch (error) {
    read = { errors: [`unlocks.json or ascensions.json does not have the expected shape: ${error.message}`] };
  }
  if (read.errors.length) {
    stopStartup("The register cannot use the design data", read.errors);
    return;
  }
  keyAscensions = read.keys;
  smallLocks = read.locks;
  numerals = read.numerals;
  console.info(`[ascendia] Register loaded: ${plural(keyAscensions.size, "key")}, ${plural(smallLocks.size, "small lock")}, ${plural(numerals.length, "Ascension")}.`);
}

const isKey = (key) => keyAscensions.has(key) || smallLocks.has(key);
const completedOf = (player) => player.getAttribute(ASCENSION_ATTRIBUTE) ?? 0;
const openedOf = (player) => player.getAttribute(SMALL_LOCKS_ATTRIBUTE) ?? [];

/** Asks the step engine whether a small lock's requirement was ever met. */
function requirementMet(player, lock) {
  const request = { player, lock: lock.id, step: lock.vereist, met: false };
  api?.emitCustomEvent("ascendia:step-met", request);
  return request.met === true;
}

/** Whether the player holds the key or small lock. A small lock that opens is remembered. */
function hasUnlock(player, key) {
  if (keyAscensions.has(key)) return keyAscensions.get(key) <= completedOf(player);
  const lock = smallLocks.get(key);
  if (!lock) {
    console.error(`[ascendia] Unknown key "${key}" asked for ${who(player)}: it stays closed. A part names its keys in ascendia:unlock-keys, so the start catches this.`);
    return false;
  }
  if (!hasUnlock(player, lock.ouder)) return false;
  if (openedOf(player).includes(key)) return true;
  if (!requirementMet(player, lock)) return false;
  player.setAttribute(SMALL_LOCKS_ATTRIBUTE, [...openedOf(player), key]);
  return true;
}

/** OPEN with the key, GUEST without it but with a leader who has it, else CLOSED. */
function access(player, key, leader) {
  if (hasUnlock(player, key)) return OPEN;
  if (leader && leader !== player && hasUnlock(leader, key)) return GUEST;
  return CLOSED;
}

/** Every key and small lock the player holds, keys first, in the design data's order. */
function openKeys(player) {
  return [...keyAscensions.keys(), ...smallLocks.keys()].filter((key) => hasUnlock(player, key));
}

function refuse(request, error) {
  request.error = error;
  console.error(`[ascendia] Register: ${error} (for ${who(request.player)})`);
}

function answerHasUnlock(request) {
  if (!request || typeof request !== "object") return;
  if (!request.player) {
    request.access = CLOSED;
    request.uniqueDrops = false;
    refuse(request, `the question about key "${request.key}" names no player`);
    return;
  }
  if (!isKey(request.key)) {
    request.access = CLOSED;
    request.uniqueDrops = false;
    refuse(request, `unknown key "${request.key}" is closed`);
    return;
  }
  request.access = access(request.player, request.key, request.leader);
  request.uniqueDrops = request.access === OPEN;
}

function answerUnlocks(request) {
  if (!request?.player) return;
  request.ascension = completedOf(request.player);
  request.keys = Object.freeze(openKeys(request.player));
}

function answerComplete(request) {
  if (!request || typeof request !== "object") return;
  const { player, number } = request;
  if (!player) {
    refuse(request, "the report names no player");
    return;
  }
  const completed = completedOf(player);
  if (!Number.isSafeInteger(number) || number < 1 || number > numerals.length) {
    refuse(request, `there is no Ascension ${String(number)}`);
    return;
  }
  if (number <= completed) {
    request.already = true;
    return;
  }
  if (number > completed + 1) {
    refuse(request, `Ascension ${number} cannot be completed before Ascension ${completed + 1}`);
    return;
  }
  player.setAttribute(ASCENSION_ATTRIBUTE, number);
  request.completed = true;
}

/** Once every plugin has loaded: each part names the keys it asks about; one the design data lacks stops the start. */
function checkAskedKeys() {
  const request = { keys: [] };
  api.emitCustomEvent("ascendia:unlock-keys", request);
  const unknown = [...new Set(request.keys)].filter((key) => !isKey(key));
  if (unknown.length) {
    stopStartup(
      "A part asks for keys that are not in unlocks.json",
      unknown.map((key) => `Key "${key}" is neither a key nor a small lock`),
    );
  }
}

function reportInfo(request) {
  if (!request?.player) return;
  const completed = completedOf(request.player);
  request.lines.push(`Ascensions completed: ${completed ? numerals.slice(0, completed).join(", ") : "none"}.`);
  const open = openKeys(request.player);
  if (open.length) request.lines.push(...wrap(OPEN_KEYS, open));
  else request.lines.push(`${OPEN_KEYS}none.`);
}

/** ::asc set <n>: Ascension I to n completed, and none after it. */
function setCompleted(player, [written]) {
  const number = /^\d+$/.test(written ?? "") ? Number(written) : Number.NaN;
  if (!Number.isSafeInteger(number) || number < 1 || number > numerals.length) {
    player.sendMessage(`Usage: ::asc set <n>, with n from 1 to ${numerals.length}.`);
    return;
  }
  player.setAttribute(ASCENSION_ATTRIBUTE, number);
  player.sendMessage(number === 1 ? "Ascension I is now completed." : `Ascension I to ${numerals[number - 1]} are now completed.`);
}

/** ::asc reset: no Ascension completed and no small lock open. */
function resetAll(player) {
  player.setAttribute(ASCENSION_ATTRIBUTE, 0);
  player.setAttribute(SMALL_LOCKS_ATTRIBUTE, []);
  player.sendMessage("No Ascension is completed and no small lock is open now.");
}

const SUBCOMMANDS = { set: setCompleted, reset: resetAll };

function listSubcommands(request) {
  request.names.push(...Object.keys(SUBCOMMANDS));
}

function runSubcommand(request) {
  if (!Object.hasOwn(SUBCOMMANDS, request.sub)) return;
  request.handled = true;
  SUBCOMMANDS[request.sub](request.player, request.args);
}

function register(pluginApi) {
  api = pluginApi;
  loadUnlocks(DesignData.getDesign());
  api.onCustomEvent("plugins:loaded", checkAskedKeys);
  api.persistAttribute(ASCENSION_ATTRIBUTE, 0);
  api.persistAttribute(SMALL_LOCKS_ATTRIBUTE, []);
  api.onCustomEvent("ascendia:has-unlock", answerHasUnlock);
  api.onCustomEvent("ascendia:unlocks", answerUnlocks);
  api.onCustomEvent("ascendia:complete-ascension", answerComplete);
  api.onCustomEvent("ascendia:info", reportInfo);
  api.onCustomEvent("ascendia:subcommands", listSubcommands);
  api.onCustomEvent("ascendia:command", runSubcommand);
}

module.exports = {
  register,
  hasUnlock,
  loadUnlocks,
  ASCENSION_ATTRIBUTE,
  SMALL_LOCKS_ATTRIBUTE,
};
