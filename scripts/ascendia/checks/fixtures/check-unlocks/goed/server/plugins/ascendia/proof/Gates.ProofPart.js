// Fixture for check-unlocks --zelftest: a guard as an arrow in an exported object. It takes the key, so
// what a caller hands it is a key place.
module.exports = {
  mayEnter: (api, player, key) => {
    const request = { player, key, allowed: false };
    api.emitCustomEvent("ascendia:guard", request);
    return request.allowed;
  },
};
