# Ascendia guide

`AscendiaGuide.plugin.js` is the guide, The Ascent (design.md › The Ascent: de gids als ruggengraat).
It loads after Ascendia's core (`dependsOn: ["Ascendia"]`), and not without it. For now it holds the
step engine; the Ascensions, tiles and Trails come with R0-015.

| Part | What it does |
| --- | --- |
| `Steps.AscendiaGuide.js` | The step engine: checks every step at the start, measures a step from the account when asked, remembers the steps that were met, and shows the Climb in `::asc info`. |
| `StepTypes.AscendiaGuide.js` | A helper, not a part: the thirteen step types, with their parameters and how each is measured. |
| `Flags.AscendiaGuide.js` | Flags: set once, never cleared. `::asc flag <name>` sets one for tests. |
| `Startup.AscendiaGuide.js` | A helper, not a part: stops the start with a readable message. The guide loads no file of the core, so it has its own. |

Like every Ascendia part, it talks to the core and to other parts through custom events only.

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

`::asc flag <name>` sets a flag for tests: one a step reads, or one a part named. `::asc info` shows
every step of the Climb the account is on (the Ascension after the last completed one) with its stand
and target, such as `asc1.kills: 3/10`, and `, met` for a step that was met; then the flags that are
set. Once every Climb is completed it says so.

## Player data

`ascendia-steps:met`: the ids of the steps that were met, starting at `[]`. `ascendia-steps:flags`: the
flags that are set, starting at `[]`. Both follow TSPS's rules (server/AGENTS.md, rule 14): each is
declared once in a `*_ATTRIBUTE` constant and saved with `api.persistAttribute`.
