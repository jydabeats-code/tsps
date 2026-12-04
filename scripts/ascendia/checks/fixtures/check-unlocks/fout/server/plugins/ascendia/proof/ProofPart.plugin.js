// Fixture for check-unlocks --zelftest: a part with every mistake the check must catch. The comment
// above each line says which.
const RAID_KEY = "raid.proof";
// Rule 3: a key in code with no test that proves its entrance refuses.
const LORE_KEY = "lore.proof";
// Rule 4: a key in an object that the design data does not have (a typo).
const LOCK_KEYS = Object.freeze({ hard: "raid.prooff" });
const GATE = "Proof gate";
const SCREEN = 7801;
const OTHER_SCREEN = 7802;

function nameKeys(request) {
  // Rule 4: a key from the dev data, outside dev/.
  request.keys.push(RAID_KEY, LORE_KEY, "dev.proof");
}

function nameEntrances(request, hard) {
  request.entrances.push(
    { kind: "object", name: GATE, option: "Enter", key: RAID_KEY },
    // Rule 4: a key the design data does not have (a typo).
    { kind: "screen", group: SCREEN, key: "screen.prof" },
    // Rule 3: the test that names this key does not say it refuses.
    { kind: "npc", name: "Proof warden", key: "screen.proof" },
    // Rule 3: its only test says it is unlocked, not refused. Rule 4: the other choice is a typo.
    { kind: "object", name: "Proof hard gate", key: hard ? "raid.proof.hard" : "raid.proof.harder" },
    // Not an entrance: it names no key.
    { kind: "object", name: "Proof chest", option: "Open" },
  );
}

module.exports = {
  name: "ProofPart",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:unlock-keys", nameKeys);
    api.onCustomEvent("ascendia:entrances", nameEntrances);
    api.onNpcInteraction("Proof warden", { "Talk-to": ({ player }) => player.sendMessage("Hello.") });
    api.onObjectInteraction("Proof hard gate", { Enter: ({ player }) => player.sendMessage("In.") });
    // Rule 2: the entrance names only Enter, so Peek is open.
    api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In."), Peek: ({ player }) => player.sendMessage("Dark.") });
    // Rule 2: an object named as no entrance.
    api.onObjectInteraction("Proof door", { Open: ({ player }) => player.sendMessage("Open.") });
    // Rule 2: an entrance without a key is no entrance.
    api.onObjectInteraction("Proof chest", { Open: ({ player }) => player.sendMessage("Gold.") });
    // Rule 2: a mark without a reason.
    // ascendia-open:
    api.onNpcInteraction("Proof guide", { "Talk-to": ({ player }) => player.sendMessage("Hi.") });
    // Rule 2: one of the two NPCs is no entrance.
    api.onNpcsInteraction(["Proof warden", "Proof stranger"], { "Talk-to": ({ player }) => player.sendMessage("Hm.") });
    // Rule 2: a command for anyone, with no guard.
    api.onCommand((event) => event.player.sendMessage("Done."));
    // Rule 2: content before the object handlers, with no guard.
    api.onBeforeObjectInteraction((event) => event.player.sendMessage("Before."));
    // Rule 2: the guards never see a click on an item on the ground.
    api.onGroundItemClick([4151], 1, ({ player }) => player.sendMessage("Picked."));
    // Rule 2: the second button is on a screen that no entrance names.
    api.onInterfaceActionButton([(SCREEN << 16) | 1, (OTHER_SCREEN << 16) | 2], ({ player }) => player.sendMessage("Pressed."));
    // ascendia-open: a map anyone may read

    // Rule 2: a blank line parts the mark above from this call, so it does not count.
    api.onItemAction("Proof map", { Read: ({ player }) => player.sendMessage("A map.") });
  },
};
