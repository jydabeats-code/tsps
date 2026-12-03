// Fixture for check-unlocks --zelftest: a folder below the part, with a GATE of its own. The part's
// entrance for its own GATE does not cover this one, though the folder above is in sight.
const GATE = "Proof annex gate";

function registerAnnex(api) {
  // Rule 2: no entrance names the annex gate.
  api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
}

module.exports = { registerAnnex };
