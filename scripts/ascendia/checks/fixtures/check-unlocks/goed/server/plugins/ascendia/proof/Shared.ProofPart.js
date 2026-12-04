// Fixture for check-unlocks --zelftest: a file that two plugins load. Each of them names the shared gate
// as its entrance, so it is closed whichever plugin is on.
function registerShared(api) {
  api.onObjectInteraction("Shared gate", { Enter: ({ player }) => player.sendMessage("In.") });
}

module.exports = { registerShared };
