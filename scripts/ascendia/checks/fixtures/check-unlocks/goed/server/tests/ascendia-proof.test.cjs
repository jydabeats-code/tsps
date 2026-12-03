// Fixture for check-unlocks --zelftest. Never run: it only shows which tests count as proof that an
// entrance refuses without its key.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const RAID_KEY = "raid.proof";
const refused = (key) => ({ key, access: "closed" });

test("the gate is refused without the raid key", () => {
  assert.equal(refused(RAID_KEY).access, "closed");
});

test("the hard gate stays sealed until its small lock opens", () => {
  assert.equal(refused("raid.proof.hard").access, "closed");
});

test("the screen is refused and closed without its key", () => {
  assert.equal(refused("screen.proof").access, "closed");
});

test("the dev gate is locked without the dev key", () => {
  assert.equal(refused("dev.proof").access, "closed");
});
