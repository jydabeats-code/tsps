// Fixture for check-unlocks --zelftest: a part with every mistake the check must catch. The comment
// above each line says which.
const RAID_KEY = "raid.proof";
// Rule 3: a key in code with no test that proves its entrance refuses.
const LORE_KEY = "lore.proof";
const GATE = "Proof gate";

function nameKeys(request) {
  // Rule 4: a key from the dev data, outside dev/.
  request.keys.push(RAID_KEY, LORE_KEY, "dev.proof");
}

function nameEntrances(request) {
  request.entrances.push(
    { kind: "object", name: GATE, option: "Enter", key: RAID_KEY },
    // Rule 4: a key the design data does not have (a typo).
    { kind: "screen", group: 7801, key: "screen.prof" },
    // Rule 3: the test that names this key does not say it refuses.
    { kind: "npc", name: "Proof warden", key: "screen.proof" },
  );
}

module.exports = {
  name: "ProofPart",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:unlock-keys", nameKeys);
    api.onCustomEvent("ascendia:entrances", nameEntrances);
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
    api.onNpcInteraction("Proof warden", { "Talk-to": ({ player }) => player.sendMessage("Hello.") });
    // Rule 2: an object named as no entrance.
    api.onObjectInteraction("Proof door", { Open: ({ player }) => player.sendMessage("Open.") });
    // Rule 2: a mark without a reason.
    // ascendia-open:
    api.onNpcInteraction("Proof guide", { "Talk-to": ({ player }) => player.sendMessage("Hi.") });
    // Rule 2: a command for anyone, with no guard.
    api.onCommand((event) => event.player.sendMessage("Done."));
    // ascendia-open: a map anyone may read

    // Rule 2: a blank line parts the mark above from this call, so it does not count.
    api.onItemAction("Proof map", { Read: ({ player }) => player.sendMessage("A map.") });
  },
};
