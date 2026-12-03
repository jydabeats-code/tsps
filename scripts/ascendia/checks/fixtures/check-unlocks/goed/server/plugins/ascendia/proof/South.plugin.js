// Fixture for check-unlocks --zelftest: the other plugin that loads Shared.ProofPart.js; it names the gate too.
const Shared = require("./Shared.ProofPart");

module.exports = {
  name: "South",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:entrances", (request) => {
      request.entrances.push({ kind: "object", name: "Shared gate", key: "raid.proof" });
    });
    Shared.registerShared(api);
  },
};
