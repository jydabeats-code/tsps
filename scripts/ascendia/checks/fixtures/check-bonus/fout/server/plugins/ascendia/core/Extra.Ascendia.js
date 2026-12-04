// In core/, but not the bonus module: it may not hook damage either.
function register(api) {
  api.onCombatHitDamage(({ damage }) => damage.multiplyDamage(1.1));
}

module.exports = { register };
