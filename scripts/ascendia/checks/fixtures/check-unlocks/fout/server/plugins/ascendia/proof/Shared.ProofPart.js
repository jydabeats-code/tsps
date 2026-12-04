// Fixture for check-unlocks --zelftest: a file that two plugins load. Only North.plugin.js names its
// gate as an entrance; with North switched off and South on, the gate would be open.
function registerShared(api) {
  // Rule 2: South.plugin.js loads this file too, and does not name the gate.
  api.onObjectInteraction("Shared gate", { Enter: ({ player }) => player.sendMessage("In.") });
}

module.exports = { registerShared };
