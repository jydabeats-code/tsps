// A temporary source: the Wheel of Stars hands its roll to the bonus function.
function spin(api, player, damage, dropRate, minutes) {
  const request = { player, id: "wheel.stars", name: "Wheel of Stars", amounts: { damage, dropRate }, minutes: minutes * 2 };
  api.emitCustomEvent("ascendia:bonus-temporary", request);
  return request.added === true;
}

module.exports = {
  name: "WheelOfStars",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("wheel:spin", ({ player }) => spin(api, player, 100, 200, 15));
  },
};
