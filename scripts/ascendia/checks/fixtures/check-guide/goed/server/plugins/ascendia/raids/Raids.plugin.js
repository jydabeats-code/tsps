// Example for check-guide --zelftest: a tile for a key, with its description from a constant, and a
// step the part names through ascendia:steps.
const description = "A raid high above the clouds, for a party of up to five.";
const TILE_KEY = "raid.skyhold";
// Code inside ${...} is code: a regex with a quote, a brace in the template text, and a regex straight
// after ${. The tile below must still be seen.
const cleaned = (name) => `${name.replace(/'/g, "")} { not: "a tile" } ${/["{]/.test(name) ? "'" : `${"}"}`}`;
const BOARD = [`${/'/.test(TILE_KEY) ? 1 : 2}`, { id: "raids.board", alwaysOpen: true, name: "Raid board", description: "Every raid at a glance.", reward: "A party.", destination: { x: 2900, y: 5310 } }];

const SKYHOLD_TILE = {
  id: "raid.skyhold",
  key: TILE_KEY,
  description,
  reward: "Skyhold gear and a companion.",
  destination: { x: 2900, y: 5300, level: 1 },
};

const FIRST_CLEAR = { id: "raids.skyhold.first", type: "raid_clear", raid: "skyhold", aantal: 1, tekst_en: "Complete The Skyhold" };

function share(total, players) {
  // Division, no regex: the quote after it starts a real string.
  return total / players / 1 + "'";
}

function register(api) {
  api.onCustomEvent("ascendia:steps", (request) => request.steps.push(FIRST_CLEAR));
  api.emitCustomEvent("ascendia:register-tile", { tile: SKYHOLD_TILE });
}

module.exports = { register, share, cleaned, BOARD };
