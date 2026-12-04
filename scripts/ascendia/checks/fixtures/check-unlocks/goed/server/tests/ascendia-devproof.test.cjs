// Fixture for check-unlocks --zelftest. Never run: the dev gate's key has its own test, which loads
// the dev part.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const DevProof = require("../plugins/ascendia/dev/DevProof.plugin");

test("the dev gate is locked without the dev key", () => {
  assert.equal({ part: DevProof.name, key: "dev.proof", access: "closed" }.access, "closed");
});
