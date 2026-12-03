// Fixture for check-unlocks --zelftest: every interaction is named as an entrance, asks the guard
// itself, or says why it is open.
const { GATE, HARD_GATE, WARDEN, COMMAND, SCREEN, SCREEN_BUTTON } = require("./Names.ProofPart");
const Entrances = require("./Entrances.ProofPart");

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
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    api.onObjectInteraction(HARD_GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    api.onNpcsInteraction([WARDEN], { "Talk-to": ({ player }) => player.sendMessage("Hello.") });
    api.registerCommand(COMMAND, ({ player }) => player.sendMessage("Done."));
    api.onButton(SCREEN_BUTTON, (event) => openScreen(api, event));
    // ascendia-open: a map anyone may read; it opens nothing
    api.onItemAction("Proof map", { Read: ({ player }) => player.sendMessage("A map.") });
    api.onNpcDeath((event) => countBoss(api, event));
  },
};
