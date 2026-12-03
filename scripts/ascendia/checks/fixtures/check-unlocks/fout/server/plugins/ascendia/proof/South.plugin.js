// Fixture for check-unlocks --zelftest: the other plugin that loads Shared.ProofPart.js. It does not name
// the shared gate.
const Shared = require("./Shared.ProofPart");

module.exports = {
  name: "South",
  dependsOn: ["Ascendia"],
  register(api) {
    Shared.registerShared(api);
  },
};
