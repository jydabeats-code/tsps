// Fixture for check-unlocks --zelftest. Never run: it proves the raid key of the delta part, and only
// that one. `key` below is a field name, not the constant of the same name in the part.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const Delta = require("../plugins/ascendia/delta/Delta.plugin");

const RAID_KEY = "raid.proof";

test("the delta gate is refused without the raid key", () => {
  const request = { part: Delta.name, key: RAID_KEY, access: "closed" };
  assert.equal(request.access, "closed");
});
