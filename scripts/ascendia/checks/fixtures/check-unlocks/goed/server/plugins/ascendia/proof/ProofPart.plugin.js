// Fixture for check-unlocks --zelftest: every interaction is named as an entrance, asks the guard
// itself, or says why it is open.
const { RAID_KEY, GATE, HARD_GATE, WARDEN, COMMAND, SCREEN, SCREEN_BUTTON } = require("./Names.ProofPart");
const Entrances = require("./Entrances.ProofPart");
const Room = require("./rooms/Room.ProofPart");

// A `key:` the way TSPS uses it (a spot in a quest), not a key of the register: it has no dot.
const SPOTS = [{ key: "proofspot", x: 3200, y: 3200, label: "Proof spot" }];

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
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    // Named as an entrance in the folder below.
    api.onObjectInteraction("Proof room chest", { Open: ({ player }) => player.sendMessage("Gold.") });
    api.onObjectInteraction(HARD_GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    api.onNpcsInteraction([WARDEN], { "Talk-to": ({ player }) => player.sendMessage("Hello.") });
    api.registerCommand(COMMAND, ({ player }) => player.sendMessage("Done."));
    api.onButton(SCREEN_BUTTON, (event) => openScreen(api, event));
    api.onButton([(SCREEN << 16) | 1, (SCREEN << 16) | 2], ({ player }) => player.sendMessage("Pressed."));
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
