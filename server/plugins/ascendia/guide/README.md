# Ascendia guide

`AscendiaGuide.plugin.js` is the guide, The Ascent (design.md › The Ascent: de gids als ruggengraat).
It loads after Ascendia's core (`dependsOn: ["Ascendia"]`), and not without it. It holds the step
engine, the ten Ascensions with their Climbs, the tiles and Trails that content registers, and the
screen that shows them all. See [The screen](#the-screen).

| Part | What it does |
| --- | --- |
| `Steps.AscendiaGuide.js` | The step engine: checks every step at the start, measures a step from the account when asked, remembers the steps that were met, and shows the Climb in `::asc info`. |
| `StepTypes.AscendiaGuide.js` | A helper, not a part: the thirteen step types, with their parameters and how each is measured. |
| `Flags.AscendiaGuide.js` | Flags: set once, never cleared in the game. `::asc flag <name>` sets one for tests. |
| `Ascensions.AscendiaGuide.js` | The ten Ascensions: completes the next one through the register once its Climb is met, and tells the player. See [Ascensions](#ascensions). |
| `Tiles.AscendiaGuide.js` | The tiles content registers (`registerTile`), and their state per player. See [Tiles](#tiles). |
| `Trails.AscendiaGuide.js` | The Trails content registers (`registerTrail`), and whether each is complete. See [Trails](#trails). |
| `Screen.AscendiaGuide.js` | The screen, The Ascent: opens it with `::guide` and `ascendia:open-guide`, and adds `::asc guide demo`. See [The screen](#the-screen). |
| `Layout.AscendiaGuide.js` | A helper, not a part: the screen's widget group, group 31000. |
| `Widgets.AscendiaGuide.js` | A helper, not a part: the defaults every widget of a screen outside the cache needs. |
| `Panel.AscendiaGuide.js` | A helper, not a part: the rows, the lists and the panel texts the screen shows. |
| `Ask.AscendiaGuide.js` | A helper, not a part: the questions the parts ask the core and the step engine, each through its event. |
| `Chat.AscendiaGuide.js` | A helper, not a part: breaks a list into lines that fit the chatbox. |
| `Startup.AscendiaGuide.js` | A helper, not a part: stops the start with a readable message. The guide loads no file of the core, so it has its own. |

Like every Ascendia part, it talks to the core and to other parts through custom events only. The
order in `AscendiaGuide.plugin.js` counts: the Ascensions look after the step engine and the flags
have done their part of the same event.

## Ascensions

The ten Ascensions come from `ascensions.json`, each with its Climb and the keys it opens. When every
step of the next Climb was met, the guide reports that Ascension to the register
(`ascendia:complete-ascension`). The register saves it and its keys are open; the guide keeps no number
of its own. The player is told:

```
Ascension I: First Light is completed.
Now open: The teleport network; Slayer: the Field list; Forging: the second tier
Now open: Collection logs
```

The names are the keys' `naam_en`, joined by `; ` because some hold a comma themselves (`Vexa, the
Dune Matriarch`), on lines that fit the chatbox.

**In order.** The step engine keeps progress on every Climb, a later one too: a step met stays met.
But only the next Ascension completes. Once it does, the guide looks at the one after it, so an
account that met Climb II before Climb I completes both, one after the other, when it meets the last
step of Climb I.

**Never taken back.** What the register says is completed, is completed. The guide never asks for
less, and its view reads completed from the register, not from the steps: a Climb that gets a step the
account has not met, as after an update, leaves the Ascension completed (design.md › De regels van
vergrendelen, rule 11).

**When it looks.** Whenever a step of a Climb may have been met, after the step engine looked:

| When | Event |
| --- | --- |
| A player logs in | TSPS's login hook |
| An `::asc` command | `ascendia:command` |
| A counter goes up, a stand is set | `ascendia:count`, `ascendia:stand` |
| A flag is set | `ascendia:flag` |
| An NPC dies | TSPS's NPC death hook, for the killer |
| The equipment changes | `equipment:changed` |
| Experience is gained, and the next Climb has a `skill_level` or `path_complete` step | TSPS's experience hook: a level past 99 (Slayer 110) gives no level-up, so it is experience, not levels |
| A part says its own stand rose | `ascendia:progress` |

An item coming in is no moment: no Climb may ask for an item (`verboden_op_climb`). Which Ascension
is next, the guide asks the register one key at a time (`ascendia:has-unlock` for the first key each
Ascension opens): an Ascension is completed exactly when its keys are open, and that is far less work
than asking for every open key at every kill and every experience drop.

A part that keeps the stand of a step (`ascendia:step-current`: a wave, an attunement level, a worn
set) sends `ascendia:progress` when that stand rises, so a Climb it completes is completed at once and
not at the next kill.

## Tiles

Every part of the server is a tile in The Ascent (design.md › Wat de speler ziet). A part registers
its tiles in its own `register`, with `dependsOn: ["AscendiaGuide"]`, through the event
`ascendia:register-tile`: that is `registerTile`. Once every plugin has loaded, registering is closed.

Without that `dependsOn` a part may load before the guide: its event then reaches no one, nothing
stops, and its key shows 'coming soon'. So a part checks `registered` on its request, as the example
under [Trails](#trails) does.

| Field | What it is |
| --- | --- |
| `id` | The tile's own id: lowercase words joined by dots, such as `raid.skyhold`. |
| `key` | The key of `unlocks.json` the tile belongs to. A tile with a key is named as its key (`naam_en`). |
| `alwaysOpen` | `true` for a tile without a key (design.md › Wat altijd open is). A tile has a `key` or is `alwaysOpen`, never both. |
| `name` | Only for an always-open tile: the name the player sees. |
| `description` | What it is, for the player. |
| `reward` | What it gives, for the player. |
| `destination` | Where the guide takes the player: `{ x, y, level }`, whole numbers; `level` 0 when left out. |
| `trail` | Optional: the id of the Trail that goes with it. |

A key has one tile at most. A small lock has no tile of its own: it is shown on the tile of the key it
belongs to. A key without a tile shows 'coming soon'. A mistake stops the start: an unknown key, a
small lock, a second tile for a key, an id used twice, a field missing or one a tile does not have,
and, once every plugin has loaded, a Trail no part registered.

**The state, per player**, from the register:

| State | When | What the guide gives |
| --- | --- | --- |
| `open` | The key is open, or the tile is always open | The tile |
| `almost` | The key opens with the Ascension the player climbs now (the next one) | The tile, and `missing`: the steps of that Climb not met yet, `{ id, text }` |
| `locked` | The key opens with a later Ascension | The tile, and `ascension`: the one that opens it |
| `soon` | No part made a tile for the key yet | The key's name and Ascension; no tile, so `id` is null |

## Trails

A Trail is a series of steps around one system that a player may follow or leave, under one Ascension
(design.md › De onderdelen). No Climb needs one. A part registers its Trails like its tiles, through
`ascendia:register-trail`: that is `registerTrail`.

| Field | What it is |
| --- | --- |
| `id` | The Trail's own id: lowercase words joined by dots. |
| `name` | The name the player sees. |
| `ascension` | The number of the Ascension it hangs under. |
| `steps` | One step or more, each a step as the step engine knows them, with an `id` of its own and `tekst_en`, the text the player sees. |

The steps go to the step engine through `ascendia:steps`, so the engine checks them at the start and
remembers each one met. A Trail is complete once every step was met. A `path_complete` step that
names it reads that, so a Trail may build on another; a Trail that reaches itself that way, or names a
Trail no part registered, stops the start. A mistake in one Trail stops the start when it is
registered.

```js
const FORGING_TRAIL = {
  id: "forging.first",
  name: "The Anvil",
  ascension: 1,
  steps: [{ id: "forging.first.five", type: "counter", teller: "forge.total", aantal: 5, tekst_en: "Forge five items" }],
};

const FORGING_TILE = {
  id: "forging",
  alwaysOpen: true,
  name: "Forging",
  description: "...",
  reward: "...",
  destination: { x: 0, y: 0 },
  trail: "forging.first",
};

// In the part's register, with dependsOn: ["Ascendia", "AscendiaGuide"].
function registerGuide(api) {
  for (const [event, field, value] of [["ascendia:register-trail", "trail", FORGING_TRAIL], ["ascendia:register-tile", "tile", FORGING_TILE]]) {
    const request = { [field]: value };
    api.emitCustomEvent(event, request);
    // A mistake has stopped the start already; no answer at all means the guide is not loaded yet.
    if (request.registered !== true && !request.error) console.error(`[ascendia] ${value.id}: no guide answered ${event}; is AscendiaGuide in dependsOn?`);
  }
}

function guideOf(api, player) {
  const request = { player };
  api.emitCustomEvent("ascendia:guide", request);
  return request; // request.ascensions, request.tiles, request.trails
}
```

## The screen

The Ascent on the screen (design.md › Client en gemak › The Ascent op het scherm) is a custom
interface, group 31000, that the server registers with `api.registerCustomInterface`; the client
draws it with its shared runtime, unchanged (server/docs/agents/interfaces.md). TSPS's own custom
interfaces use 30003 to 30111.

| Where | What the player sees |
| --- | --- |
| Left | Every Ascension of `ascensions.json`, each with its state under its name (`Completed`, `Climbing`, `Locked`), and `Always open` for the tiles without a seal. The column has room for ten Ascensions; with more, the start stops and says so, until the column gets more room. |
| Middle | A search box, then what the chosen Ascension opens (every key of `unlocks.json` for it, in its order, with its tile or as 'coming soon'), then its Climb. Each row has its state under its name: `Open`, `Almost open`, `Locked`, `Coming soon`, or a step's progress (`4/10`, `Done`). |
| Right | The chosen tile or step: its name, its state, and four sections that scroll: About, Requirements, Progress and Reward. |

What the right side says, per state (design.md › Wat de speler ziet):

| State | Requirements | Progress |
| --- | --- | --- |
| Open | The Ascension it opened with, and each small lock under it that is still closed while the lock above it is open, as the lock message words it | The Trail of the tile, with its next step; or nothing to track |
| Almost open | The Ascension that opens it, and every step of that Climb still missing | How many steps of the Climb are done |
| Locked | The Ascension that opens it | The Ascension the player is on |
| Coming soon | The Ascension that opens it | As for its Ascension |
| A step | The step | `current/target`, or done |

The client switches the Ascensions, filters the list and fills the panel itself, from rows the server
sends once at every open. The screen saves nothing per player: every open asks `ascendia:guide` anew.
While it is open it does not update; opening it again shows the new state. The rows go out in up to ten
parts of 40,000 bytes, as one widget text packet holds 64 KB; sixty tiles with long texts fit.

**Opening it**, each time on the right Ascension and tile:

| How | Where it opens |
| --- | --- |
| `::guide` (every player) | On the Ascension the player climbs, at the first step of its Climb still missing. With every Ascension completed, on the last one. |
| 'Open The Ascent' in the lock message | On the tile of the sealed key, whatever its state; a small lock opens the tile of the key it belongs to. |
| `ascendia:open-guide` without a key | As `::guide` does. Warden Elyra (R0-019) opens it this way. |

The list does not scroll to the chosen row and does not light it up: the runtime has no way for the
server to choose a row. The right side shows the chosen tile or step from the start.

```js
// Warden Elyra, in her own part: opening the guide is one event.
function talkToElyra(api, player) {
  const request = { player, key: null, opened: false };
  api.emitCustomEvent("ascendia:open-guide", request);
  return request.opened;
}
```

**Demo tiles.** Until content registers tiles, nearly every key is 'coming soon'. `::asc guide demo`
(owners, never on production) turns demo tiles on or off for that player: the first key without a tile
in every Ascension shows a demo tile, in the state the player's Ascensions give it, and one demo tile is
always open. Only that player sees them, and only until they log out; nothing is registered or saved.

## Steps

A step is an object from the design data: a Climb step in `ascensions.json`, or a small lock's
requirement (`vereist`) in `unlocks.json`. It has a `type`, the parameters of that type, and may have
`id`, `tekst` and `tekst_en`. Any other field is a mistake, so a typo in a parameter stops the start.

**Current and target.** The engine measures a step from the account each time it is asked: `current`
is how far the account is, `target` what the step asks. A step is met when `current` reaches `target`.
Only 'met' is saved, so what an account did before a step existed counts at once (design.md › De regels
van vergrendelen, rule 10).

**Met stays met.** A step met under an id is saved in `ascendia-steps:met`, so a stand that falls
afterwards takes nothing back: a counter set lower for a test, a set taken off. The ids are the Climb
steps' ids, the small locks' ids (for their requirements) and the ids of the steps parts name. A step
without an id, or with one no part named, is measured and not saved. Under an id the engine measures
only the step known under it: a question with another step under that id, or with another requirement
under a small lock's id, is refused, so a mistake in a part cannot save a step as met.

The engine looks at the steps that are not met yet whenever a stand may have reached them, so a stand
that rises and falls before anyone asks still counts:

| When | Which steps |
| --- | --- |
| A player logs in | every step |
| At every `::asc` command (the test tools) | every step |
| A counter goes up (`ascendia:count`, after the counters took it) | the steps that read counters |
| An NPC dies (the core counts `kills.total` then, without `ascendia:count`) | the steps that read counters, for the killer |
| The equipment changes (`equipment:changed`) | `own_set`: a set worn once counts |
| An item comes into the inventory (`inventory:acquired`) | `own_item`: an item held once counts |

A stand (`ascendia:stand`) needs no look: a step reads its highest, which never falls, not even with
`::asc counter`. The core's `::asc` subcommands (`counter`, `set`, `reset`) have run when the engine looks. A later
part's own subcommand runs after the engine's look; what it set is seen at the next `::asc` command,
the next login, or when anyone asks. So a test that sets a stand and sets it back still counts.

A part that answers `ascendia:step-current` gives a stand that does not fall: the highest wave ever,
the highest attunement level ever. `own_set` is the one exception: it answers whether a full set is
worn now, and the engine looks whenever the equipment changes.

### The thirteen types

Parameters in Dutch, as the design data writes them. `een_van` is a list of names instead of one name.
For `boss_kill`, `skill_level` and `raid_clear` the engine then takes the one that went furthest, never
the sum. For `npc_kill` and `own_set` the part that answers gets the whole step, list included, and
must answer the same way.

| Type | Parameters | current / target | Where the stand comes from |
| --- | --- | --- | --- |
| `boss_kill` | `boss` or `een_van`, `aantal` | kills on the boss / `aantal` | the counter `boss.<key>` |
| `npc_kill` | `npc` or `een_van` (NPC names), `aantal` | kills / `aantal` | the part that counts them, through `ascendia:step-current` |
| `skill_level` | `skill` or `een_van`, `level` | the level / `level` | the experience; past 99 a virtual level (assumption A4) |
| `own_item` | `item` (the item's name), `aantal` | how many / `aantal` | the player's inventory, equipment and bank |
| `own_set` | `set` or `een_van` (gear keys) | 1 while a full set is worn / 1 | the gear part, through `ascendia:step-current` |
| `log_complete` | `log` (one page of the collection log) | 1 when the page is full / 1 | the collection log part, through `ascendia:step-current` |
| `raid_clear` | `raid` or `een_van`, `stand` (optional), `aantal` | clears on that mode, or on every mode added up / `aantal` | the counters `raid.<key>.<stand>` |
| `minigame_wave` | `minigame`, `golf` | the highest wave / `golf` | the minigame's part, through `ascendia:step-current` |
| `mastery_level` | `level` | the highest attunement level of one weapon / `level` | the attunement part, through `ascendia:step-current` |
| `slayer_streak` | `aantal` | the highest streak ever reached / `aantal` | the stand `slayer.streak`, its highest |
| `counter` | `teller`, `aantal` | the counter, or a stand's highest / `aantal` | the counters |
| `path_complete` | `trail` (a Trail's id) | 1 when the Trail is complete / 1 | the Trails, through `ascendia:step-current` |
| `flag` | `vlag` (lowercase words joined by hyphens) | 1 when set / 1 | the flags, `ascendia-steps:flags` |

`aantal`, `level` and `golf` are whole numbers above 0. The names a step gives are checked against the
design data: bosses and Echo Lords, raids and their modes, minigames, gear sets (the gear ladder and
special gear) and skills. NPC names, item names, collection log pages and Trails are not checked.

**A type another part keeps.** `npc_kill`, `own_set`, `log_complete`, `minigame_wave`,
`mastery_level` and `path_complete` read a stand that another part keeps. Until a part answers, such a
step stays at 0 (`reported` is false), and `::asc info` says so. It counts only what a part answers:
a whole number of 0 or more. Another answer counts as 0 and is logged.

### The start

At the start the engine checks every Climb step and every small lock's requirement. Once every plugin
has loaded it asks `ascendia:steps` and checks every step a part names too. A step that is not valid
stops the start with a readable message: an unknown type, a missing parameter, a parameter of the wrong
kind, one the type does not have, a name the design data lacks, a part's step without an id, or an id
used twice (Climb steps, small locks and parts' steps share one set of ids). The counters a part's steps
read are named to the counters (`ascendia:counter-names`), so a counter not on the list stops the start
there.

## Events

All are synchronous. The emitter passes an object, the listener fills it in, and the emitter reads it
straight after.

| Event | Payload | Who answers |
| --- | --- | --- |
| `ascendia:step-state` | `{ player, step }` | The engine sets `current`, `target` and `met`, and `reported`: false while no part answered for a type another part keeps. A step that is not valid, one with the id of another step, or no player, sets `met = false` and `error`. |
| `ascendia:step-met` | `{ player, lock, step, met }` | The engine sets `met = true` when `step` was ever met. The register asks it for a small lock's requirement (`lock` the small lock's id); the lock message asks it for a Climb step, with `lock: null`. A requirement that is not the small lock's own, or a step with the id of another step, sets `error` and leaves `met` alone. |
| `ascendia:step-current` | `{ player, step, current }` | Asked by the engine. The part that keeps the stand of `step` sets `current` to a whole number of 0 or more; another part leaves it alone. |
| `ascendia:steps` | `{ steps }` | Asked once every plugin has loaded. A part pushes every step it asks about, each with an `id` of its own. A mistake in one stops the start. |
| `ascendia:flag` | `{ player, flag }` | The flags set the flag and `set = true` (`already = true` when it was set). A flag no step reads and no part named, or no player, sets `error`. |
| `ascendia:flag-names` | `{ names }` | Asked once every plugin has loaded. A part pushes every flag it sets that no step reads. |
| `ascendia:progress` | `{ player }` | Sent by a part whose own stand rose (`ascendia:step-current`). The step engine looks at every step, then the Ascensions complete what is complete. |
| `ascendia:register-tile` | `{ tile }` | `registerTile`: sent by a part in its own `register`. The tiles set `registered = true`, or `error`; a mistake stops the start. After every plugin has loaded it is refused with `error`. |
| `ascendia:register-trail` | `{ trail }` | `registerTrail`: the same, for a Trail. |
| `ascendia:open-guide` | `{ player, key, opened }` | The screen opens The Ascent for the player on the tile of `key` (a key or a small lock), or without a key as `::guide` does, and sets `opened = true`. The lock message sends it for 'Open The Ascent'. An unknown key opens as `::guide` does and is logged. No player sets `error`. |
| `ascendia:guide` | `{ player }` | The guide as the player sees it, all frozen. `ascensions`: the ten, each `{ number, numeral, name, state, opens, steps }`, `state` `"completed"`, `"climbing"` or `"locked"`. `tiles`: every always-open tile, then every key of `unlocks.json` in its order, each `{ id, key, ascension, state, name, description, reward, destination, trail, missing }`. `trails`: each `{ id, name, ascension, complete, steps }`. A step is `{ id, text, current, target, met, reported }`. No player sets `error`. |

```js
const TRAIL_STEPS = [
  { id: "trail.forging.1", type: "counter", teller: "forge.total", aantal: 5, tekst_en: "Forge five items" },
];

function nameSteps(request) {
  request.steps.push(...TRAIL_STEPS);
}

function stateOf(api, player, step) {
  const request = { player, step };
  api.emitCustomEvent("ascendia:step-state", request);
  return request; // request.current, request.target, request.met
}

// Bastion Watch keeps the highest wave of each of its minigames.
function answerWave(request) {
  if (request.step.type !== "minigame_wave" || !request.step.minigame.startsWith("bastion.")) return;
  request.current = highestWave(request.player, request.step.minigame);
}

function chooseMode(api, player) {
  api.emitCustomEvent("ascendia:flag", { player, flag: "mode-chosen" });
}
```

## Commands

`::guide` opens The Ascent, for every player (see [The screen](#the-screen)). `::asc guide demo` turns
the demo tiles on or off for the owner who types it.

`::asc flag <name>` sets a flag for tests: one a step reads, or one a part named. `::asc info` shows
every step of the Climb the account is on (the Ascension after the last completed one) with its stand
and target, such as `asc1.kills: 3/10`, and `, met` for a step that was met; then the flags that are
set, and how many tiles and Trails there are, such as `Tiles: 4 (51 keys coming soon). Trails: 1.`
Once every Climb is completed it says so.

The core's `::asc reset` also clears the steps that were met and the flags, so a Climb can be tested
again; the counters stay, as the core leaves them. Without that, the saved steps would complete
Ascension I again at the next look.

`::asc set <n>` leaves the met steps alone. Set an account below what its saved steps reach, and the
guide completes the Ascensions after `n` again at once, each with its message: a met step stays met.
For an exact stand, use `::asc reset` first and then `::asc set <n>`.

## Player data

`ascendia-steps:met`: the ids of the steps that were met, starting at `[]`. `ascendia-steps:flags`: the
flags that are set, starting at `[]`. Both follow TSPS's rules (server/AGENTS.md, rule 14): each is
declared once in a `*_ATTRIBUTE` constant and saved with `api.persistAttribute`.

The Ascensions, tiles, Trails and the screen save nothing of their own; the demo tiles live in memory
until the player logs out. A completed Ascension is the register's
`ascendia-unlocks:ascension` (core/README.md › Player data); whether a tile is open and a Trail
complete is derived from the register and the met steps each time.
