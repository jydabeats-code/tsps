// A source: the Order Bond announces itself and works out its own part. Adding up its own ranks is
// its part, not a sum of bonuses. It never hooks onCombatHitDamage and never reads bonusplafond_procent.
const BOND_SOURCE = { id: "order.bond", name: "Order Bond", amount: bondAmount };

function bondAmount(player, kind) {
  if (kind !== "damage") return 0;
  const ranks = player.getAttribute("order.bond.ranks") ?? [];
  return ranks.reduce((sum, rank) => sum + rank.percent, 0);
}

function nameSources(request) {
  request.sources.push(BOND_SOURCE);
}

module.exports = {
  name: "OrderBond",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:bonus-sources", nameSources);
  },
};
