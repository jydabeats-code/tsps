// Fixture for check-unlocks --zelftest: a boss that seals its own gate and asks the guard itself.
// Rule 3: the test that refuses this key loads the proof part, not this one.
const ALPHA_KEY = "raid.proof";
const GATE = "Alpha gate";

function mayEnter(api, player) {
  const request = { player, key: ALPHA_KEY, allowed: false };
  api.emitCustomEvent("ascendia:guard", request);
  return request.allowed;
}

module.exports = {
  name: "AlphaBoss",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:entrances", (request) => {
      request.entrances.push({ kind: "object", name: GATE, key: ALPHA_KEY }, { kind: "object", name: "Beta gate", key: ALPHA_KEY });
    });
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    api.onNpcInteraction("Alpha herald", { "Talk-to": ({ player }) => mayEnter(api, player) && player.sendMessage("Go.") });
  },
};
