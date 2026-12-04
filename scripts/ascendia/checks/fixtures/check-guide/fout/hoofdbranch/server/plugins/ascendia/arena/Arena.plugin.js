// The state on main for the bad example: the tile arena.oud and the step arena.first.zero have
// disappeared since.
const ARENA_TILE = {
  id: "arena",
  key: "system.orders",
  description: "The arena.",
  reward: "Glory.",
  destination: { x: 3100, y: 3500 },
};

const OLD_TILE = {
  id: "arena.oud",
  alwaysOpen: true,
  name: "The old arena",
  description: "Where it all began.",
  reward: "Memories.",
  destination: { x: 3000, y: 3500 },
};

const ZERO_STEP = { id: "arena.first.zero", type: "flag", vlag: "arena-entered", tekst_en: "Enter the arena" };

module.exports = { ARENA_TILE, OLD_TILE, ZERO_STEP };
