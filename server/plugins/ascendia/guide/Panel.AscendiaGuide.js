/**
 * A helper, not a part: what The Ascent shows, made from the guide as one player sees it (the answer
 * to ascendia:guide). It reads nothing itself and keeps nothing, so the screen can call it at every
 * open.
 *
 * Every tile and every Climb step becomes a row with its state under its name, and a panel: its name,
 * a subtitle with its state, and a body in four sections (design.md › Wat de speler ziet; Client en
 * gemak › The Ascent op het scherm):
 *
 *   About         what it is
 *   Requirements  what it takes: the Ascension that opens it, the steps still missing, the next small lock
 *   Progress      how far the player is: the Climb, or the Trail of an open tile
 *   Reward        what it gives
 *
 * The rows of each Ascension are what it opens (its keys, in the order of unlocks.json), then its
 * Climb; the always-open tiles have a list of their own, after every Ascension.
 */
const { BODY, LINE_HEIGHT } = require("./Layout.AscendiaGuide");

const HEADERS = { opens: "What it opens", climb: "The Climb" };
const SECTION = { about: "About", requirements: "Requirements", progress: "Progress", reward: "Reward" };
const GREEN = "7fdf7f";
const GOLD = "ffd27f";
const RED = "ff7f5f";
const GREY = "9f9080";
const HEADING = "ff981f";

/** A tile's state as the player reads it, and its colour. */
const TILE_STATE = {
  open: ["Open", GREEN],
  almost: ["Almost open", GOLD],
  locked: ["Locked", RED],
  soon: ["Coming soon", GREY],
};
const ALWAYS_OPEN = ["Always open", GREEN];
const ASCENSION_STATE = { completed: ["Completed", GREEN], climbing: ["Climbing", GOLD], locked: ["Locked", RED] };

const EMPTY_PANEL = Object.freeze({
  title: "The Ascent",
  subtitle: "",
  body: "Select a tile or a step to see what it takes.",
});

/** Wider than most letters of the plain font, so the estimate of a body's height errs on the high side. */
const CHARACTER_WIDTH = 6;

const coloured = ([text, colour]) => `<col=${colour}>${text}</col>`;
const label = (ascension) => `Ascension ${ascension.numeral}: ${ascension.name}`;
const sentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);
const visible = (text) => text.replace(/<[^>]+>/g, "");

/** How high a body is in pixels, its lines wrapped at the panel's width: a little more rather than less. */
function heightOf(body) {
  const perLine = Math.max(1, Math.floor(BODY.width / CHARACTER_WIDTH));
  const lines = body.split("<br>").reduce((total, line) => total + Math.max(1, Math.ceil(visible(line).length / perLine)), 0);
  return lines * LINE_HEIGHT + 4;
}

/** A body of four sections, each a heading and its lines. */
function bodyOf(sections) {
  return sections.map(([heading, lines]) => [`<col=${HEADING}>${heading}</col>`, ...lines].join("<br>")).join("<br><br>");
}

function panel(title, subtitle, sections) {
  const body = bodyOf(sections);
  return { title, subtitle, body, bodyHeight: String(heightOf(body)) };
}

/** How far a Climb is, as one line. */
function climbProgress(ascension) {
  const done = ascension.steps.filter((step) => step.met).length;
  return `${done} of ${ascension.steps.length} steps of the Climb done.`;
}

function trailProgress(trail) {
  if (!trail) return ["Nothing to track."];
  if (trail.complete) return [`${trail.name}: complete.`];
  const met = trail.steps.filter((step) => step.met).length;
  const next = trail.steps.find((step) => !step.met);
  return [`${trail.name}: ${met}/${trail.steps.length} steps.`, `Next: ${sentence(next.text)}`];
}

/** For an open key: every small lock under it that is closed while the lock above it is open. */
function nextLocks(key, smallLocks, isOpen) {
  const rootOf = (lock) => {
    const seen = new Set();
    let id = lock.ouder;
    while (smallLocks.has(id) && !seen.has(id)) {
      seen.add(id);
      id = smallLocks.get(id).ouder;
    }
    return id;
  };
  return [...smallLocks.values()]
    .filter((lock) => rootOf(lock) === key)
    .filter((lock) => (lock.ouder === key || isOpen(lock.ouder)) && !isOpen(lock.id))
    .map((lock) => `Next step (${lock.naam_en}): ${sentence(lock.tekst_en)}`);
}

function tilePanel(entry, context) {
  const { byNumber, climbing, trails, smallLocks, isOpen } = context;
  if (entry.key === null) {
    return panel(entry.name, coloured(ALWAYS_OPEN), [
      [SECTION.about, [entry.description]],
      [SECTION.requirements, ["None: it is always open."]],
      [SECTION.progress, trailProgress(trails.get(entry.trail))],
      [SECTION.reward, [entry.reward]],
    ]);
  }
  const ascension = byNumber.get(entry.ascension);
  const opensWith = `Opens with ${label(ascension)}.`;
  const subtitle = coloured(TILE_STATE[entry.state]);
  const waiting = () => {
    if (ascension.state === "climbing") return [climbProgress(ascension)];
    if (ascension.state === "completed") return ["Nothing to track yet."];
    return [`You are on ${label(climbing)}.`];
  };
  switch (entry.state) {
    case "open":
      return panel(entry.name, subtitle, [
        [SECTION.about, [entry.description]],
        [SECTION.requirements, [`Opened with ${label(ascension)}.`, ...nextLocks(entry.key, smallLocks, isOpen)]],
        [SECTION.progress, trailProgress(trails.get(entry.trail))],
        [SECTION.reward, [entry.reward]],
      ]);
    case "almost":
      return panel(entry.name, subtitle, [
        [SECTION.about, [entry.description]],
        [SECTION.requirements, [`${opensWith} Still to do:`, ...entry.missing.map((step) => `- ${step.text}`)]],
        [SECTION.progress, [climbProgress(ascension)]],
        [SECTION.reward, [entry.reward]],
      ]);
    case "locked":
      return panel(entry.name, subtitle, [
        [SECTION.about, [entry.description]],
        [SECTION.requirements, [opensWith]],
        [SECTION.progress, waiting()],
        [SECTION.reward, [entry.reward]],
      ]);
    default:
      return panel(entry.name, subtitle, [
        [SECTION.about, ["Coming soon: nothing is built for this yet."]],
        [SECTION.requirements, [opensWith]],
        [SECTION.progress, waiting()],
        [SECTION.reward, ["Coming soon."]],
      ]);
  }
}

function stepState(step) {
  if (step.met) return coloured(["Done", GREEN]);
  if (!step.reported) return coloured(["Not tracked yet", GREY]);
  return `${step.current}/${step.target}`;
}

function stepPanel(step, ascension, keyNames) {
  const progress = step.met ? "Done." : step.reported ? `${step.current}/${step.target}.` : "Not tracked yet.";
  const opens = ascension.opens.map((key) => keyNames.get(key) ?? key).join("; ");
  return panel(step.text, coloured(step.met ? ["Done", GREEN] : ["To do", GOLD]), [
    [SECTION.about, [`A step of the Climb of ${label(ascension)}. Meet every step to complete it.`]],
    [SECTION.requirements, [sentence(step.text)]],
    [SECTION.progress, [progress]],
    [SECTION.reward, [`${label(ascension)} opens: ${opens}.`]],
  ]);
}

/**
 * The screen for one player. `guide` is the answer to ascendia:guide; `design` gives the names of the
 * keys and the small locks; `isOpen(id)` asks the register about a small lock.
 *
 * Returns the state under each Ascension, every row, each list (row ids and headers), the list of the
 * Ascension the player climbs, and per key the row and the list it is in. `firstMissing` is the row of
 * the first step still missing on that Climb, or null.
 */
function buildScreen(guide, { keyNames, smallLocks, isOpen }) {
  const ascensions = [...guide.ascensions].sort((one, other) => one.number - other.number);
  const byNumber = new Map(ascensions.map((ascension) => [ascension.number, ascension]));
  const climbing = ascensions.find((ascension) => ascension.state === "climbing") ?? null;
  const context = { byNumber, climbing, trails: new Map(guide.trails.map((trail) => [trail.id, trail])), smallLocks, isOpen };
  const rows = [];
  const add = (name, state, rowPanel) => {
    rows.push({ id: rows.length + 1, name, panel: { state, ...rowPanel } });
    return rows.length;
  };
  const tabs = [];
  const rowOfKey = new Map();
  const tabOfKey = new Map();
  let firstMissing = null;
  ascensions.forEach((ascension, index) => {
    const tab = [{ header: HEADERS.opens }];
    for (const entry of guide.tiles.filter((each) => each.key !== null && each.ascension === ascension.number)) {
      const id = add(entry.name, coloured(TILE_STATE[entry.state]), tilePanel(entry, context));
      rowOfKey.set(entry.key, id);
      tabOfKey.set(entry.key, index);
      tab.push(id);
    }
    tab.push({ header: HEADERS.climb });
    for (const step of ascension.steps) {
      const id = add(step.text, stepState(step), stepPanel(step, ascension, keyNames));
      if (ascension === climbing && !step.met && firstMissing === null) firstMissing = id;
      tab.push(id);
    }
    tabs[index] = tab;
  });
  tabs.push(guide.tiles.filter((each) => each.key === null).map((entry) => add(entry.name, coloured(TILE_STATE.open), tilePanel(entry, context))));
  const states = [...ascensions.map((ascension) => coloured(ASCENSION_STATE[ascension.state])), ""];
  const climbingTab = climbing ? ascensions.indexOf(climbing) : ascensions.length - 1;
  return { states, rows, tabs, climbingTab, rowOfKey, tabOfKey, firstMissing };
}

/** The panel when nothing is chosen, with its height. */
function emptyPanel() {
  return { ...EMPTY_PANEL, bodyHeight: String(heightOf(EMPTY_PANEL.body)) };
}

module.exports = { buildScreen, emptyPanel };
