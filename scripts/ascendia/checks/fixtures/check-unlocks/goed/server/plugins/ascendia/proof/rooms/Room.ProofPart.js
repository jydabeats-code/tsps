// Fixture for check-unlocks --zelftest: a file in a folder below the part. It sees the entrances of the
// folder above, its options are read whole, and the part's test proves its keys because
// ProofPart.plugin.js loads it.
const { GATE } = require("../Names.ProofPart");

const SKY = "Proof sky";
const ENTER = "Enter";
// Only the property `key` is a key; the counter next to it is not.
const SKYHOLD = Object.freeze({ key: "raid.proof", counter: "kills.proof", gate: "Proof sky gate" });
const CHEST_ACTIONS = { Search: ({ player }) => player.sendMessage("Nothing.") };

function nameRoomEntrances(request) {
  request.entrances.push(
    { kind: "object", name: SKYHOLD.gate, key: SKYHOLD.key },
    { kind: "object", name: "Proof trial gate", option: "Enter (Hard)", key: SKYHOLD.key },
    { kind: "object", name: "Proof room chest", option: "Search", key: SKYHOLD.key },
    { kind: "object", name: "Proof room chest", option: "Open", key: SKYHOLD.key },
  );
}

function registerRoom(api) {
  api.onCustomEvent("ascendia:entrances", nameRoomEntrances);
  // The entrance of this gate is named in the folder above, with the option Enter.
  api.onObjectInteraction(GATE, { [ENTER]: ({ player }) => player.sendMessage("In.") });
  api.onObjectInteraction(`${SKY} gate`, { Enter: ({ player }) => player.sendMessage("In.") });
  api.onObjectInteraction("Proof trial gate", { "Enter (Hard)": ({ player }) => player.sendMessage("In.") });
  api.onObjectInteraction("Proof room chest", { ...CHEST_ACTIONS, Open: ({ player }) => player.sendMessage("Gold.") });
  api.onNpcDeath((event) => api.emitCustomEvent("ascendia:count", { player: event.player, counter: SKYHOLD.counter }));
}

module.exports = { registerRoom };
