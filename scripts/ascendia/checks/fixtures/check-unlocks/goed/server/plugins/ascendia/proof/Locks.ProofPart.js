// Fixture for check-unlocks --zelftest: a guard exported as exports.name = function.
exports.mayOpen = function (api, player) {
  const request = { player, key: "screen.proof", allowed: false };
  api.emitCustomEvent("ascendia:guard", request);
  return request.allowed;
};
