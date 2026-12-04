// Fixture for check-unlocks --zelftest: every interaction is named as an entrance, asks the guard
// itself, or says why it is open.
const { RAID_KEY, GATE, HARD_GATE, WARDEN, COMMAND, SCREEN, SCREEN_BUTTON } = require("./Names.ProofPart");
const Entrances = require("./Entrances.ProofPart");
const Room = require("./rooms/Room.ProofPart");
const Gates = require("./Gates.ProofPart");
const { mayOpen } = require("./Locks.ProofPart");

// A `key:` the way TSPS uses it (a spot in a quest), not a key of the register: it has no dot.
const SPOTS = [{ key: "proofspot", x: 3200, y: 3200, label: "Proof spot" }];
const HARD = Date.now() % 2 === 0;

// A guard as a method of an object in this file.
const Vault = {
  mayOpen(api, player) {
    const request = { player, key: RAID_KEY, allowed: false };
    api.emitCustomEvent("ascendia:guard", request);
    return request.allowed;
  },
};

function openScreen(api, event) {
  if (!Entrances.mayOpenScreen(api, event.player)) return;
  event.player.getPacketSender().sendInterface(SCREEN);
}

function countBoss(api, event) {
  // A counter with the same name as a key is not a key: it is not in a place where a key goes.
  api.emitCustomEvent("ascendia:count", { player: event.player, counter: "boss.proof" });
}

module.exports = {
  name: "ProofPart",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:unlock-keys", Entrances.nameKeys);
    api.onCustomEvent("ascendia:entrances", Entrances.nameEntrances);
    Room.registerRoom(api);
    Room.registerNorth(api);
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    // Named as an entrance in the folder below, which this plugin loads.
    api.onObjectInteraction("Proof room chest", { Open: ({ player }) => player.sendMessage("Gold.") });
    api.onObjectInteraction(HARD_GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    // Either gate this may be has an entrance.
    api.onObjectInteraction(HARD ? GATE : HARD_GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    // A let from a pattern that never gets another value: it is the gate.
    let { gate: sameGate } = { gate: GATE };
    api.onObjectInteraction(sameGate, { Enter: ({ player }) => player.sendMessage("In.") });
    api.onNpcsInteraction([WARDEN], { "Talk-to": ({ player }) => player.sendMessage("Hello.") });
    api.registerCommand(COMMAND, ({ player }) => player.sendMessage("Done."));
    // onButton gets no screen, so it asks the guard itself.
    api.onButton(SCREEN_BUTTON, (event) => openScreen(api, event));
    api.onInterfaceActionButton([(SCREEN << 16) | 1, (SCREEN << 16) | 2], ({ player }) => player.sendMessage("Pressed."));
    // Every option asks the guard: through a method of an object here, and through an export of another file.
    api.onObjectInteraction("Proof vault", {
      Open: ({ player }) => Vault.mayOpen(api, player) && player.sendMessage("Gold."),
      Search: ({ player }) => mayOpen(api, player) && player.sendMessage("Dust."),
    });
    // A guard that takes the key: an arrow in an exported object. RAID_KEY here is a key place.
    api.onNpcInteraction("Proof keeper", { "Talk-to": ({ player }) => Gates.mayEnter(api, player, RAID_KEY) && player.sendMessage("Pass.") });
    // Every option on any NPC asks the guard.
    api.onAnyNpcInteraction({ "Talk-to": ({ player }) => Gates.mayEnter(api, player, RAID_KEY) && player.sendMessage("Hi.") });
    api.onPlayerOption((event) => {
      const request = { player: event.player, key: RAID_KEY, access: null };
      api.emitCustomEvent("ascendia:has-unlock", request);
      if (request.access === "open") event.player.sendMessage("Traded.");
    });
    // ascendia-open: a map anyone may read; it opens nothing
    api.onItemAction("Proof map", { Read: ({ player }) => player.sendMessage("A map.") });
    api.onSpellCast((event) => event); // ascendia-open: a spell cast on nothing opens nothing
    api.onNpcDeath((event) => countBoss(api, event));
  },
};
