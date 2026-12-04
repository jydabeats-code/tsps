// Crowns that add up bonus where it looks like text: JavaScript adds from left to right.
function crown(api, player, extra) {
  const read = { player, kind: "damage" };
  api.emitCustomEvent("ascendia:bonus", read);
  const plusFifty = read.percent + 50 + "%";
  const plusExtra = extra + read.percent + "%";
  const parsed = parseInt(read.percent, 10) / 100;
  return [plusFifty, plusExtra, parsed];
}

module.exports = {
  name: "Crowns",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("crowns:wear", ({ player }) => crown(api, player, 5));
  },
};
