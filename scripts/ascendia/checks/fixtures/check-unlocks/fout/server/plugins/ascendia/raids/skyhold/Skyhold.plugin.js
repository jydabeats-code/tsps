// Fixture for check-unlocks --zelftest: a raid next to the framework. Its only test loads the framework.
const { raidTitle } = require("../core/Framework.Raids");

// Rule 3: the test that refuses this key loads raids/core, not raids/skyhold.
const SKYHOLD_KEY = "raid.proof";
const SKYHOLD_GATE = "Skyhold gate";

module.exports = {
  name: "Skyhold",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:entrances", (request) => {
      request.entrances.push({ kind: "object", name: SKYHOLD_GATE, key: SKYHOLD_KEY });
    });
    api.onObjectInteraction(SKYHOLD_GATE, { Enter: ({ player }) => player.sendMessage(raidTitle("Skyhold")) });
  },
};
