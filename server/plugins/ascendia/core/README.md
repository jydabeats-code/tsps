# Ascendia core

`Ascendia.plugin.js` is Ascendia's one entry point. Its `register` only attaches the parts in
this folder, one line each:

| Part | What it does |
| --- | --- |
| `DesignData.Ascendia.js` | Reads `../data/design/` at startup and checks it: unique ids, every reference resolves, every step type is known, every key is opened by the Ascension it names, every item block lies on the grid. Logs the counts of keys, Ascensions and steps. The names in `lexicon.json` are checked by `scripts/ascendia/checks/check-lexicon.mjs`, not here. |
| `IdBlocks.Ascendia.js` | Once every plugin has loaded, checks the custom ids against the id blocks. |
| `Counters.Ascendia.js` | Keeps what each account has done under fixed names, listed in `data/counters.json`. See [Counters](#counters). |
| `Unlocks.Ascendia.js` | The register: says whether an account holds a key, for every entrance. See [Register](#register). |
| `Command.Ascendia.js` | `::asc` for owners, never on production. Every use is logged. |
| `Startup.Ascendia.js` | Stops the server with a readable message when the data is wrong. |
| `Chat.Ascendia.js` | A helper, not a part: breaks `::asc info` lines to fit the chatbox. |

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
| `ascendia:count` | `{ player, counter, by }` | The counters add `by` (a whole number above 0; 1 when left out) and set `counted = true`. An unknown name, a stand or a wrong amount counts nothing: `error` says why, and it is logged. |
| `ascendia:stand` | `{ player, counter, value }` | The counters set the stand to `value` (a whole number of 0 or more) and set `set = true`, or `error`. |
| `ascendia:counters` | `{ player, counters, highest }` | The counters set `counters` to every name on the list with the player's value (0 when never counted) and `highest` to every stand's highest value. Both frozen. |
| `ascendia:counter-names` | `{ names }` | Asked once every plugin has loaded. A part that reports counters pushes every name it uses; one that is not on the list stops the start. |
| `ascendia:has-unlock` | `{ player, key, leader }` | The register sets `access` to `"open"`, `"guest"` or `"closed"`, and `uniqueDrops` to true only when `"open"`. `leader` is optional. An unknown key, or a question without a player, is `"closed"` and sets `error`. |
| `ascendia:unlocks` | `{ player, ascension, keys }` | The register sets `ascension` to the highest completed Ascension (0: none) and `keys` to every open key and small lock, frozen. |
| `ascendia:complete-ascension` | `{ player, number }` | The register sets `completed = true` when `number` is the next Ascension, `already = true` when it was completed before, or `error`. |
| `ascendia:unlock-keys` | `{ keys }` | Asked once every plugin has loaded. A part that asks the register pushes every key it asks about; one that is neither a key nor a small lock stops the start. |
| `ascendia:step-met` | `{ player, lock, step, met }` | Asked by the register. The step engine sets `met = true` when `step`, the requirement of small lock `lock` from `unlocks.json`, was ever met: a set worn once counts, also when it is off by the time the register asks. |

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

## Counters

One list in `data/counters.json` names every counter. Names are lowercase words joined by dots
(`kills.total`, `forge.tier2`). `per_content` makes names from the design data's content keys:
`boss.<key>` for every boss and Echo Lord, `raid.<key>.<stand>` for every raid and mode.

- A **counter** only goes up: content reports it with `ascendia:count`.
- A **stand** can fall (`standen`): content sets it with `ascendia:stand`, and the counters keep
  the highest value it ever reached. `slayer.streak` is the Slayer streak; a `slayer_streak` step
  reads its highest.
- `kills.total` counts itself: every NPC that dies, for the player TSPS names its killer.

The start stops on a name that is not on the list, or not of the kind it is read as:

- one a Climb step or small lock reads: `counter` (its `teller`), `boss_kill` (`boss.<key>`),
  `raid_clear` (`raid.<key>.<stand>`, every mode when the step names none) and `slayer_streak`
  (the stand `slayer.streak`);
- one a part says it reports, through `ascendia:counter-names` once every plugin has loaded.

Only `Counters.Ascendia.js` writes them; every other part reports and reads through the events
above. A new name goes on the list with the task that needs it. `::asc counter <name> <value>`
sets one to exactly that value, for tests; `::asc info` shows every counter that is not 0.

```js
const FORGE_COUNTERS = ["forge.total", "forge.tier2"];

function nameCounters(request) {
  request.names.push(...FORGE_COUNTERS);
}

function reportForge(api, player) {
  api.emitCustomEvent("ascendia:count", { player, counter: "forge.total", by: 1 });
}

function slayerStreak(api, player) {
  const request = { player, counters: null, highest: null };
  api.emitCustomEvent("ascendia:counters", request);
  return request.highest["slayer.streak"];
}
```

## Register

`Unlocks.Ascendia.js` is the one place that says whether an account holds a key. Every entrance
(a teleport, an NPC, a screen, a raid gate) asks it with `ascendia:has-unlock`; no part keeps keys
of its own. It decides from two things only:

- **The completed Ascensions.** It keeps one number per account: the highest Ascension completed.
  They go in order, so 4 means I to IV. A key from `../data/design/unlocks.json` is open when its
  Ascension is completed. No key is saved per player, so a key an update adds to an Ascension the
  account completed is open at once.
- **The small locks.** A small lock is open when the key (or small lock) it belongs to is open and
  the step engine answers `ascendia:step-met` with `met = true` for its requirement. The register
  asks only when someone asks about the lock, so the step engine answers whether the requirement was
  ever met, not whether it is met now. One that opened is remembered, so it stays open when the
  stand falls afterwards. Until a step engine answers, no small lock opens.

**Coming along.** A player without the key may go in with a party leader who has it. The entrance
names the leader; the register then says `"guest"` and `uniqueDrops` is false: a guest gets ordinary
loot, not unique drops. An entrance where coming along is not allowed names no leader.

**Completing an Ascension.** The guide reports it with `ascendia:complete-ascension`; the register
takes only the next one in order and never takes one back.

**Unknown keys.** Once every plugin has loaded, the register asks `ascendia:unlock-keys`: a part
pushes every key it asks about, and one that is neither a key nor a small lock stops the start.
During play an unknown key is closed and logged.

`::asc set <n>` completes Ascension I to n, and none after it, for tests; `::asc reset` completes
none and forgets every small lock; `::asc info` shows the completed Ascensions and every open key.
Counters stay as they are.

```js
const KEYS = ["raid.skyhold", "raid.skyhold.hard"];

function nameKeys(request) {
  request.keys.push(...KEYS);
}

function mayEnter(api, player, leader) {
  const request = { player, key: "raid.skyhold", leader, access: null, uniqueDrops: null };
  api.emitCustomEvent("ascendia:has-unlock", request);
  return request; // request.access: "open", "guest" or "closed"
}
```

## Player data

A part that stores something per player declares its own attributes with
`api.persistAttribute(KEY, startValue)`, keys kebab-case and namespaced (`ascendia-vexa:kills`),
each in one `*_ATTRIBUTE` constant. In the core the counters do: `ascendia-counters:values`
(every counter and stand that is not 0) and `ascendia-counters:highest` (every stand's highest),
both starting at `{}`. The register does too: `ascendia-unlocks:ascension` (the highest completed
Ascension, starting at `0`) and `ascendia-unlocks:small-locks` (the small locks that opened,
starting at `[]`).
