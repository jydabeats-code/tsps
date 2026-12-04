// Showing and asking: none of this adds up, caps or applies bonus.
const CHANCE = "drops:chance";
const BONUS_EVENT = "ascendia:bonus";

function chestRules(api, player) {
  const rules = [];
  api.emitCustomEvent(CHANCE, { player, source: "Arena chest", rules });
  api.emitCustomEvent?.("minigame:chance", { player, kind: "arena", multiplier: 1 });
  return rules;
}

function label(api, player, name) {
  const read = { player, kind: "damage" };
  api.emitCustomEvent?.(BONUS_EVENT, read);
  const lines = [name + ": " + read.percent + "%", `${name}: ${read.total > read.cap ? "capped" : "open"}`];
  lines.push(read.percent === 0 ? "No bonus" : `Bonus ${Math.round(read.percent)}%`);
  const shown = read.percent;
  lines.push(`Shown: ${shown}%`);
  return lines;
}

/** Another `shown`, in another function: a count of rounds, not a bonus. */
function rounds(done) {
  const shown = done;
  return shown * 2;
}

module.exports = {
  name: "Arena",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("combat:damage-applied", ({ target }) => target);
    api.onCustomEvent("arena:chest", ({ player }) => chestRules(api, player));
    api.onCustomEvent("arena:label", ({ player, name }) => label(api, player, name).concat(rounds(1)));
  },
};
