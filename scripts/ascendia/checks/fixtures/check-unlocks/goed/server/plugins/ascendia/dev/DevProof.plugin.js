// Fixture for check-unlocks --zelftest: code in dev/ may use a key from the dev data.
const DEV_GATE = "Dev proof gate";

module.exports = {
  name: "DevProof",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:entrances", (request) => {
      request.entrances.push({ kind: "object", name: DEV_GATE, key: "dev.proof" });
    });
    api.onObjectInteraction(DEV_GATE, { Open: ({ player }) => player.sendMessage("Open.") });
  },
};
