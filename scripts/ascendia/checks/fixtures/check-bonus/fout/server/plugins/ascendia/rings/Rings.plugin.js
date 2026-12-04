// Rings that add up and cap bonus by roundabout ways.
function ask(api, player, kind) {
  const request = { player, kind };
  api.emitCustomEvent?.("ascendia:bonus", request);
  return request;
}

function allSources(api) {
  const all = { sources: [] };
  api.emitCustomEvent("ascendia:bonus-sources", all);
  return all.sources;
}

function roundabout(api, player) {
  const read = ask(api, player, "damage");
  const fallback = 1 + (read.percent ?? 0) / 100;
  const converted = Number(read.percent) / 100;
  const mapped = read.sources.map((each) => each.percent).reduce((a, b) => a + b, 0);
  const spread = [...read.sources].reduce((a, b) => a + b.percent, 0);
  const list = read.sources.filter((each) => each.percent > 0);
  const filtered = list.reduce((a, b) => a + b.percent, 0);
  let total = read.total;
  const kept = total > read.cap ? read.cap : total;
  if (total > read.cap) total = read.cap;
  return [fallback, converted, mapped, spread, filtered, kept, total, allSources(api)];
}

module.exports = {
  name: "Rings",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("rings:wear", ({ player }) => roundabout(api, player));
  },
};
