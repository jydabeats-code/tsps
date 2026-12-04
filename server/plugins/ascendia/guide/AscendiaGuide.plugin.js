/**
 * The guide, The Ascent (design.md › The Ascent: de gids als ruggengraat). For now its step engine:
 * how far an account is on every step, and which steps it ever met. README.md says how other parts
 * use it. Loads after Ascendia's core, and not without it.
 */
module.exports = {
  name: "AscendiaGuide",
  description: "Ascendia's guide, The Ascent: the step engine that measures every step of every Climb from the account, remembers the steps that were met, sets flags and adds ::asc flag for owners.",
  dependsOn: ["Ascendia"],
  register(api) {
    require("./Steps.AscendiaGuide").register(api);
    require("./Flags.AscendiaGuide").register(api);
  },
};
