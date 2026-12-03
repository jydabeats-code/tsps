// Fixture for check-unlocks --zelftest: a folder below the part, with a GATE of its own. The part's
// entrance for its own GATE does not cover this one: a gate is known by its name, not by its constant.
const GATE = "Proof annex gate";

function registerAnnex(api) {
  // Rule 2: no entrance names the annex gate.
  api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
}

module.exports = { registerAnnex };
