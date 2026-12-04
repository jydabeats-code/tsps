// Fixture for check-unlocks --zelftest: another boss with a GATE and a mayEnter of its own. Neither the
// entrance nor the guard function of Alpha covers it.
const GATE = "Beta gate";

function mayEnter(player) {
  return player.getRights() === 2;
}

module.exports = {
  name: "BetaBoss",
  dependsOn: ["Ascendia"],
  register(api) {
    // Rule 2: no entrance of this part names the Beta gate. Alpha does, but Alpha may be switched off.
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    // Rule 2: this mayEnter asks no guard.
    api.onNpcInteraction("Beta herald", { "Talk-to": ({ player }) => mayEnter(player) && player.sendMessage("Go.") });
  },
};
