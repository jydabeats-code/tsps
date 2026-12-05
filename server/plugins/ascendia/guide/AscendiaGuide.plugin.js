/**
 * The guide, The Ascent (design.md › The Ascent: de gids als ruggengraat): the step engine, the ten
 * Ascensions and their Climbs, the tiles and the Trails, and the screen that shows them. README.md
 * says how other parts use it. Loads after Ascendia's core, and not without it.
 *
 * The order counts: the Ascensions look whether a Climb is complete after the step engine and the
 * flags have done their part of the same event, and the tiles check the Trails they name.
 */
module.exports = {
  name: "AscendiaGuide",
  description:
    "Ascendia's guide, The Ascent: measures every step from the account, completes the ten Ascensions in order through the register, keeps the tiles and Trails content registers, shows them on its own screen (::guide), and adds ::asc flag and ::asc guide demo for owners.",
  dependsOn: ["Ascendia"],
  register(api) {
    require("./Steps.AscendiaGuide").register(api);
    require("./Flags.AscendiaGuide").register(api);
    require("./Trails.AscendiaGuide").register(api);
    require("./Tiles.AscendiaGuide").register(api);
    require("./Ascensions.AscendiaGuide").register(api);
    require("./Screen.AscendiaGuide").register(api);
  },
};
