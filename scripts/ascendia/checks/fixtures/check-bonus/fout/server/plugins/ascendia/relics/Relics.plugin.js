// Relics that answer TSPS's damage and drop events themselves.
const APPLY = "combat:damage-apply";

function double(event) {
  event.damage *= 2;
}

module.exports = {
  name: "Relics",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("combat:hit-rolled", double);
    api.onCustomEvent(APPLY, double);
    api.onPlayerDealtDamage(double);
    api.registerCombatEffectiveLevelModifier((entity, level) => level + 10);
    api.onCustomEvent("minigame:chance", (find) => double(find));
    api.onCustomEvent("drops:boost-profile", (query) => double(query));
  },
};
