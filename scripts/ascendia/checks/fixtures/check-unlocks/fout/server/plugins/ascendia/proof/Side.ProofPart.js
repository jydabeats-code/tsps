// Fixture for check-unlocks --zelftest: two objects whose names come from objects, not constants. The
// entrance on the side gate covers the side gate, not the side door, though both are a `.name`.
const gate = { name: "Proof side gate" };
const door = { name: "Proof side door" };

function nameSideEntrances(request) {
  request.entrances.push({ kind: "object", name: gate.name, key: "raid.proof" });
}

function registerSide(api) {
  api.onCustomEvent("ascendia:entrances", nameSideEntrances);
  api.onObjectInteraction(gate.name, { Open: ({ player }) => player.sendMessage("Open.") });
  // Rule 2: the entrance names the side gate, not the side door.
  api.onObjectInteraction(door.name, { Open: ({ player }) => player.sendMessage("Open.") });
}

module.exports = { registerSide };
