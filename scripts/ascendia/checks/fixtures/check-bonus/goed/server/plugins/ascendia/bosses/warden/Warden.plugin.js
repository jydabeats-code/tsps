// A boss mechanic that changes damage but is no bonus: allowed with a reason.
function shieldPhase({ npc, hit }) {
  if (npc.shielded) hit.setTotalDamage(Math.floor(hit.getTotalDamage() / 2));
}

function lastPhase(event) {
  if (event.target.lastPhase) event.forceMaxHit = true;
}

function rollChest(api, player, rules) {
  // Asking other parts for their chance rules is allowed: only answering the event changes drops.
  api.emitCustomEvent("drops:chance", { player, source: "Warden chest", rules });
  return rules;
}

module.exports = {
  name: "WardenBoss",
  dependsOn: ["Ascendia"],
  register(api) {
    // The Warden's shield.
    // ascendia-geen-bonus: the Warden takes half damage while her shield is up (a boss mechanic)
    api.onNpcHitModify(shieldPhase);
    api.onCombatHitRoll(lastPhase); // ascendia-geen-bonus: her last phase always hits the maximum
    api.onCustomEvent("warden:chest", ({ player, rules }) => rollChest(api, player, rules));
  },
};
