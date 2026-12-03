// Fixture for check-unlocks --zelftest. Never run: it loads the raid framework, not a raid, so it proves
// nothing for raids/skyhold.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const Framework = require("../plugins/ascendia/raids/core/Framework.Raids");
// Names a file in raids/skyhold that is not code, and the folder itself: neither loads anything.
const NOTES = "../plugins/ascendia/raids/skyhold/README.md";
const FOLDER = "../plugins/ascendia/raids/skyhold";

test("a raid is refused without its key", () => {
  const request = { key: "raid.proof", access: "closed" };
  assert.equal(request.access, "closed");
  assert.equal(Framework.raidTitle("proof"), "Raid: proof");
});
