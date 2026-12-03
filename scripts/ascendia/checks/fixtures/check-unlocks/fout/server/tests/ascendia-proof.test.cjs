// Fixture for check-unlocks --zelftest. Never run: it only shows which tests count as proof that an
// entrance refuses without its key.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const RAID_KEY = "raid.proof";
const answer = (key) => ({ key, access: "closed" });

test("the gate is refused without the raid key", () => {
  assert.equal(answer(RAID_KEY).access, "closed");
});

// Names the key, but its title does not say that anything is refused: no proof.
test("the warden talks about the screen", () => {
  assert.equal(answer("screen.proof").key, "screen.proof");
});
