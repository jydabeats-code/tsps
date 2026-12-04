/**
 * Flags: a mark that is set once (design.md › Bijlage: staptypes, `flag`), such as "mode-chosen" or
 * "order-member". A flag step is met when its flag is set. The flags an account has are saved with it;
 * nothing in the game clears one.
 *
 * A flag is known when a step reads it (the step engine says which) or a part says it sets it. Parts
 * talk to it through custom events, all synchronous:
 *
 *   "ascendia:flag"       { player, flag }  -> sets the flag: set = true (already = true when it was);
 *                                              an unknown flag, or no player, sets error
 *   "ascendia:flag-names" { names }         -> asked once every plugin has loaded: a part pushes every
 *                                              flag it sets
 *   "ascendia:info"       { player, lines } -> adds the flags that are set
 *   ::asc flag <name>                       -> sets a flag, for tests
 */
const FLAGS_ATTRIBUTE = "ascendia-steps:flags";

const SUBCOMMAND = "flag";
const USAGE = `Usage: ::asc ${SUBCOMMAND} <name>.`;
const FLAGS_SET = "Flags set: ";
/** The widest line the chatbox shows whole. */
const CHAT_WIDTH = 80;

/** Flags the steps read: set by the step engine. */
let stepFlags = new Set();
/** Flags parts say they set, in ascendia:flag-names. */
let partFlags = new Set();
let api;

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const flagsOf = (player) => player.getAttribute(FLAGS_ATTRIBUTE) ?? [];

/** Tells which flags the steps read; the step engine calls it when it knows its steps. */
function knowStepFlags(names) {
  stepFlags = new Set(names);
}

function isKnown(name) {
  return stepFlags.has(name) || partFlags.has(name);
}

const knownNames = () => [...new Set([...stepFlags, ...partFlags])].sort();

function hasFlag(player, name) {
  return flagsOf(player).includes(name);
}

function setFlag(player, name) {
  if (!hasFlag(player, name)) player.setAttribute(FLAGS_ATTRIBUTE, [...flagsOf(player), name]);
}

/** Once every plugin has loaded: each part names the flags it sets. */
function loadPartFlags() {
  const request = { names: [] };
  api.emitCustomEvent("ascendia:flag-names", request);
  partFlags = new Set(request.names.filter(isText));
}

function refuse(request, error) {
  request.error = error;
  const who = request.player?.getUsername?.() ?? "nobody";
  console.error(`[ascendia] Flag not set for ${who}: ${error}`);
}

function answerFlag(request) {
  if (!request || typeof request !== "object") return;
  const { player, flag } = request;
  if (!player) {
    refuse(request, `the report of flag "${flag}" names no player`);
    return;
  }
  if (!isKnown(flag)) {
    refuse(request, `unknown flag "${flag}": no step reads it and no part named it in ascendia:flag-names`);
    return;
  }
  request.already = hasFlag(player, flag);
  setFlag(player, flag);
  request.set = true;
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
  const set = [...flagsOf(request.player)].sort();
  if (set.length) request.lines.push(...wrap(FLAGS_SET, set));
  else request.lines.push(`${FLAGS_SET}none.`);
}

function listSubcommand(request) {
  request.names.push(SUBCOMMAND);
}

/** ::asc flag <name>: sets the flag, for tests. */
function runSubcommand(request) {
  if (request.sub !== SUBCOMMAND) return;
  request.handled = true;
  const { player } = request;
  const [written] = request.args;
  if (written === undefined) {
    player.sendMessage(USAGE);
    return;
  }
  const name = written.toLowerCase();
  if (!isKnown(name)) {
    player.sendMessage(`Unknown flag "${written}". The flags are: ${knownNames().join(", ")}.`);
    return;
  }
  const already = hasFlag(player, name);
  setFlag(player, name);
  player.sendMessage(already ? `Flag "${name}" was already set.` : `Flag "${name}" is set.`);
}

function register(pluginApi) {
  api = pluginApi;
  api.persistAttribute(FLAGS_ATTRIBUTE, []);
  api.onCustomEvent("plugins:loaded", loadPartFlags);
  api.onCustomEvent("ascendia:flag", answerFlag);
  api.onCustomEvent("ascendia:info", reportInfo);
  api.onCustomEvent("ascendia:subcommands", listSubcommand);
  api.onCustomEvent("ascendia:command", runSubcommand);
}

module.exports = { register, knowStepFlags, hasFlag, FLAGS_ATTRIBUTE };
