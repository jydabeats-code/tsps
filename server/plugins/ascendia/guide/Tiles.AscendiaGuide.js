/**
 * Tiles (design.md › The Ascent › Wat de speler ziet): every part of the server is a tile in The
 * Ascent. A tile belongs to one key of unlocks.json, or is always open (design.md › Wat altijd open
 * is). A key has one tile at most; a small lock has none of its own, it is shown on the tile of the key
 * it belongs to. A key no part made a tile for yet shows 'coming soon'.
 *
 * A part registers its tiles with registerTile, the custom event ascendia:register-tile, in its own
 * register (with dependsOn: ["AscendiaGuide"]): once every plugin has loaded, registering is closed.
 *
 * Per player a tile has a state, from the register:
 *
 *   "open"    the key is open, or the tile is always open
 *   "almost"  the key opens with the Ascension the player climbs now; `missing` names the steps of
 *             that Climb not met yet
 *   "locked"  the key opens with a later Ascension; `ascension` says which
 *   "soon"    a key without a tile: nothing is built for it yet
 *
 * Other parts talk to it through custom events, all synchronous:
 *
 *   "ascendia:register-tile" { tile }   -> registered = true, or error. A mistake stops the start.
 *   "ascendia:guide"         { player } -> tiles: every always-open tile, then every key in the order
 *                                          of unlocks.json with its tile or as 'coming soon', frozen
 *   "ascendia:info"          { player, lines } -> adds how many tiles and Trails there are
 */
const { askDesign, unlocksOf, shownStep, refuseWithoutPlayer } = require("./Ask.AscendiaGuide");
const { stopStartup } = require("./Startup.AscendiaGuide");
const Trails = require("./Trails.AscendiaGuide");

const TILE_FIELDS = new Set(["id", "key", "alwaysOpen", "name", "description", "reward", "destination", "trail"]);
const DESTINATION_FIELDS = new Set(["x", "y", "level"]);
/** An id: lowercase words of letters and digits joined by dots, hyphens or underscores. */
const ID = /^[a-z0-9]+([._-][a-z0-9]+)*$/;
/** The highest level (plane) of the game map. */
const HIGHEST_LEVEL = 3;

const OPEN = "open";
const ALMOST = "almost";
const LOCKED = "locked";
const SOON = "soon";

/** Every key of unlocks.json by id, in its order: { id, naam_en, ascension, ... }. */
let keys = new Map();
/** Every small lock of unlocks.json by id. */
let smallLocks = new Map();
/** The Climb of every Ascension, by number. */
let climbs = new Map();
/** Every registered tile by id, in the order parts registered them. */
let tiles = new Map();
/** The id of the tile of every key that has one. */
let tileOfKey = new Map();
/** Once every plugin has loaded, no tile is taken any more. */
let closed = false;
let api;

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const show = (value) => (value === undefined ? "nothing" : JSON.stringify(value));
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isWhole = (value, lowest, highest = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= lowest && value <= highest;

function load(design) {
  if (!design) return; // The step engine has stopped the start already.
  keys = new Map(design.unlocks.sleutels.map((key) => [key.id, key]));
  smallLocks = new Map(design.unlocks.kleine_sloten.map((lock) => [lock.id, lock]));
  climbs = new Map(design.ascensions.ascensions.map((ascension) => [ascension.nummer, ascension.climb]));
}

function destinationErrors(destination, where) {
  if (destination === undefined) return [`${where} has no "destination", the place the guide takes a player to`];
  if (!isObject(destination)) return [`${where}: "destination" must be a place { x, y, level }, not ${show(destination)}`];
  const errors = [];
  for (const field of Object.keys(destination)) {
    if (!DESTINATION_FIELDS.has(field)) errors.push(`${where}: "destination" has field "${field}", which a place does not have`);
  }
  for (const field of ["x", "y"]) {
    if (!isWhole(destination[field], 0)) errors.push(`${where}: "destination.${field}" must be a whole number of 0 or more, not ${show(destination[field])}`);
  }
  if (destination.level !== undefined && !isWhole(destination.level, 0, HIGHEST_LEVEL)) {
    errors.push(`${where}: "destination.level" must be a whole number from 0 to ${HIGHEST_LEVEL}, not ${show(destination.level)}`);
  }
  return errors;
}

function keyErrors(tile, where, known) {
  if (!isText(tile.key)) return [`${where}: "key" must be the id of a key in unlocks.json, not ${show(tile.key)}`];
  const errors = [];
  if (known.smallLocks.has(tile.key)) {
    const lock = known.smallLocks.get(tile.key);
    errors.push(`${where} names small lock "${tile.key}": a small lock has no tile of its own; it is shown on the tile of "${lock.ouder}"`);
  } else if (!known.keys.has(tile.key)) {
    errors.push(`${where} names key "${tile.key}", which unlocks.json does not have`);
  }
  if (tile.name !== undefined) errors.push(`${where} has a "name", but a tile for a key is named as its key is in unlocks.json (naam_en)`);
  return errors;
}

/**
 * Every mistake in one tile on its own, as readable messages; empty when none. `known` holds the keys
 * and small locks of unlocks.json, each a Map by id.
 */
function tileErrors(tile, known = { keys, smallLocks }) {
  if (!isObject(tile)) return [`A tile must be an object, not ${show(tile)}`];
  const where = isText(tile.id) ? `Tile "${tile.id}"` : "A tile";
  const errors = [];
  if (!isText(tile.id)) errors.push(`${where} has no "id"`);
  else if (!ID.test(tile.id)) errors.push(`${where}: "id" must be lowercase words joined by dots, not ${show(tile.id)}`);
  for (const field of Object.keys(tile)) {
    if (!TILE_FIELDS.has(field)) errors.push(`${where} has field "${field}", which a tile does not have`);
  }
  const keyed = tile.key !== undefined;
  const always = tile.alwaysOpen !== undefined;
  if (keyed && always) errors.push(`${where} has both "key" and "alwaysOpen": a tile belongs to one key or is always open`);
  if (!keyed && !always) errors.push(`${where} has no "key" and no "alwaysOpen": a tile belongs to one key or is always open`);
  if (always && tile.alwaysOpen !== true) errors.push(`${where}: "alwaysOpen" must be true, not ${show(tile.alwaysOpen)}`);
  if (keyed) errors.push(...keyErrors(tile, where, known));
  if (!keyed && !isText(tile.name)) errors.push(`${where} is always open and has no "name", the name the player sees`);
  for (const field of ["description", "reward"]) {
    if (!isText(tile[field])) errors.push(`${where} has no "${field}" text`);
  }
  errors.push(...destinationErrors(tile.destination, where));
  if (tile.trail !== undefined && !isText(tile.trail)) errors.push(`${where}: "trail" must be the id of a Trail, not ${show(tile.trail)}`);
  return errors;
}

/** A tile that is right on its own may still clash with a tile registered before it. */
function clashes(tile) {
  if (tiles.has(tile.id)) return [`Tile "${tile.id}" is registered twice: a tile id is used once`];
  if (tile.key !== undefined && tileOfKey.has(tile.key)) {
    return [`Tile "${tile.id}" names key "${tile.key}", which has tile "${tileOfKey.get(tile.key)}" already: a key has one tile`];
  }
  return [];
}

function stored(tile) {
  return Object.freeze({
    id: tile.id,
    key: tile.key ?? null,
    name: tile.key === undefined ? tile.name : keys.get(tile.key).naam_en,
    description: tile.description,
    reward: tile.reward,
    destination: Object.freeze({ x: tile.destination.x, y: tile.destination.y, level: tile.destination.level ?? 0 }),
    trail: tile.trail ?? null,
  });
}

function answerRegister(request) {
  if (!request || typeof request !== "object") return;
  if (closed) {
    request.error = "a tile is registered in the part's own register; this one came after every plugin had loaded";
    console.error(`[ascendia] Tile ${show(request.tile?.id)} not taken: ${request.error}.`);
    return;
  }
  const errors = tileErrors(request.tile);
  if (!errors.length) errors.push(...clashes(request.tile));
  if (errors.length) {
    request.error = errors.join("; ");
    stopStartup("A part registers a tile with mistakes", errors);
    return;
  }
  const tile = stored(request.tile);
  tiles.set(tile.id, tile);
  if (tile.key) tileOfKey.set(tile.key, tile.id);
  request.registered = true;
}

const soonCount = () => keys.size - tileOfKey.size;

/** Once every plugin has loaded: registering closes, and every Trail a tile names must be there. */
function close() {
  closed = true;
  const errors = [...tiles.values()]
    .filter((tile) => tile.trail !== null && !Trails.hasTrail(tile.trail))
    .map((tile) => `Tile "${tile.id}" names Trail "${tile.trail}", which no part registered`);
  if (errors.length) {
    stopStartup("The tiles name Trails that are not there", errors);
    return;
  }
  console.info(`[ascendia] Guide tiles: ${tiles.size}; ${soonCount()} keys coming soon.`);
}

function entry(tile, key, state, missing = []) {
  return Object.freeze({
    id: tile?.id ?? null,
    key: key?.id ?? null,
    ascension: key?.ascension ?? null,
    state,
    name: tile ? tile.name : key.naam_en,
    description: tile?.description ?? null,
    reward: tile?.reward ?? null,
    destination: tile?.destination ?? null,
    trail: tile?.trail ?? null,
    missing: Object.freeze(missing),
  });
}

/** The steps of a Climb the player has not met, as the guide shows them: { id, text }. */
function missingSteps(player, number) {
  return (climbs.get(number) ?? [])
    .map((step) => shownStep(api, player, step))
    .filter((step) => !step.met)
    .map((step) => Object.freeze({ id: step.id, text: step.text }));
}

function keyEntry(player, key, unlocks) {
  const tile = tileOfKey.has(key.id) ? tiles.get(tileOfKey.get(key.id)) : null;
  if (!tile) return entry(null, key, SOON);
  if (unlocks.keys.has(key.id)) return entry(tile, key, OPEN);
  if (key.ascension === unlocks.ascension + 1) return entry(tile, key, ALMOST, missingSteps(player, key.ascension));
  return entry(tile, key, LOCKED);
}

function answerGuide(request) {
  if (!request || typeof request !== "object" || refuseWithoutPlayer(request)) return;
  const unlocks = unlocksOf(api, request.player);
  const always = [...tiles.values()].filter((tile) => tile.key === null).map((tile) => entry(tile, null, OPEN));
  const keyed = [...keys.values()].map((key) => keyEntry(request.player, key, unlocks));
  request.tiles = Object.freeze([...always, ...keyed]);
}

function reportInfo(request) {
  if (!request?.player || !Array.isArray(request.lines)) return;
  request.lines.push(`Tiles: ${tiles.size} (${soonCount()} keys coming soon). Trails: ${Trails.trailCount()}.`);
}

function register(pluginApi) {
  api = pluginApi;
  load(askDesign(api));
  api.onCustomEvent("ascendia:register-tile", answerRegister);
  api.onCustomEvent("plugins:loaded", close);
  api.onCustomEvent("ascendia:guide", answerGuide);
  api.onCustomEvent("ascendia:info", reportInfo);
}

module.exports = { register, tileErrors };
