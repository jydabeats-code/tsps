// Halos that cap and add up bonus themselves.
const BONUS_EVENT = "ascendia:bonus";

function ownCap(design) {
  return design.content.bonusplafond_procent;
}

function ask(api, player, kind) {
  const request = { player, kind };
  api.emitCustomEvent(BONUS_EVENT, request);
  return request;
}

function damageOf(api, player) {
  const request = { player, kind: "damage" };
  api.emitCustomEvent("ascendia:bonus", request);
  return request.percent;
}

function withHalo(api, player) {
  const read = ask(api, player, "damage");
  const capped = Math.min(read.total, 2000);
  const boosted = read.percent + 50;
  const { percent, sources } = read;
  const doubled = percent * 2;
  const summed = sources.reduce((sum, each) => sum + each.percent, 0);
  let total = 0;
  for (const each of read.sources) total += each.percent;
  const multiplier = 1 + damageOf(api, player) / 100;
  const left = ask(api, player, "dropRate").cap - read.total;
  const floor = Math.max(0, percent);
  const text = `${read.percent * 2}%`;
  return [capped, boosted, doubled, summed, total, multiplier, left, floor, text, ownCap];
}

module.exports = {
  name: "Halos",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("halos:wear", ({ player }) => withHalo(api, player));
  },
};
