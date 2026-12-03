/**
 * Lines for the chatbox, shared by the core's parts for ::asc info. A helper, not a part: it has no
 * register of its own.
 */

/** The widest line the chatbox shows whole. */
const CHAT_WIDTH = 80;

/** Entries joined by ", " on lines of at most CHAT_WIDTH, each starting with prefix. */
function wrap(prefix, entries) {
  const lines = [];
  let line = "";
  for (const entry of entries) {
    if (line && prefix.length + line.length + 2 + entry.length > CHAT_WIDTH) {
      lines.push(prefix + line);
      line = "";
    }
    line = line ? `${line}, ${entry}` : entry;
  }
  if (line) lines.push(prefix + line);
  return lines;
}

module.exports = { CHAT_WIDTH, wrap };
