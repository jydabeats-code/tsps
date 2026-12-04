// Fixture for check-unlocks --zelftest: a plugin in the folder above a raid. The Skyhold plugin names the
// Skyhold gate as its entrance, but this plugin does not load it: with Skyhold switched off, its gate
// would be open.
const { RAID_KEY } = require("../proof/Keys.ProofPart");

// Rule 3: the test that refuses this key loads proof/, where its text is, not raids/, where it is used.
const PASS = { key: RAID_KEY };

module.exports = {
  name: "Raids",
  dependsOn: ["Ascendia"],
  register(api) {
    // Rule 2: the entrance of the Skyhold gate belongs to another plugin.
    api.onObjectInteraction("Skyhold gate", { Enter: ({ player }) => player.sendMessage("In.") });
    api.onCustomEvent("ascendia:count", (request) => request.passes.push(PASS));
  },
};
