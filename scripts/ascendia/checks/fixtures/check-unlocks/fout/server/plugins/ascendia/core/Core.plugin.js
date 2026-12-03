// Fixture for check-unlocks --zelftest: core/ skips rule 2, not rules 3 and 4.
module.exports = {
  name: "Ascendia",
  register(api) {
    api.registerCommand("asc", ({ player }) => player.sendMessage("Ascendia tools."), api.core.PlayerRights.OWNER);
    // Rule 4: a key the design data does not have, in the core.
    api.emitCustomEvent("ascendia:guard", { player: null, key: "core.prof" });
  },
};
