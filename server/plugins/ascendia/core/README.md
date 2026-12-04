# Ascendia core

`Ascendia.plugin.js` is Ascendia's one entry point. Its `register` only attaches the parts in
this folder, one line each:

| Part | What it does |
| --- | --- |
| `DesignData.Ascendia.js` | Reads `../data/design/` at startup and checks it: unique ids, every reference resolves, every step type is known, every key is opened by the Ascension it names, every item block lies on the grid. Logs the counts of keys, Ascensions and steps. The names in `lexicon.json` are checked by `scripts/ascendia/checks/check-lexicon.mjs`, not here. |
| `IdBlocks.Ascendia.js` | Once every plugin has loaded, checks the custom ids against the id blocks. |
| `Counters.Ascendia.js` | Keeps what each account has done under fixed names, listed in `data/counters.json`. See [Counters](#counters). |
| `Unlocks.Ascendia.js` | The register: says whether an account holds a key, for every entrance. See [Register](#register). |
| `Guards.Ascendia.js` | One guard per kind of entrance: asks the register and refuses a sealed entrance on the server. See [Guards](#guards). |
| `Bonus.Ascendia.js` | The bonus function: one sum for damage and one for drop rate, with the cap. See [Bonus](#bonus). |
| `Command.Ascendia.js` | `::asc` for owners, never on production. Every use is logged. |
| `Startup.Ascendia.js` | Stops the server with a readable message when the data is wrong. |
| `Chat.Ascendia.js` | A helper, not a part: breaks `::asc info` lines to fit the chatbox. |
| `LockMessage.Ascendia.js` | A helper of the guards, not a part: the lock message a refused player gets. |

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
| `ascendia:step-met` | `{ player, lock, step, met }` | Asked by the register. The step engine sets `met = true` when `step`, the requirement of small lock `lock` from `unlocks.json`, was ever met: a set worn once counts, also when it is off by the time the register asks. The lock message asks it too, with `lock: null` and a Climb step from `ascensions.json` as `step`. |
| `ascendia:entrances` | `{ entrances }` | Asked once every plugin has loaded. A part pushes every entrance it seals: see [Guards](#guards). A mistake in one stops the start; so does a key the register does not know. |
| `ascendia:guard` | `{ player, key, leader }` | The guards set `allowed`, `access` and `uniqueDrops`, for content that decides at its own moment. A refusal has sent the lock message. `leader` is optional; with one, a guest is allowed. An unknown key is refused and sets `error`. |
| `ascendia:open-guide` | `{ player, key, opened }` | Sent when a refused player picks 'Open The Ascent'. The guide opens the tile of `key` and sets `opened = true`; without an answer the player is told the guide is not there yet. |
| `ascendia:bonus-sources` | `{ sources }` | Asked once every plugin has loaded. A part pushes every bonus source it has: `{ id, name, amount(player, kind) }`. Two with one id, or one that is not a source, stops the start. See [Bonus](#bonus). |
| `ascendia:bonus` | `{ player, kind }` | The bonus function sets `percent` (the sum after the cap and the floor of 0%), `total` (the sum as it is), `cap`, and `sources`: every source that gives the player some of this kind, `{ id, name, percent, endsAt }` (`endsAt` null for an announced source), all frozen. `kind` is `"damage"` or `"dropRate"`; another, or no player, sets `error`. The Ledger reads it. |
| `ascendia:bonus-temporary` | `{ player, id, name, amounts, minutes }` | The bonus function adds a temporary source that ends `minutes` from now and sets `added = true`, or `error`. `amounts` is `{ damage, dropRate }`, one of them at least; the same id again replaces it. |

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

## Guards

`Guards.Ascendia.js` keeps every sealed entrance shut (design.md › De regels van vergrendelen, rules
8 and 9). A part names its entrances; on every request the guard of that kind asks the register
(`ascendia:has-unlock`). Without the key it refuses the request on the server before any content
runs, so a refusal changes nothing: no teleport, no item, no currency. A button the client hides is
never the only lock: a forged click or a typed command meets the same guard.

A part names its entrances once every plugin has loaded, in `ascendia:entrances`:

| Kind | Fields | What the guard refuses |
| --- | --- | --- |
| `object` | `name`, `option`?, `key` | An option on an object with that name, before every `onObjectInteraction` handler. Without `option`: every option. |
| `npc` | `name`, `option`?, `key` | An option on an NPC with that name, before every `onNpcInteraction` handler. Without `option`: every option. On `Attack`, or without `option`, also every attack a player makes on it, a spell and auto-retaliate included (TSPS's `onCanAttack`; TSPS says the first line of the lock message). |
| `item` | `name`, `option`?, `key` | A click on an item with that name (TSPS's `onCanUseItem`). Without `option`: also using it on something and a spell on it. On `Wear`, `Wield`, `Equip` or `Hold`, or without `option`, also putting it on from the inventory or the bank (`onCanEquip`); a part that fills a worn slot itself (a preset) asks `ascendia:guard` first. |
| `teleport` | `area`, `key` | Every teleport that asks TSPS's teleport check (`teleport:can-start`) and lands in `area` `{ minX, maxX, minY, maxY, levels? }`: spells, tablets, jewellery, teleport menus and NPC teleports from data. Without `levels`: every level. |
| `screen` | `group`, `key` | Every click in interface group `group`; the screen is closed. Content also asks `ascendia:guard` before it opens the screen. |
| `command` | `command`, `key` | `::command`, before its handler and before the rank check. |

An option matches whatever its case: the object listener passes it lower-cased, an item click
carries the client's text.

```js
// GATE, RAID_AREA and RAID_SCREEN come from the part's own speckaart and data.
function nameEntrances(request) {
  request.entrances.push(
    { kind: "object", name: GATE, option: "Enter", key: "raid.skyhold" },
    { kind: "teleport", area: RAID_AREA, key: "raid.skyhold" },
    { kind: "screen", group: RAID_SCREEN, key: "raid.skyhold" },
  );
}

function mayOpenScreen(api, player) {
  const request = { player, key: "raid.skyhold", allowed: false };
  api.emitCustomEvent("ascendia:guard", request);
  return request.allowed;
}
```

The guards name the keys of the entrances to the register, so a key the design data lacks stops the
start, as does an entrance without a key, with an unknown kind or with a field the guard cannot use.
An entrance names no leader: guests come along only through content that asks `ascendia:guard` with
one. Items are the one kind where TSPS lets the first plugin that answers decide; no TSPS plugin
answers for Ascendia's own items. `::asc info` shows how many entrances are guarded.

What the guards do not see, because TSPS asks no plugin first (notes/ascendia/findings.md):

- An NPC's options from NPC interaction data (`api.registerNpcInteraction`: a shop, a teleport, a
  dialogue) run before any NPC hook. A guarded NPC gets its options from `onNpcInteraction`.
- An item's submenu entry (Rub › a destination) runs without the click check. A teleport it starts
  still meets the teleport guard; content behind a submenu asks `ascendia:guard` itself.
- A move that is not a teleport (a ladder, stairs, a quest's move, walking) meets no teleport guard.
  It is guarded at the object or NPC that starts it; a part that moves a player itself (R0-018's
  'take me there') first asks `api.core.TeleportHandler.destinationAllowed`.
- A refused object or NPC click still counts as done for `object:operated` and `npc:operated`.

**The lock message** (`LockMessage.Ascendia.js`) names the part, the Ascension that opens it and the
first step still missing, in the English of the design data (`naam_en`, `tekst_en`):

```
Raid: The Skyhold is sealed.
It opens with Ascension IV: Sworn.
Next step (Ascension III: Proven): Reach a Slayer streak of 10.
```

The first missing step is on the Climb after the last completed Ascension: the first step the step
engine does not answer as met (`ascendia:step-met` with `lock: null`). For a small lock whose key is
open, the message names the requirement of the first small lock still closed:
`Next step (The Skyhold on Hard): One clear on Normal.` A choice follows: 'Open The Ascent' sends
`ascendia:open-guide` with the key, 'Not now' closes it.

## Bonus

`Bonus.Ascendia.js` is the one place that adds bonus up (design.md › Het bonusplafond). Every system
that gives damage or drop rate (Emblems, Halos, the Order Bond, the Wheel of Stars) is a source in it.
No part adds bonus up itself, or changes a hit or a drop chance for bonus on its own.

- **The sum.** For each kind, `damage` and `dropRate`, it adds what every source gives the player. The
  sum stops at the cap, `bonusplafond_procent` in `content.json` (1,000%, the same for everyone), and
  never falls below 0%: a source that takes bonus away (the Huntsman's Grimoire's drop rate) eats other
  bonus, but never makes a player worse off than one without any (the owner's choice, 4 December).
- **Announced sources** come from a part once every plugin has loaded (`ascendia:bonus-sources`).
  `amount(player, kind)` gives the percent it adds for that player now: 0 for none, below 0 to take
  away. One that throws or gives no number counts as 0% and is logged once.
- **Temporary sources** are added for one player (`ascendia:bonus-temporary`), with an end time on the
  real clock. They are saved with the player, survive logging out, and run out while the player is
  away too (the owner's choice). The agent tools' `advance_time` brings their end time closer.

**Where it reaches the game**, through hooks TSPS already has:

- **Damage:** TSPS's `onCombatHitDamage`. A player's hit on an NPC is multiplied by 1 + sum / 100 and
  rounded down, as TSPS rounds scaled hits. Hits on players and hits by NPCs get nothing (the owner's
  choice: the design has no PvP).
- **Drop rate:** NpcDrops's `npc-drops:chance`. An NPC kill's rare drops are 1 + sum / 100 times as
  likely. Rare means rarer than `droprate_zeldzamer_dan` in `content.json` (1 in 100) in the NPC's own
  table, which the bonus function reads with `npc-drops:describe`. NpcDrops matches a chance rule by
  name, so a name counts only when every row of it in the table is rare. Always-drops, empty slots and
  shared tables (the rare drop table) never count. In a reward chain (the Forgotten Four) the rows
  count, each by its own rarity, and never the stage that holds them: NpcDrops scales a stage by both,
  so naming the stage too would count the bonus twice. A table a boss rolls itself
  (`npc-drops:roll-table`) gets the bonus only when the request names the NPC, and is then judged by
  that NPC's own table, not by the table it rolls. Rollers outside NpcDrops's NPC tables
  (`drops:chance`: raids, Barrows, chests, caskets, superiors) pass no table, so the 1-in-100 rule
  cannot be applied and they get no drop rate. How an Ascendia roller outside NpcDrops gets drop rate
  is still to be decided; it does not apply the percent on its own.

`::asc bonus <damage|dropRate> <percent> <minutes>` sets a temporary test source of that kind, one per
kind; 0 percent removes it. `::asc info` shows each kind's sum, the cap and every source.

```js
const BOND_SOURCE = { id: "order.bond", name: "Order Bond", amount: bondAmount };

function nameSources(request) {
  request.sources.push(BOND_SOURCE);
}

function bondAmount(player, kind) {
  return kind === "damage" ? bondPercent(player) : 0;
}

function spinWheel(api, player, amounts, minutes) {
  const request = { player, id: "wheel.stars", name: "Wheel of Stars", amounts, minutes };
  api.emitCustomEvent("ascendia:bonus-temporary", request);
  return request.added === true;
}

function dropRate(api, player) {
  const request = { player, kind: "dropRate" };
  api.emitCustomEvent("ascendia:bonus", request);
  return request.percent;
}
```

## Player data

A part that stores something per player declares its own attributes with
`api.persistAttribute(KEY, startValue)`, keys kebab-case and namespaced (`ascendia-vexa:kills`),
each in one `*_ATTRIBUTE` constant. In the core the counters do: `ascendia-counters:values`
(every counter and stand that is not 0) and `ascendia-counters:highest` (every stand's highest),
both starting at `{}`. The register does too: `ascendia-unlocks:ascension` (the highest completed
Ascension, starting at `0`) and `ascendia-unlocks:small-locks` (the small locks that opened,
starting at `[]`). The bonus function keeps `ascendia-bonus:temporary`: the player's temporary sources,
each `{ id, name, amounts, endsAt }` with `endsAt` in milliseconds on the real clock, starting at `[]`.
