// Fixture for check-unlocks --zelftest. The part names its keys and entrances, and asks the guard
// itself before it opens its screen.
const { RAID_KEY, HARD_KEY, SCREEN_KEY, GATE, HARD_GATE, WARDEN, COMMAND, SCREEN } = require("./Names.ProofPart");

const KEYS = [RAID_KEY, SCREEN_KEY];
const LOCK_KEYS = Object.freeze({ hard: HARD_KEY });
const GUARD = "ascendia:guard";

function nameKeys(request) {
  request.keys.push(...KEYS, ...Object.values(LOCK_KEYS));
}

function nameEntrances(request) {
  request.entrances.push(
    { kind: "object", name: GATE, option: "Enter", key: RAID_KEY },
    { kind: "object", name: HARD_GATE, key: HARD_KEY },
    { kind: "npc", name: WARDEN, key: RAID_KEY },
    { kind: "command", command: COMMAND, key: RAID_KEY },
    { kind: "screen", group: SCREEN, key: SCREEN_KEY },
  );
}

function mayOpenScreen(api, player) {
  const request = { player, key: SCREEN_KEY, allowed: false };
  api.emitCustomEvent(GUARD, request);
  return request.allowed;
}

module.exports = { nameKeys, nameEntrances, mayOpenScreen };
