// Fixture for check-unlocks --zelftest. Never run: it only shows which tests count as proof that an
// entrance refuses without its key. It loads the proof part, not the bosses.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const ProofPart = require("../plugins/ascendia/proof/ProofPart.plugin");

const RAID_KEY = "raid.proof";
const answer = (key) => ({ part: ProofPart.name, key, access: "closed" });

test("the gate is refused without the raid key", () => {
  assert.equal(answer(RAID_KEY).access, "closed");
});

// Names the key, but its title does not say that anything is refused: no proof.
test("the warden talks about the screen", () => {
  assert.equal(answer("screen.proof").key, "screen.proof");
});

// 'unlocked' is not 'locked': no proof.
test("the hard gate is unlocked after one clear on Normal", () => {
  assert.equal(answer("raid.proof.hard").key, "raid.proof.hard");
});
