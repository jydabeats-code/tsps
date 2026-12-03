// Fixture for check-unlocks --zelftest: TSPS loads a plugin from every folder, also one whose name starts
// with a dot, whatever the case of its extension.
module.exports = {
  name: "Draft",
  dependsOn: ["Ascendia"],
  register(api) {
    // Rule 2: no entrance names the draft gate.
    api.onObjectInteraction("Draft gate", { Enter: ({ player }) => player.sendMessage("In.") });
  },
};
