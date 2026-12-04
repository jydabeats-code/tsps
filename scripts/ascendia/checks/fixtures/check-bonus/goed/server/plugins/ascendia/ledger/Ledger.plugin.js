// The Ledger shows the bonus: it never adds it up, caps it or applies it.
const BONUS_EVENT = "ascendia:bonus";

function ask(api, player, kind) {
  const request = { player, kind };
  api.emitCustomEvent(BONUS_EVENT, request);
  return request;
}

function dropRate(api, player) {
  const request = { player, kind: "dropRate" };
  api.emitCustomEvent("ascendia:bonus", request);
  return request.percent;
}

function lines(api, player) {
  const read = ask(api, player, "damage");
  const out = [`Damage bonus: ${read.percent}%`, "Sum: " + read.total + "%", `Drop rate: ${dropRate(api, player)}%`];
  if (read.total > read.cap) out.push(`Capped at ${read.cap}%`);
  for (const each of read.sources) out.push(`${each.name}: ${each.percent}%`);
  read.sources.forEach((each) => out.push(each.name));
  const { percent } = read;
  out.push(`Now ${percent.toFixed(0)}%`);
  const view = { cap: 0 };
  view.cap = read.cap;
  const best = Math.max(...read.sources.map((each) => each.percent));
  out.push(read.percent + "% in all", `Best source: ${best}%`, `Cap: ${view.cap}%`);
  return out;
}

/** Another percent: how far a player is through the Ledger's pages. Not a bonus. */
function progress(done, all) {
  const percent = Math.floor((done * 100) / all);
  return Math.min(percent + 1, 100);
}

module.exports = {
  name: "Ledger",
  dependsOn: ["Ascendia"],
  register(api) {
    api.onCustomEvent("ledger:lines", ({ player, out }) => out.push(...lines(api, player), progress(1, 3)));
  },
};
