/**
 * ::asc, for owners and never on production: Ascendia's own tools. `::asc` lists the subcommands,
 * `::asc info` shows what each part reports. Other parts add lines and subcommands through custom
 * events. Every use is logged.
 *
 *   "ascendia:info"        { player, lines }                 -> push the lines to show
 *   "ascendia:subcommands" { player, names }                 -> push your subcommand names
 *   "ascendia:command"     { player, sub, args, handled }    -> handle yours and set handled = true
 */
const COMMAND = "asc";
const OWN_SUBCOMMANDS = { info: showInfo };

let api;

function showInfo(player) {
  const request = { player, lines: [] };
  api.emitCustomEvent("ascendia:info", request);
  if (!request.lines.length) {
    player.sendMessage("No Ascendia part reports anything.");
    return;
  }
  for (const line of request.lines) player.sendMessage(line);
}

function showSubcommands(player) {
  const request = { player, names: Object.keys(OWN_SUBCOMMANDS) };
  api.emitCustomEvent("ascendia:subcommands", request);
  const names = [...new Set(request.names)].sort();
  player.sendMessage(`::${COMMAND} subcommands: ${names.join(", ")}`);
}

function runAsc({ player, parts }) {
  console.info(`[ascendia] ${player.getUsername()} used ::${parts.join(" ")}`);
  const sub = (parts[1] ?? "").toLowerCase();
  const args = parts.slice(2);
  if (!sub) {
    showSubcommands(player);
    return true;
  }
  if (Object.hasOwn(OWN_SUBCOMMANDS, sub)) {
    OWN_SUBCOMMANDS[sub](player, args);
    return true;
  }
  const request = { player, sub, args, handled: false };
  api.emitCustomEvent("ascendia:command", request);
  if (!request.handled) player.sendMessage(`Unknown subcommand "${sub}". Type ::${COMMAND} to see the subcommands.`);
  return true;
}

function register(pluginApi) {
  if (pluginApi.core.Server.PRODUCTION) return;
  api = pluginApi;
  api.registerCommand(COMMAND, runAsc, api.core.PlayerRights.OWNER, "Ascendia tools: ::asc info shows what each part reports");
}

module.exports = { register };
