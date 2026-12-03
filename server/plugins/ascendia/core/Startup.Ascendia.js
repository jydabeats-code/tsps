/**
 * Stops the server when Ascendia's data is wrong. A throw in a plugin's register is caught and
 * logged by the plugin loader, and the server would start without Ascendia; this stops it instead,
 * with every problem on its own line.
 */

/** Prints the problems under a title and exits with code 1. */
function stopStartup(title, problems) {
  console.error(`[ascendia] ${title}:`);
  for (const problem of problems) console.error(`[ascendia]   - ${problem}`);
  console.error("[ascendia] The server stops here. Fix the data above and start it again.");
  process.exit(1);
}

module.exports = { stopStartup };
