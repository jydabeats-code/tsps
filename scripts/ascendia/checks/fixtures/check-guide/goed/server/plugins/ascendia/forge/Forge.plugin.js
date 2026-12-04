// Example for check-guide --zelftest: a part that registers an always-open tile and a Trail, as the
// guide's README shows. The comment below is no tile: { id: "commented.tile", key: "boss.vexa" }
/* Nor is this one: { id: "block.comment", alwaysOpen: true } */
const NOT_A_TILE = "{ id: 'in.a.string', key: 'boss.vexa' }";

const FORGING_TRAIL = {
  id: "forging.first",
  name: "The Anvil",
  ascension: 1,
  steps: [
    { id: "forging.first.five", type: "counter", teller: "forge.total", aantal: 5, tekst_en: "Forge five items" },
    { id: "forging.first.tier2", type: "counter", teller: "forge.tier2", aantal: 1, tekst_en: "Forge an item of the second tier" },
  ],
};

const FORGING_TILE = {
  id: "forging",
  alwaysOpen: true,
  name: "Forging",
  description: "Forge gear at The Anvil in Highgate.",
  reward: "Gear for every tier of the ladder.",
  destination: { x: 3200, y: 3200 },
  trail: "forging.first",
};

// Objects with an id that are no part of the guide: no key, no alwaysOpen, no step type.
const MENU = { id: "forge.menu", label: "Forge", type: "button" };
const PATTERN = /["'{]+/g;
const label = `Forge ${MENU.label.replace(PATTERN, "")} { not: "an object" }`;

function registerGuide(api) {
  for (const [event, field, value] of [["ascendia:register-trail", "trail", FORGING_TRAIL], ["ascendia:register-tile", "tile", FORGING_TILE]]) {
    const request = { [field]: value };
    api.emitCustomEvent(event, request);
  }
}

module.exports = { register: registerGuide, NOT_A_TILE, label };
