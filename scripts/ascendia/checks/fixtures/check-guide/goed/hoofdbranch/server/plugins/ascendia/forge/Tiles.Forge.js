// The state on main for the good example: the tile and the Trail lived in this file then. They moved to
// Forge.plugin.js; a moved id has not disappeared.
const FORGING_TRAIL = {
  id: "forging.first",
  name: "The Anvil",
  ascension: 1,
  steps: [{ id: "forging.first.five", type: "counter", teller: "forge.total", aantal: 5, tekst_en: "Forge five items" }],
};

const FORGING_TILE = {
  id: "forging",
  alwaysOpen: true,
  name: "Forging",
  description: "Forge gear at The Anvil.",
  reward: "Gear.",
  destination: { x: 3200, y: 3200 },
  trail: "forging.first",
};

module.exports = { FORGING_TRAIL, FORGING_TILE };
