// Fixture for check-unlocks --zelftest: one of two plugins that load Shared.ProofPart.js. It names the
// shared gate as its entrance.
const Shared = require("./Shared.ProofPart");

module.exports = {
  name: "North",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:entrances", (request) => {
      request.entrances.push({ kind: "object", name: "Shared gate", key: "raid.proof" });
    });
    Shared.registerShared(api);
  },
};
