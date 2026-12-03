// Fixture for check-unlocks --zelftest: a part with two keys and a test that proves only the first.
const RAID_KEY = "raid.proof";
const DELTA_GATE = "Delta gate";

function screenEntrance(hard) {
  // Rule 3: the test of this part writes `key` as a field name; that names no key of this part.
  const key = hard ? "screen.proof" : RAID_KEY;
  return { kind: "screen", group: 7803, key };
}

module.exports = {
  name: "DeltaPart",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ascendia:entrances", (request) => {
      request.entrances.push({ kind: "object", name: DELTA_GATE, key: RAID_KEY }, screenEntrance(false));
    });
    api.onObjectInteraction(DELTA_GATE, { Open: ({ player }) => player.sendMessage("Open.") });
  },
};
