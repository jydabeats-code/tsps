// Fixture for check-unlocks --zelftest: the framework every raid builds on. A test that loads it proves
// nothing for a raid in the folder next to it.
function raidTitle(raid) {
  return `Raid: ${raid}`;
}

module.exports = { raidTitle };
