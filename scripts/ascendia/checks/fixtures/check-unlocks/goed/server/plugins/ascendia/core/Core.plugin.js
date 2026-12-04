// Fixture for check-unlocks --zelftest: the core is the lock itself. Its owner tool and the hooks
// its guards use need no entrance and no mark.
module.exports = {
  name: "Ascendia",
  register(api) {
    api.registerCommand("asc", ({ player }) => player.sendMessage("Ascendia tools."), api.core.PlayerRights.OWNER);
    api.onCommand((event) => event);
    api.onInterfaceActionClick((event) => event);
  },
};
