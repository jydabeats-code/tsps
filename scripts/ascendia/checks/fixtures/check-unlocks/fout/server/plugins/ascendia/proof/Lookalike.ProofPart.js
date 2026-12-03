// Fixture for check-unlocks --zelftest: interactions that look guarded but are not. The comment above
// each call says why.
const BOSS = "Lookalike";
const LOOKALIKE_GATE_ID = 7811;
const bank = { open: (player) => player.sendMessage("Bank.") };

function open(api, player) {
  const request = { player, key: "raid.proof", allowed: false };
  api.emitCustomEvent("ascendia:guard", request);
  return request.allowed;
}

function vaultActions() {
  return { Open: ({ player }) => player.sendMessage("Gold.") };
}

function nameEntrance(request, name) {
  request.entrances.push({ kind: "object", name, key: "raid.proof" });
}

function nameLookalikeEntrances(request) {
  request.entrances.push(
    { kind: "object", name: `${BOSS} gate`, key: "raid.proof" },
    { kind: "object", name: "Lookalike trial gate", option: "Enter", key: "raid.proof" },
    { kind: "object", name: "Lookalike vault", option: "Open", key: "raid.proof" },
  );
  nameEntrance(request, "Lookalike shed");
}

function onLookalike(api, name) {
  // Rule 2: `name` is a parameter, here and in nameEntrance: it names no object.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Open.") });
}

function registerLookalikes(api) {
  api.onCustomEvent("ascendia:entrances", nameLookalikeEntrances);
  api.onObjectInteraction(`${BOSS} gate`, { Enter: ({ player }) => player.sendMessage("In.") });
  // Rule 2: the entrance names the gate, not the lair; a template is read with its text.
  api.onObjectInteraction(`${BOSS} lair`, { Enter: ({ player }) => player.sendMessage("In.") });
  // Rule 2: the entrance names Enter, not Enter (Hard).
  api.onObjectInteraction("Lookalike trial gate", { "Enter (Hard)": ({ player }) => player.sendMessage("In.") });
  // Rule 2: these options come from a call, so they cannot be read, and the entrance names only Open.
  api.onObjectInteraction("Lookalike vault", { ...vaultActions() });
  api.onNpcInteraction("Lookalike guard", { "Talk-to": ({ player }) => open(api, player) && player.sendMessage("Pass.") });
  // Rule 2: bank.open is not the guarded open of this file.
  api.onNpcInteraction("Lookalike banker", { Bank: ({ player }) => bank.open(player) });
  // Rule 2: a hook on an id, while an entrance names a name.
  api.onObjectFirstClick(LOOKALIKE_GATE_ID, ({ player }) => player.sendMessage("In."));
  onLookalike(api, "Lookalike shed");
}

// A wing the check cannot work out: it is picked when the part loads.
const wing = ["East", "West"][Date.now() % 2];

function registerWing(api) {
  api.onCustomEvent("ascendia:entrances", (request) => {
    request.entrances.push({ kind: "object", name: `${wing} gate`, key: "raid.proof" });
  });
  api.onObjectInteraction(`${wing} gate`, { Enter: ({ player }) => player.sendMessage("In.") });
  // Rule 2: the entrance names the gate of the wing, not its lair.
  api.onObjectInteraction(`${wing} lair`, { Enter: ({ player }) => player.sendMessage("In.") });
  // Rule 2: "Eastgate" is not "East gate"; the space in a template counts.
  api.onObjectInteraction(`${wing}gate`, { Enter: ({ player }) => player.sendMessage("In.") });
}

function nameSideEntrance(request, side) {
  request.entrances.push({ kind: "object", name: `${side} gate`, key: "raid.proof" });
}

function onSide(api, side) {
  // Rule 2: `side` is a parameter, here and in nameSideEntrance, also inside a template.
  api.onObjectInteraction(`${side} gate`, { Enter: ({ player }) => player.sendMessage("In.") });
  api.onCustomEvent("ascendia:entrances", (request) => nameSideEntrance(request, side));
}

module.exports = { registerLookalikes, registerWing, nameSideEntrance, onSide };
