# Paden per soort taak (R0-003)

Welke bestanden buiten `server/plugins/ascendia/` heeft elke soort taak nodig? Hieronder staat per soort wat de takenlijst nu aanneemt (`docs/ascendia/tasks/index.json`, het veld `paden`) en wat TSPS echt vraagt. Bewijs en afkortingen (`core/`, `PT`, `PM`) zoals in `verkenning.md`. Niets hier is een besluit; R0-004 werkt de kaarten bij.

## Voor elke taak met code

**1. De plugin zelf: `server/plugins/ascendia/**`**

- **Diepte.** TSPS laadt alleen bestanden die eindigen op `.plugin.js`, en hooguit twee mappen diep onder `server/plugins/` (`PM:278`, `PM:2289-2302`, `server/README.md:281`):
  - laadt: `server/plugins/ascendia/X.plugin.js` en `server/plugins/ascendia/<map>/X.plugin.js`;
  - laadt **niet**: `server/plugins/ascendia/<map>/<map>/X.plugin.js`.
- **Units mogen dieper.** Units (gewone `.js`-bestanden) die de plugin zelf met `require` laadt, mogen wel dieper staan (`server/AGENTS.md:29-32`). Voorbeeld: `server/plugins/bosses/Scurrius.plugin.js` laadt de units in `server/plugins/bosses/scurrius/`.
- **Het probleem.** In 71 van de 156 plugin-paden van de takenlijst, bij 70 taken, ligt de map drie niveaus diep. Voorbeelden: `server/plugins/ascendia/bosses/vexa/**` (R1-027) en `server/plugins/ascendia/raids/skyhold/**` (R2-005 tot R2-007). Gedraaid met een telling op `index.json`. Zo'n taak kan zijn eigen `.plugin.js` niet binnen zijn paden kwijt.
- **Mogelijke oplossingen, voor de eigenaar om te kiezen:**
  - **(a)** Elke taak krijgt er één pad bij voor haar ingang, zoals `server/plugins/ascendia/bosses/Vexa.plugin.js`, met de units in `bosses/vexa/`. Dit is het patroon van TSPS.
  - **(b)** De paden worden twee niveaus, zoals `server/plugins/ascendia/vexa/**`.
  - **(c)** Eén ingang in `server/plugins/ascendia/core/` laadt de onderdelen. Dat wordt dan wel een gedeeld bestand.
- **Verboden namen.** Gebruik binnen de plugin geen map of bestand met een naam die git negeert. Zo'n bestand komt nooit in een commit.
  - Overal: `logs`, `tmp`, `.tmp`, `caches`, `references`, `toolkit`, `*.jar`, `.env*`, `AGENT.md`, `AGENTS.md`, `CLAUDE.md` en `.claude` (`.gitignore:31`, `:40`, `:49`, `:51-53`, `:60`, `:62-66`, `:73`, `:80`).
  - Onder `server/` ook: `dist`, `Function` en `Server` (`server/.gitignore:2`, `:5`, `:32-33`). Een map `server/plugins/ascendia/<iets>/dist/` wordt dus genegeerd.

**2. De tests: `server/tests/ascendia-<naam>*.test.cjs`**

- **Klopt.** `verify.mjs` zoekt precies daar (`scripts/ascendia/verify.mjs:112-116`, `docs/ascendia/verify.config.json:9-12`), en zo werken de tests van TSPS ook. Ze laden de gebouwde server uit `server/dist/` (`server/tests/plugin-config-declarations.test.cjs:7-10`). Alle 148 testpaden in de takenlijst volgen dit patroon.

## Per soort

| Soort | Neemt de takenlijst nu aan, buiten de plugin en de tests | Wat TSPS echt vraagt | Advies |
| --- | --- | --- | --- |
| **Boss** (13) | `server/data/definitions/custom-items.json` | **NPC:** een eigen bron in de plugin (`CacheDefinitions.registerCustomDefinitions(rows, "ascendia")`, `docs/custom-content.md:112-118`). **Stats:** `setCombatOverride` (`core/game/entity/impl/npc/NPC.ts:509`). **Drops:** de events van NpcDrops (`server/plugins/npcs/NpcDrops.plugin.js:1269`, `:1457-1464`). **Spawn en instantie:** `api.spawnNpc` en `PrivateArea` (`PT:1094-1100`, `core/game/model/areas/impl/PrivateArea.ts:13`). **Alleen eigen buit-items** gaan in het gedeelde `custom-items.json` (`server/plugins/items/ItemDefinitionLoader.plugin.js:404`). | Klopt. `custom-items.json` alleen als de boss nieuwe items dropt. Niet nodig: `custom-definitions.json`, `npc-combat-defs.json` en `npc-drop-overrides.json`. |
| **Gebied** (6) | `server/data/definitions/world.json` (R0-019) | **Spawns:** een eigen bron `npc_spawns` / `object_spawns` of `api.spawnNpc` (`PT:1414-1417`). **Regels en multi-combat:** een `Area` met `isMulti` (`core/game/model/areas/Area.ts:142`). `world.json` is alleen nodig om een plugin van TSPS uit te zetten (`PM:166-183`) of voor de multi-zones van de wereld zelf (`server/data/definitions/world.json:17`). | Waarschijnlijk geen bestand buiten de plugin nodig. Gebruik de tools voor kaartbewerking niet op een taakbranch: die schrijven standaard in het getrackte `object-spawns.json` (`server/plugins/agent/mcp/Edit.AgentMcp.js:8`, `:130`). |
| **Gear** (12) | `custom-items.json`, `server/data/models/**` | Items met stats en een slot via `custom-items.json` (`ItemDefinitionLoader.plugin.js:404`, `:462`); een eigen bron is open vraag 9 in `verkenning.md`. Eigen modellen alleen onder `server/data/models/` (`ItemDefinitionLoader.plugin.js:410`, `:421`). Het slot via `itemDef.equipmentType` (`docs/custom-content.md:35-36`). | Klopt. Uitzondering: een nieuw slot voor vleugels (R4-023, R4-025) vraagt een wijziging aan de kern (`core/game/model/container/impl/Equipment.ts:17-27`). Daarvoor heeft geen kaart een kernpad. |
| **Minigame** (8) | `custom-items.json` (R2-021, R3-009) | **Golven:** instantie per run (`server/plugins/minigames/colosseum/Run.Colosseum.js:52`). **Winkels met punten:** eigen bron `shops` (`server/plugins/items/skillcapes/Sellers.SkillCapes.js:289`). | Klopt. |
| **Systeem** (45) | `custom-items.json`, `shops.json` (R1-009, R3-015, R4-008), `server/data/models/**` (R4-028) | **`shops.json` is gegenereerd** (`server/scripts/import-osrs-shops.mjs:3-14`) en mag niet met de hand gewijzigd worden (`server/AGENTS.md:46-53`). Een winkel kan vanuit de plugin met `api.registerDefinitionSource("shops", ...)` (`Sellers.SkillCapes.js:289`). Valuta die geen item zijn, regel je met `currency` (`server/README.md:77`). | **`shops.json` schrappen** uit alle paden; winkels via een eigen bron in de plugin. Het alternatief `server/data/definitions/custom-shops.json` (`server/README.md:72-82`) is ook gedeeld met TSPS. |
| **Raamwerk** (64) | `world.json` (R0-007), `scripts/ascendia/sim/**` (R0-024), `custom-items.json`, `shops.json` (8 taken), `server/data/models/**` | Zoals hierboven. `world.json` is de juiste plek om plugins van TSPS uit te zetten (`server/data/definitions/world.json:3`). `scripts/ascendia/sim/` bestaat nog niet; dat is eigen werk van Ascendia. | `shops.json` schrappen, zie Systeem. `world.json` klopt voor R0-007. |
| **Controle** (4) | `scripts/ascendia/checks/**` | Dit is eigen werk van Ascendia, buiten TSPS. | Klopt. |
| **Workflow** (1) | `.github/workflows/ascendia-ci.yml` | Het bestand bestaat. De workflows van TSPS zelf draaien alleen in `RSPSApp/tsps` (`.github/workflows/deploy.yml:21`, `.github/workflows/claude-review.yml:19-20`). | Klopt. |
| **Speckaart, Balans, Poort, Verkenning, Proef** | Alleen `notes/ascendia/**` of niets | – | Klopt. |
| **Eigenaar** (9, zoals R0-004) | geen paden; de wijzigingen gaan via een branch `eigenaar/<naam>` (`.claude/skills/ascendia-task/SKILL.md`, stap 2.3) | Raakt TSPS niet, behalve de bestanden die de eigenaar zelf beheert, zoals `docs/ascendia/verify.config.json:2`. | Klopt. |
| **Upstream-merge** (6) | geen paden | Een merge van TSPS raakt alles buiten Ascendia. De gegenereerde bestanden lossen conflicten op door opnieuw te genereren (`AGENTS.md:14-24`). | Klopt, met de skill `ascendia-sync-upstream`. |

## Taken die meer nodig hebben dan hun paden zeggen

| Taak | Wat | Waarom |
| --- | --- | --- |
| R4-023 'wings', R4-025 | Kern van TSPS en de client | Er is geen slot voor vleugels (`core/game/model/container/impl/Equipment.ts:17-27`, `:63-64`); `docs/ascendia/design.md:414` vraagt er een. |
| R1-001 'levels' en wie erop volgt | Kern en client, áls het plafond 2 miljard wordt | Het plafond is een vaste waarde in de kern (`core/game/content/skill/SkillManager.ts:26`) en in de client (`client/rs/skill/skills.ts:90`). Het virtuele level tot 126 kan in de plugin (`SkillManager.ts:65-80`). |
| De 70 taken met een map drie niveaus diep (71 paden) | Eén pad erbij voor de `.plugin.js`, of de paden ondieper maken | `PM:278`, `PM:2289-2298` |
| De 11 taken met `shops.json` | Geen: dat pad moet eruit | `server/scripts/import-osrs-shops.mjs:3-14` |

## Gedeelde bestanden

- **`custom-items.json` en de modellen.** `custom-items.json` wordt door 56 taken gewijzigd, en `server/data/models/**` door 20. Dat is een telling op `index.json`; het commando staat in `verkenning.md` deel 12.
  - De lader voor items leest alleen dat ene bestand en vervangt de lijst in één keer (`server/plugins/items/ItemDefinitionLoader.plugin.js:404`, `core/game/cache/CacheDefinitions.ts:883-886`).
  - Een plugin kan item-regels uit een eigen bron aanmelden (`CacheDefinitions.ts:919-923`). Of die stats en een slot kunnen dragen, is open vraag 9 in `verkenning.md`.
  - Tot die vraag beantwoord is, blijft dit gedeelde bestand nodig. Dan is de waarschuwing in `docs/ascendia/roadmap.md:38` terecht: niet twee taken tegelijk op hetzelfde gedeelde bestand.
- **`world.json`** wordt gedeeld met TSPS zelf. Een merge van TSPS kan hier conflicten geven (`server/data/definitions/world.json:3`).
