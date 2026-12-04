// Example for check-guide --zelftest: tiles with mistakes. Every mistake is in verwacht.json.
const BASE_TILE = { reward: "Shared reward." };

const ARENA_TILE = {
  id: "arena",
  key: "system.orders",
  reward: "Glory.",
  destination: { x: 3100, y: 3500 },
};

const PIT_TILE = {
  id: "arena.pit",
  alwaysOpen: true,
  name: "The Pit",
  description: "Fight for points.",
  reward: "",
  destination: { x: 3100, y: 3510 },
};

const GATE_TILE = {
  id: "arena.gate",
  key: "boss.vexa",
  description: "The gate to the arena.",
  reward: "Entry.",
};

const SPREAD_TILE = {
  ...BASE_TILE,
  id: "arena.spread",
  key: "raid.skyhold",
  destination: { x: 3100, y: 3520 },
};

const SPOT_TILE = {
  id: "arena.spot",
  key: "slayer.field",
  description: "A spot.",
  reward: "Nothing.",
  destination: { x: 3100 },
  trail: null,
};

const label = (name) => `${name.replace(/'/g, "")} {`;

const TEXT_TILE = {
  id: "arena.text",
  alwaysOpen: true,
  name: "Arena text",
  description: "A tile with values of the wrong kind.",
  reward: 5,
  destination: "Highgate",
};

const KIND_TILE = {
  id: "arena.kind",
  alwaysOpen: true,
  name: "Arena kind",
  description: true,
  reward: "Nothing.",
  destination: [3100, 3530],
};

module.exports = { ARENA_TILE, PIT_TILE, GATE_TILE, SPREAD_TILE, SPOT_TILE, TEXT_TILE, KIND_TILE, label };
