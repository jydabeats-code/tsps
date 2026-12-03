# Ascendia core

`Ascendia.plugin.js` is Ascendia's one entry point. Its `register` only attaches the parts in
this folder, one line each:

| Part | What it does |
| --- | --- |
| `DesignData.Ascendia.js` | Reads `../data/design/` at startup and checks it: unique ids, every reference resolves, every step type is known, every key is opened by the Ascension it names, every item block lies on the grid. Logs the counts of keys, Ascensions and steps. The names in `lexicon.json` are checked by `scripts/ascendia/checks/check-lexicon.mjs`, not here. |
| `IdBlocks.Ascendia.js` | Once every plugin has loaded, checks the custom ids against the id blocks. |
| `Command.Ascendia.js` | `::asc` for owners, never on production. Every use is logged. |
| `Startup.Ascendia.js` | Stops the server with a readable message when the data is wrong. |

A mistake in the design data or the id blocks stops the start: a plugin that throws is only
logged by the loader, and the server would run without Ascendia.

## Turning it on

The plugin exports `enabled: false`. A world turns it on in `data/definitions/world.json`:

```json
"plugins": { "Ascendia": true }
```

## How another part attaches

Every other Ascendia part is a plugin of its own (see `docs/ascendia/design.md` › Beslissingen
for where its `.plugin.js` goes). It never requires a file from this folder; it talks to the core
through custom events, and loads after it with `dependsOn`:

```js
module.exports = {
  name: "VexaBosses",
  dependsOn: ["Ascendia"],
  register(api) {
    require("./vexa/Fight.VexaBosses").register(api);
  },
};
```

### Events

All are synchronous. The emitter passes an object, the listener fills it in, and the emitter reads
it straight after.

| Event | Payload | Who answers |
| --- | --- | --- |
| `ascendia:design` | `{ design }` | The core sets `design` to the checked design data: `{ ascensions, unlocks, content, idBlocks, lexicon }`, one property per file, frozen. Ask when you need it (in your `register` with `dependsOn: ["Ascendia"]`, or later), not at require time. |
| `ascendia:info` | `{ player, lines }` | Every part may push lines; `::asc info` shows them all. |
| `ascendia:subcommands` | `{ player, names }` | A part with an `::asc` subcommand pushes its name; `::asc` lists them. |
| `ascendia:command` | `{ player, sub, args, handled }` | The part whose subcommand `sub` is runs it and sets `handled = true`. `args` are the words after it. The core has already checked the rank (OWNER). |

```js
function askDesign(api) {
  const request = { design: null };
  api.emitCustomEvent("ascendia:design", request);
  return request.design;
}

function reportInfo(request) {
  request.lines.push("Vexa: ready");
}

function runSubcommand(request) {
  if (request.sub !== "vexa") return;
  request.handled = true;
  request.player.sendMessage("...");
}
```

## Id blocks

Item ids come from `../data/design/id-blokken.json`: one block of 100 per task, from 51000. Ids
below 51000 stay TSPS's own. NPCs, objects and models get blocks from `data/id-blokken.json`: the
task with the n-th item block gets the n-th block of every kind. `::asc info` shows the ranges.

A new item, NPC, object or model takes an id only from its task's block. Once every plugin has
loaded, the core checks `custom-items.json` (items and their models, read from the file) and the
cache editor's definitions (items, NPCs, objects). An Ascendia id outside its kind's blocks, or an
id used twice, stops the start. The cache editor itself already skips a definition whose id is
taken, with a warning, so such a row never reaches this check. The check cannot tell whose block an
id is in: that a task uses its own block stays a matter of review. Models the cache editor adds at
server startup come after the check and are not seen.

## Player data

The core stores nothing per player. A part that does declares its own attributes with
`api.persistAttribute(KEY, startValue)`, keys kebab-case and namespaced (`ascendia-vexa:kills`).
