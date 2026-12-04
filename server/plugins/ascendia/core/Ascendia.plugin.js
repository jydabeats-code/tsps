/**
 * Ascendia, a server of its own on top of TSPS. This is its one entry point; README.md says how
 * the other Ascendia parts attach. Off unless the world turns it on (world.json "plugins").
 */
module.exports = {
  name: "Ascendia",
  description: "Ascendia's core: loads and checks the design data at startup, guards the custom id blocks, keeps each account's counters, answers which keys an account holds, refuses every sealed entrance with the lock message, adds up every damage and drop-rate bonus under one cap and adds ::asc for owners.",
  enabled: false,
  register(api) {
    require("./DesignData.Ascendia").register(api);
    require("./IdBlocks.Ascendia").register(api);
    require("./Counters.Ascendia").register(api);
    require("./Unlocks.Ascendia").register(api);
    require("./Guards.Ascendia").register(api);
    require("./Bonus.Ascendia").register(api);
    require("./Command.Ascendia").register(api);
  },
};
