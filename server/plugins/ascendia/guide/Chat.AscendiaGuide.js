/**
 * A helper, not a part: lines that fit the chatbox. The flags and the Ascensions use it for lists
 * that can grow longer than one line.
 */

/** The widest line the chatbox shows whole. */
const CHAT_WIDTH = 80;

/**
 * Entries joined by separator on lines of at most CHAT_WIDTH, each starting with prefix. Names that
 * hold a comma themselves ("Vexa, the Dune Matriarch") read better joined by "; ".
 */
function wrap(prefix, entries, separator = ", ") {
  const lines = [];
  let line = "";
  for (const entry of entries) {
    if (line && prefix.length + line.length + separator.length + entry.length > CHAT_WIDTH) {
      lines.push(prefix + line);
      line = "";
    }
    line = line ? `${line}${separator}${entry}` : entry;
  }
  if (line) lines.push(prefix + line);
  return lines;
}

module.exports = { wrap, CHAT_WIDTH };
