// Fixture for check-unlocks --zelftest. Never run: it only shows which tests count as proof that an
// entrance refuses without its key. It loads the proof part, not the bosses.
const assert = require("node:assert/strict");
const { describe, test } = require("node:test");

const ProofPart = require("../plugins/ascendia/proof/ProofPart.plugin");

const RAID_KEY = "raid.proof";
const answer = (key) => ({ part: ProofPart.name, key, access: "closed" });

test("the gate is refused without the raid key", () => {
  assert.equal(answer(RAID_KEY).access, "closed");
});

// Names the key, but its title does not say that anything is refused: no proof.
test("the warden talks about the screen", () => {
  const WARDEN_KEY = "screen.proof";
  assert.equal(answer(WARDEN_KEY).key, WARDEN_KEY);
});

// 'unlocked' is not 'locked': no proof.
test("the hard gate is unlocked after one clear on Normal", () => {
  assert.equal(answer("raid.proof.hard").key, "raid.proof.hard");
});

// The title says it is not refused: no proof. Nor with words in between, with 'without' or with 'no'.
test("the screen is not refused once it is open", () => {
  assert.equal(answer("screen.proof").key, "screen.proof");
});

test("the screen should not have been refused once open", () => {
  assert.equal(answer("screen.proof").key, "screen.proof");
});

test("the lore opens without being refused", () => {
  assert.equal(answer("lore.proof").key, "lore.proof");
});

test("no refusal for the hard gate after a clear", () => {
  assert.equal(answer("raid.proof.hard").key, "raid.proof.hard");
});

// WARDEN_KEY belongs to the test above; here it names nothing.
test("the warden is refused without its key", () => {
  assert.equal(answer(WARDEN_KEY).access, "closed");
});

// A skipped test proves nothing.
test("the lore is refused without its key", { skip: true }, () => {
  assert.equal(answer("lore.proof").access, "closed");
});

// Nor when its options are named elsewhere.
const LATER = { skip: true };
test("the lore is refused without its key, later", LATER, () => {
  assert.equal(answer("lore.proof").access, "closed");
});

// Nor does a test in a skipped suite.
describe.skip("the hard gate", () => {
  test("is refused without the hard key", () => {
    assert.equal(answer("raid.proof.hard").access, "closed");
  });
});
