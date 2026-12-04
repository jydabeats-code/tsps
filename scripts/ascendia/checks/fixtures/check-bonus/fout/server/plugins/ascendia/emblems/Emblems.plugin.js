// Emblems that apply their own bonus instead of announcing a source.
const Bonus = require("../core/Bonus.Ascendia");
const TERTIARY = "npc-drops:tertiary-chance";

function addDamage({ damage }) {
  damage.multiplyDamage(1.5);
}

module.exports = {
  name: "Emblems",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCombatHitDamage(addDamage);
    api.onCustomEvent("npc-drops:chance", (request) => request.rules.push({ multiplier: 2 }));
    api.onCustomEvent(TERTIARY, () => {});
    api.onCustomEvent(`drops:chance`, () => {});
    api.registerMeleeHitModifier((entity, hit) => hit * 2);
    const { onNpcHitModify } = api;
    onNpcHitModify(() => {});
    api["setCombatDamageProvider"]({});
    // ascendia-geen-bonus:
    api.registerMagicDamageBonusModifier(() => 0);
    // ascendia-geen-bonus: a reason, but not directly above the hook
    const later = true;
    api.registerRangedCombatModifier({ modifyMaxHit: () => null });
    return Bonus && later;
  },
};
