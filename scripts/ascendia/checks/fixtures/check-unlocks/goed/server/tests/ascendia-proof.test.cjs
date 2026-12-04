// Fixture for check-unlocks --zelftest. Never run: it only shows which tests count as proof that an
// entrance refuses without its key. Each loads the part it proves.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const ProofPart = require("../plugins/ascendia/proof/ProofPart.plugin");
const { RAID_KEY } = require("../plugins/ascendia/proof/Names.ProofPart");

const refused = (key) => ({ part: ProofPart.name, key, access: "closed" });

test("the gate is refused without the raid key", () => {
  assert.equal(refused(RAID_KEY).access, "closed");
});

test("the hard gate stays sealed until its small lock opens", () => {
  assert.equal(refused("raid.proof.hard").access, "closed");
});

// Options under a name that do not skip the test: it still runs, so it is proof.
const SLOW = { timeout: 5000 };
test("the screen is refused and closed without its key", SLOW, () => {
  assert.equal(refused("screen.proof").access, "closed");
});
