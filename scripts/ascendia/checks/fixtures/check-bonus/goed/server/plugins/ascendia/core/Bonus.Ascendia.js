// The bonus module: the one file that hooks damage and drop rate, adds up and caps.
let cap = 0;

function loadLimits(design) {
  cap = design.content.bonusplafond_procent;
}

function bonusOf(player, kind, sources) {
  const total = sources.reduce((sum, each) => sum + each.amount(player, kind), 0);
  return { percent: Math.min(cap, Math.max(0, total)), total, cap };
}

function answerBonus(request) {
  const read = bonusOf(request.player, request.kind, []);
  request.percent = read.percent;
  request.total = read.total + 0;
}

function register(api) {
  api.onCombatHitDamage(({ damage }) => damage.multiplyDamage(2));
  api.onCustomEvent("npc-drops:chance", (request) => request.rules.push({ multiplier: 2 }));
  api.onCustomEvent("ascendia:bonus", answerBonus);
}

module.exports = { register, loadLimits };
