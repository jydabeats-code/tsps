# Verkenning van TSPS (R0-003)

Gedaan op 3 december 2026, op de machine van de eigenaar (Windows 11, Git Bash, Node 26.13.1, Yarn 4.12.0), op branch `asc/R0-003-verkenning` vanaf `c25c7089c`.

Zo lees je de verwijzingen: `pad:regel`, gerekend vanaf de hoofdmap van de repository. Twee afkortingen:

- `core/` = `server/src/main/typescript/elvarg/`
- `PT` = `core/plugins/PluginTypes.ts`, `PM` = `core/plugins/PluginManager.ts`

'Gedraaid' betekent: ik heb het commando zelf uitgevoerd; de uitvoer staat in deel 12. Wat ik niet kon bevestigen, staat in deel 14 als open vraag.

## In het kort

1. **Bouwen en testen werkt.** `yarn build` duurt 8 seconden. Eén testbestand draaien kost minder dan een seconde. De commando's in `docs/ascendia/verify.config.json` kloppen (deel 1 en 12). De volledige testset van TSPS zelf is hier niet groen: na 67 minuten waren er 47 tests gefaald, en hij was nog niet klaar (deel 12).
2. **De server en de agent-tools starten** met `AGENT_MCP=1 yarn start`. Na 31 seconden antwoorden de tools. De screenshot-tool werkt, maar alleen met een apart, uitgelogd account met wachtwoord `vision1234`. De skill `ascendia-verify-ingame` zegt dat anders (deel 9).
3. **Item-ids 51000 tot 56599 werken** volgens de code: TSPS staat eigen items toe van 50000 tot 65022. Op de server heb ik id 51000 gegeven en opgeslagen. Een echt eigen item op 51000 heb ik nog niet in de client gezien (deel 3).
4. **Plugins laden maar twee mappen diep** onder `server/plugins/`. In 71 van de 156 plugin-paden van de takenlijst zou een `.plugin.js` dus nooit laden (deel 2 en `paden.md`).
5. **`shops.json` is gegenereerd** en mag niet met de hand worden aangepast, terwijl een paar taken dat bestand als 'Mag wijzigen' hebben. Winkels kunnen vanuit de eigen plugin worden aangemeld (deel 7 en `paden.md`).
6. **Eigen NPC's, spawns, winkels, gebieden en schermen** kunnen vanuit de plugin van Ascendia worden aangemeld, zonder gedeelde bestanden. Voor eigen items met stats en een slot is de bekende weg het gedeelde `custom-items.json`. Of dat ook vanuit de plugin kan, is een open vraag (deel 3).
7. **Een slot op teleports moet via `teleport:can-start`.** Het haakpunt `onCanTeleport` wordt overgeslagen in elk gebied dat zelf over teleports beslist (deel 4).
8. **Er zijn geen virtuele levels boven 99** in TSPS, en het XP-plafond is 200 miljoen. Een virtueel level kan Ascendia zelf uit de XP berekenen. Een plafond van 2 miljard vraagt een wijziging aan de kern (deel 6 en A4).
9. **De server en de build schrijven alleen bestanden weg die git negeert.** De volledige testset van TSPS doet dat niet: die liet spelersbestanden achter in `server/data/saves/indexeddb/` (deel 13).
10. **"Jowzo" was geen bot van TSPS.** Het was een gewone inlog vanaf deze computer. De server bewaart geen chat en heeft geen filter tegen scheldwoorden (`findings.md`).

## 1. Bouwen, testen, starten

| Wat | Commando | Waar het staat |
| --- | --- | --- |
| Eenmalige installatie | `npm run setup` (in de hoofdmap) | `README.md:24`, `package.json:9` |
| Alles starten: server, client en het beheerpaneel | `yarn start` (in de hoofdmap) | `README.md:25`, `package.json:10` |
| Alleen de server, met herstart bij wijzigingen | `yarn server` (= `yarn --cwd server dev`) | `package.json:12`, `server/package.json:35` |
| Bouwen | `yarn build` in `server/` (= `client-version.mjs`, `prepare-editor-generation.cjs`, `tsc --build`) | `server/package.json:32` |
| Eén testbestand | `node --test tests/<naam>.test.cjs` in `server/` | o.a. `docs/demon-slayer.md:28`, `docs/amoxliatl.md:119` |
| Alle tests van TSPS | `node --test --test-concurrency=4 tests/` in `server/` | `docs/beaver-acquisition.md:17`, `docs/combat-achievements.md:138` |

- **Tests hebben eerst een build nodig.** 2244 van de 2416 testbestanden laden de gebouwde server uit `server/dist/`, zoals `server/tests/plugin-config-declarations.test.cjs:7-10` (gedraaid, deel 12).
- **`verify.mjs` slaat build en tests nu over.** In `docs/ascendia/verify.config.json:3` staat `"bevestigd": false`, en dan bouwt en test `verify.mjs` niet (`scripts/ascendia/verify.mjs:107-108`). Pas als de eigenaar dat op `true` zet, bouwt het eerst en test het daarna (`verify.mjs:111-116`). 'Groen' betekent nu dus: paden en woordenlijst in orde, zonder build en tests.
- **Hoe `verify.mjs` test** (zodra `bevestigd` op true staat). Het draait `node --test` alleen op de bestanden in `server/tests/` die beginnen met `ascendia-` en eindigen op `.test.cjs` (`scripts/ascendia/verify.mjs:112-116`, `docs/ascendia/verify.config.json:9-12`). Zulke bestanden zijn er nog niet; dan meldt het 'er zijn nog geen Ascendia-tests' (`verify.mjs:115`).
- **Duur van de build:** 8 seconden voor de eerste, volledige build, zonder bestaande `dist/` (gedraaid, deel 12).
- **Node.** TSPS vraagt Node 22.16 of nieuwer (`README.md:19`); deze machine heeft 26.13.1, en dat werkte.

## 2. Hoe een plugin laadt, en per wereld aan en uit gaat

**Laden**

- **Wanneer.** De server laadt de plugins uit `server/plugins/` direct na de cache (`core/Server.ts:307-318`).
- **Welke bestanden.** Alleen bestanden die eindigen op `.plugin.js` (`PM:2300-2302`). Andere `.js`-bestanden zijn 'units' die een plugin zelf met `require` laadt (`server/AGENTS.md:29-32`).
- **Diepte.** Maximaal twee mappen onder `server/plugins/` (`PM:278`, `PM:2289-2298`, `server/README.md:281`):
  - `server/plugins/ascendia/X.plugin.js` laadt;
  - `server/plugins/ascendia/bosses/X.plugin.js` laadt;
  - `server/plugins/ascendia/bosses/vexa/X.plugin.js` laadt **niet**.
- **Volgorde.** Plugins laden op alfabetische volgorde van het pad (`PM:2308`). Met `dependsOn` geef je een volgorde af (`PM:2607-2660`).
- **Vorm.** Een plugin exporteert `name` en `register(api)` (`PT:1858-1879`). In `register` staat alleen het aansluiten van haakpunten, geen logica (`server/AGENTS.md:12-13`). Valt een plugin om bij het laden, dan wordt hij overgeslagen en gaat de rest door (`PM:2676-2683`).

**Aan en uit per wereld**

- **Waar.** De wereldinstellingen staan in `server/data/definitions/world.json`. Regel 3 zet nu één plugin uit: `"plugins": { "TutorialIsland": false }` (`server/data/definitions/world.json:3`).
- **Lokale aanvulling.** `world.local.json` komt eroverheen (`core/game/definition/WorldDefinition.ts:55-91`). Git negeert dat bestand (`.gitignore:98`), en het beheerpaneel schrijft daarin (`server/README.md:219`).
- **Hoe de server beslist** (`PM:166-183`), in deze volgorde:
  1. `plugins[<naam van de plugin>]`;
  2. `plugins[<bestandsnaam>]`;
  3. de oude lijst `disabledPlugins`;
  4. het veld `enabled` van de plugin zelf.
- **Instellingen per plugin.** Een waarde kan ook een object met instellingen zijn (`core/game/definition/WorldPluginConfig.ts:36-65`).
- **Eén server is één wereld.** Ik vond geen instellingen voor meerdere werelden in één proces: `world.json` is het enige wereldbestand (`WorldDefinition.ts:62`). 'Per wereld' betekent in de praktijk: per server of per `world.local.json`.

## 3. Waar custom items, NPC's, objecten en schermen worden aangemeld, en de ids 51000 tot 56599

**Items**

- **Waar.** Eigen items zijn regels in `server/data/definitions/custom-items.json` (`docs/custom-content.md:16-18`). De plugin `server/plugins/items/ItemDefinitionLoader.plugin.js:404` leest **alleen dat ene bestand**.
- **Modellen.** Eigen modellen moeten onder `server/data/models/` staan (`ItemDefinitionLoader.plugin.js:410`, `:421`).
- **Alles in één keer.** Het aanmelden vervangt de hele lijst in één keer (`core/game/cache/CacheDefinitions.ts:883-886`). Een tweede plugin kan via deze weg dus geen eigen lijst bijvoegen.
- **Servervelden.** Stats, slot en vlaggen (`itemDef`) worden alleen gezet door `ItemDefinition.registerCustom`. Die wordt alleen aangeroepen vanuit `ItemDefinitionLoader.plugin.js:462` (gedraaid: grep op `registerCustom(`).
- **Een tweede weg, niet onderzocht.** Een plugin kan ook item-regels uit een eigen bron aanmelden (`kind: "item"`, `CacheDefinitions.ts:919-923`). Of zulke items stats en een slot kunnen hebben, heb ik niet uitgezocht (open vraag 9). Tot dat duidelijk is, wijzigt elke taak met items het gedeelde bestand.
- **Wat TSPS er zelf in heeft:** ids 50000, 50001 en 50002 (`server/data/definitions/custom-items.json:3`, `:40`, `:41`).
- **Naar de client.** De client krijgt de items bij het inloggen toegestuurd; een aangepaste client is niet nodig (`docs/custom-content.md:3-5`).

**NPC's en objecten**

- **Definities.** Een eigen NPC of object is een regel `{ kind, id, baseId, fields }`. `baseId` is het bestaande model dat je kopieert (`server/docs/agents/cache-editor.md:88-107`).
- **Twee plekken voor die regels:**
  - het gedeelde `server/data/definitions/custom-definitions.json`, dat nu leeg is;
  - een eigen bron vanuit een plugin: `CacheDefinitions.registerCustomDefinitions(rows, "<bron>")` (`docs/custom-content.md:112-118`, `CacheDefinitions.ts:912-942`). Ascendia kan dus zijn NPC's in zijn eigen plugin houden.
- **Vrije ids.** Van max(50000, het aantal in de cache) tot 65534 (`CacheDefinitions.ts:921`).
  - **NPC's:** het hoogste NPC-id in de cache is 16875 (`server/src/main/typescript/elvarg/util/NpcIdentifiers.ts:14052`), dus 50000 tot 65534 is vrij.
  - **Objecten:** het hoogste object-id is 63333 (`server/src/main/typescript/elvarg/util/ObjectIdentifiers.ts:30697`). Daarom is alleen 63334 tot 65534 vrij, ongeveer 2200 ids. Dit komt uit de lijst met namen die TSPS uit de cache genereert, niet uit een telling op de cache zelf.
- **Plaatsen in de wereld:**
  - NPC's met `api.spawnNpc` (`PT:1094-1100`);
  - objecten met `GameObject` en `ObjectManager.register` (`core/game/entity/impl/object/ObjectManager.ts:247`, voorbeeld `server/plugins/areas/CraftingGuild.plugin.js:86-87`);
  - of als vaste spawns via een eigen bron `api.registerDefinitionSource("npc_spawns" | "object_spawns", ...)` (`PT:1414-1417`).

**Schermen**

- `api.registerCustomInterface({ groupId, widgets, ... })` (`PT:1364-1373`). Het uitgewerkte voorbeeld is `server/plugins/interface/Commands.plugin.js:104` (`server/docs/agents/interfaces.md:13`).

**De ids 51000 tot 56599 (`id-blokken.json`)**

- **Server.** Eigen items mogen van 50000 tot en met 65022 lopen, en niet onder het aantal items in de cache (`CacheDefinitions.ts:797-798`).
- **Client.** De client accepteert hetzelfde bereik (`client/custom/items/CustomItemRegistry.ts:22`).
- **De cache.** Die telt nu 34766 items (gedraaid: `cache_kinds`, deel 12). Id 51000 bestaat er niet in (gedraaid: `cache_inspect`).
- **Het netwerk.** Inventaris en bank sturen `id+1` in 16 bits (`core/net/protocol/ClientProtocol.ts:1453-1460`). Gedragen items sturen `id+2048` (`ClientProtocol.ts:3107`). 56599 + 2048 = 58647 past dus ruim.
- **Proef op de server** (gedraaid):
  - `::item 51000 1` werd aangenomen ('Spawned item 51000 x1.');
  - na uitloggen en opnieuw inloggen stond item 51000 nog in de inventaris;
  - het TSPS-item 50000 verscheen met zijn naam, 'Dragonic katana'.
- **Risico's uit de code** (niet getest). Sommige plugins zien elk id boven het aantal cache-items als ongeldig:
  - beloningen van de evenementenplanner (`server/plugins/world/EventScheduler.plugin.js:154-155`);
  - de members-controle op een free-to-play-wereld (`server/plugins/modes/FreeToPlay.plugin.js:37-41`).
  - Verder neemt een item met een `baseItemId` de links voor 'noted' en 'placeholder' van dat basisitem over, tenzij de regel ze overschrijft (`CacheDefinitions.ts:846-853`).

## 4. Haakpunten voor damage, drop rolls, kills, teleports en inloggen

| Wat | Haakpunt | Voorbeeld in TSPS | Wat ontbreekt |
| --- | --- | --- | --- |
| Damage | `api.onCombatHitDamage` (`PT:1232`). Draait per hitsplat, na de worp en vóór de grens van de hitpoints (`core/game/content/combat/hit/PendingHit.ts:582-596`). De damage verander je met `multiplyDamage` / `setDamage` (`core/game/content/combat/hit/HitDamage.ts:54`, `:65`). Daarnaast `registerMelee/Ranged/MagicHitModifier` voor de max hit (`PT:1523-1531`). | `server/plugins/combat/EnchantedBolts.plugin.js:269` | Of gif, recoil en scripted boss-damage ook langs `onCombatHitDamage` gaan, is niet nagegaan. Een `Area` heeft geen damage-methode (`core/game/model/areas/Area.ts:72-144`). |
| Drop rolls | Geen haakpunt in de kern. De plugin NpcDrops geeft events: `npc-drops:chance` voor een vermenigvuldiger op de dropkans (`server/plugins/npcs/NpcDrops.plugin.js:768-781`), en verder `npc-drops:add`, `:roll`, `:table`, `:extra-rolls` en `:claim` (`NpcDrops.plugin.js:1269`, `:1272`, `:1223-1242`, `:1186-1197`, `:1457-1464`). | `server/plugins/modes/league/BoostedDrops.LeagueMode.js:101-110` | Een kans kan niet boven 100% (`NpcDrops.plugin.js:698-706`). 'Always'-drops worden nooit vermenigvuldigd (`:1122-1126`). De gedeelde tabellen (gem table, rare drop table) zijn niet te beïnvloeden (`:874-931`). Staat NpcDrops uit, dan zijn al deze events weg. |
| Kills | `api.onNpcDeath` met `killer`, `npc` en `npcId` (`PT:1181`, `PT:275-292`), aangeroepen uit `core/game/task/impl/NPCDeathTask.ts:55-70`. Voor spelers: `onPlayerDefeated` (`PT:742-745`). | `server/plugins/npcs/NpcDrops.plugin.js:1449` | Geen event als geen speler de NPC doodde (`NPCDeathTask.ts:55`). |
| Teleports | De volgorde in `core/game/model/teleportation/TeleportHandler.ts:255-269`: eerst het event `teleport:can-start`, dat altijd kan weigeren (`:258-259`); dan het gebied (`Area.canTeleport`) waar de speler staat; alleen als dat geen antwoord geeft, `api.onCanTeleport` (`:261-263`, `PT:1190`). Dit geldt voor spreuken, tablets, sieraden en de teleport-interface. Na de teleport volgt `teleport:landed` (`TeleportHandler.ts:63`). | `teleport:can-start`: `server/plugins/quests/quests/CrabQuest.Quest.js:2124`; `onCanTeleport`: `server/plugins/minigames/DuelArena.plugin.js:778-780` | **Een slot dat alleen op `onCanTeleport` leunt, is te omzeilen**: in een gebied met een eigen `canTeleport` wordt het niet gevraagd. 62 plugin-bestanden van TSPS noemen `canTeleport(` (gedraaid, deel 12). Gebruik voor een slot `teleport:can-start`. Verder zegt het event niet welke bron de teleport heeft, en ladders en NPC-teleports slaan de controle bewust over (`TeleportHandler.ts:121-124`). |
| Inloggen | `api.onPlayerLogin` (`PT:1077`, `PT:57-64`), `api.onPlayerLogout` vóór het opslaan (`PT:1083`, `core/game/entity/impl/player/Player.ts:842-866`). | `server/plugins/areas/KalphiteCave.plugin.js:140` | `onPlayerLogin` kan een inlog niet weigeren. Dat kan alleen `registerLoginExtension`, en daar mag maar één plugin gebruik van maken (`PT:1076`, `PM:3296`). |

## 5. Gebieden en instanties

- **Gebieden.** Een gebied is een `Area` met grenzen (`core/game/model/areas/Area.ts:9`; `Boundary` in `core/game/model/Boundary.ts:9`). Je meldt het aan met `api.registerArea` (`PT:1462`).
  - Een `Area` kan regels geven voor binnenkomen en vertrekken, aanvallen, teleporteren, handelen en multi-combat (`Area.ts:40-150`).
  - TSPS eist dat inhoud die bij een plek hoort een `Area` is, geen haakpunt dat voor iedere speler draait (`server/AGENTS.md:20-21`).
  - Voorbeeld: `server/plugins/areas/KalphiteCave.plugin.js:108-137`.
- **Instanties: `PrivateArea`.** Dit is een eigen kopie op de echte coördinaten. Spelers zien alleen de NPC's, objecten en grondbuit van hun eigen instantie. Ze ruimt zichzelf op als de laatste speler vertrekt (`core/game/model/areas/impl/PrivateArea.ts:13`, `:25-30`, `:57-92`). Voorbeeld: `server/plugins/bosses/kraken/Instance.Kraken.js:18-138`.
- **Instanties: `TemplatedInstanceArea`.** Deze kopieert stukken kaart (8 bij 8 tegels) naar een vrije plek buiten de echte kaart (`core/game/model/areas/impl/TemplatedInstanceArea.ts:21-30`, `:77-119`). Voorbeeld: Chambers of Xeric, `server/plugins/minigames/cox/Map.ChambersOfXeric.js:74-105`.
- **Wat ontbreekt.** Er is geen algemene regeling voor parties, lobbies of opnieuw meedoen in de kern; elke plugin bouwt die zelf. `Area` heeft geen regels voor eten, drinken, aantrekken, bank of prayer; die bestaan alleen als haakpunten voor iedereen (`PT:1192-1223`).

## 6. Hoe attributen worden opgeslagen

- **Tijdelijk** (verdwijnt bij uitloggen): `player.setAttribute` / `getAttribute` (`core/game/entity/impl/Mobile.ts:110-117`).
- **Blijvend:** dezelfde sleutel aanmelden met `api.persistAttribute(KEY, beginwaarde)` (`PT:1427-1431`, `core/game/entity/impl/player/persistence/PlayerSave.ts:67-75`). Waarden gelijk aan de beginwaarde worden niet opgeslagen (`PlayerSave.ts:819-826`). Sleutels zijn kebab-case met een voorvoegsel, zoals `ascendia:...` (`server/AGENTS.md:36-40`).
- **Waar.** Het hele spelersbestand gaat als JSON in SQLite: tabel `player_saves` in `server/data/saves/players.sqlite` (`server/plugins/persistence/SqlitePlayerPersistence.plugin.js:35-36`, `:54-58`). Git negeert dat bestand (`server/.gitignore:10`).
- **Wanneer.** Bij uitloggen (`Player.ts:864-866`), elke 5 tot 10 minuten (`server/plugins/persistence/Autosave.plugin.js:2-5`) en bij overlijden (`core/game/task/impl/PlayerDeath.ts:124`).
- **Levels.** Het XP-plafond is 200.000.000 (`core/game/content/skill/SkillManager.ts:25-26`) en het hoogste level is 99 (`SkillManager.ts:103-105`).
  - Virtuele levels stuurt de server niet: het virtuele level is altijd gelijk aan het echte (`core/net/packet/PacketSender.ts:1586`).
  - De formule voor XP per level werkt wel boven 99 (`SkillManager.ts:65-80`).
  - De client kent een virtueel maximum van 126 en een XP-maximum van 200 miljoen (`client/rs/skill/skills.ts:88-90`).

## 7. Welke JSON-bestanden gegenereerd zijn

**Nooit met de hand wijzigen: geïmporteerd uit osrsreboxed-db.** De regel staat in `AGENTS.md:14-24` en `server/AGENTS.md:46-53`. Het gaat om deze bestanden in `server/data/definitions/`:

- `npc-dialogues.json`, `npc-dialogue-index.json`, `monsters-complete.json` (`docs/cache-revision-update.md:134`)
- `shops.json` (`server/scripts/import-osrs-shops.mjs:3-14`)
- `npc-drops.json` en `npc-drop-subtables.json` (`docs/npc-drops.md:5-8`)
- `item-alch.json` (`docs/cache-revision-update.md:138`)
- `object-examines.json` en `npc-examines.json` (`docs/object-examines.md:5`, `:40-45`)
- `weapon-stats.json` en `sequence-names.json` (`docs/audits/weapons.md:20-36`)
- `npc-status-immunities.json` (`docs/freezes.md:17`)
- `npc-max-hits.json` (`docs/killerwatt.md:26`)
- `npc-encounter-variants.json` (`docs/echo-grotesque-guardians.md:139`)
- `reward-caskets.json` (`docs/beginner-treasure-trails.md:71-72`)
- `clue-caskets.json` (`docs/treasure-trails.md:517`)
- `ground-items.json` (`server/scripts/import-osrs-ground-spawns.mjs:3-7`)
- `dialogue-types.json` en `event-dialogues.json` (`docs/quests/dragon-slayer-i/README.md:44-46`)

**Gemaakt door een script van TSPS (opnieuw draaien, niet met de hand):**

- `item-combat-styles.json` (`server/scripts/dump-item-combat-styles.ts:81`)
- `item-prices.json` en `item-guide-prices.json` (`server/scripts/fetch-prices.mjs:3-6`)
- `item-player-tradeability.json` (`server/scripts/import-osrs-item-tradeability.mjs:46`)
- `music-areas.json` en `music-areas-classic.json` (`server/scripts/import-music-areas.mjs:38-39`)
- `npc-combat-sounds.json` (`server/scripts/mine-npc-combat-sounds.mjs:15`)
- en een reeks databestanden in plugins, zoals `server/plugins/world/data/loc-teleports.json` (`server/scripts/sync-loc-teleports.cjs:25-26`)

**Deels gegenereerd, deels met de hand:** `item-gameplay.json`, `npc-spawns.json`, `object-spawns.json`, `npc-combat-defs.json` en `npc-animations.json` (`docs/cache-revision-update.md:133`, `:139`, `:144`, `:146`).

**Met de hand bijgehouden** (mag, binnen de regels):

- `world.json`
- `custom-items.json`
- `custom-shops.json` (`server/README.md:72-82`)
- `custom-definitions.json` (`server/docs/agents/cache-editor.md:90-107`)
- `npc-drop-overrides.json` (`docs/npc-drops.md:9`)
- `object-examine-overrides.json` (`docs/object-examines.md:6`)

**Gevolg voor de bescherming.** `docs/ascendia/beschermd.json:4` beschermt nu alleen `npc-dialogues.json`. De lijst van osrsreboxed-db hierboven is de kandidaat om erbij te zetten.

## 8. Hoe TSPS code formatteert

- **Prettier.** Er is een instelling voor Prettier: 4 spaties, 100 tekens per regel (`.prettierrc.json:1-10`). Maar Prettier zelf staat in geen enkel `package.json`. Gedraaid: `grep -c prettier` geeft 0 voor `package.json`, `server/package.json` en `client/package.json`, en er is geen Prettier-programma geïnstalleerd.
- **De code zelf.** Die volgt de instelling niet. Van de 3490 `.js`-bestanden in `server/plugins/` springen er 3439 in met 2 spaties, en maar 44 alleen met 4 (gedraaid, deel 12). Voorbeeld: `server/plugins/items/GoblinBook.plugin.js:5`.
- **Lint.** Er is geen lint-stap voor de server. De client gebruikt alleen de standaardregels van Create React App (`client/package.json:68`). Er is geen `.editorconfig`, geen Husky en geen actieve git-hook (gedraaid: `ls -a` in de hoofdmap en `ls .git/hooks`, deel 12).
- **Wat de CI van TSPS controleert:**
  - Alleen `.github/workflows/client-checks.yml:23` controleert types, en dan alleen die van de client.
  - Die workflow draait alleen in `RSPSApp/tsps` (`client-checks.yml:12`), en alleen bij wijzigingen in `client/` (`client-checks.yml:4-5`).
  - `tsc` voor de server (`server/package.json:32`) staat in geen enkele workflow van TSPS.
- **De CI van Ascendia** draait `verify.mjs --ci` (`.github/workflows/ascendia-ci.yml:37`). Die bouwt en test pas als `bevestigd` op true staat (deel 1).
- **De opmaak-hook van Ascendia** (`.claude/hooks/format.mjs:2-3`) doet nu niets, omdat er geen Prettier is.
- **Waarschuwing.** Komt Prettier er ooit bij, dan zet die hook elk bewerkt bestand om van 2 naar 4 spaties. Dat geeft enorme wijzigingen. Advies: volg de stijl van het bestand dat je aanraakt (`server/AGENTS.md:29-32`).

## 9. Hoe de agent-tools en de vision-tools starten

- **Starten.** `AGENT_MCP=1 yarn start`. De plugin `server/plugins/agent/AgentMcp.plugin.js:20` en `:110-111` doet alleen iets als `AGENT_MCP=1` gezet is. De standaardpoort is 49700 (`AgentMcp.plugin.js:14`), en de server luistert alleen op 127.0.0.1 (`server/docs/agents/map-editing.md:8`). Gedraaid: de tools antwoordden 31 seconden na de start, met 101 tools.
- **Aanroepen vanuit de shell.** `bash scripts/agents/mcp <tool> '<json>'`. Het script leest de poort uit `.env`, en anders 49700 (`scripts/agents/mcp:12-13`). In deze map bestaat geen `.env`, dus de standaard geldt.
- **De vision-tools** (`vision_screenshot`, `vision_clip`) starten een headless browser met de client. Die logt de speler zelf in met wachtwoord `vision1234` (`server/plugins/agent/mcp/Vision.AgentMcp.js:183`). Dat lukt alleen als de speler uitgelogd is (`server/docs/agents/map-building-notes.md:39-40`). Gedraaid:
  - `t1`, ingelogd via `login` met `pw12345`, gaf na 126 seconden de fout 'Your account is already logged in';
  - account `cam1`, gemaakt met `vision1234` en daarna uitgelogd, gaf in 20 seconden een goede screenshot.
- **De vision-tools hebben ook de client nodig.** Die draait op poort 3000 en `yarn start` start hem mee (`server/docs/agents/testing.md:87`).
- **Klopt niet in de skill.** `.claude/skills/ascendia-verify-ingame/SKILL.md` zegt eerst `t1` met `pw12345` in te loggen en dan `vision_screenshot` met `t1` te nemen. Dat werkt dus niet (zie `findings.md`).
- **Stoppen op Windows.** Toen ik het commando `yarn start` stopte, bleven de server, de client en het paneel doordraaien. Ik heb ze met `taskkill /T /F` op hun proces-id gestopt (gedraaid, deel 12).

## 10. Hoe `scripts/wt` werkt op deze machine

- **Werkt in Git Bash.** `bash scripts/wt ls` gaf de hoofdmap op de standaardpoorten (3000, 43594, 49700, 43595, 49600) en 'running' of 'stopped' (gedraaid, 0,5 seconden). De hoofdmap krijgt geen slot (`scripts/wt:11`, `:63`).
- **`scripts/wt new <branch>`** (niet gedraaid, want deze taak werkt in de gewone map) doet drie dingen:
  1. een nieuwe map `../tsps-<branch>` met een worktree maken (`scripts/wt:107-116`);
  2. `node_modules` en `server/caches` kopiëren (`scripts/wt:92-104`);
  3. poorten in `.env` schrijven (`scripts/wt:61-82`).
- **Op deze machine is dat kopiëren een volle kopie.** Het snelle klonen werkt alleen op macOS en Linux (`scripts/wt:91`), en `cp -c` bestaat hier niet (gedraaid, deel 12). Gemeten is dat ongeveer 1,66 GB per worktree: `client/node_modules` 1,3 GB, `server/caches` 242 MB, `server/node_modules` 104 MB, `node_modules` 9,8 MB (gedraaid: `du -sh`, deel 12).
- **`claude` staat niet op het pad van Git Bash** (gedraaid: `command -v claude` vond niets). Het script slaat het aanmelden van de agent-tools dan stil over (`scripts/wt:84-87`). Dat is geen probleem, omdat `scripts/agents/mcp` de poort zelf uit `.env` leest.
- **Regeleinden.** Git zet regeleinden om (`core.autocrlf=true`), dus `scripts/wt` heeft hier Windows-regeleinden (gedraaid: `git config` en `file`, deel 12). Het draaide toch zonder fouten.
- **Tegenspraak in het bouwpakket.** `.claude/rules/ascendia.md:21` zegt: werk in de gewone map en zet de branch zelf klaar. Dat botst met `docs/ascendia/roadmap.md:102`: '`start.mjs` maakt de branch; Claude Code maakt er zelf nooit een'. Het botst ook met `.claude/skills/ascendia-verify-ingame/SKILL.md:10`: 'Je werkt in je eigen worktree'. De worktree van `scripts/ascendia/start.mjs:48` is volgens `docs/ascendia/roadmap.md:38` bedoeld voor wie parallel wil werken. Zie `findings.md`.

## 11. Voorbeeld-plugins per soort content

| Soort | Voorbeeld | Waarom |
| --- | --- | --- |
| Boss | `server/plugins/bosses/Scurrius.plugin.js:24` | Een dunne `register` met units in `bosses/scurrius/`. Het hol is een echte `Area` (`server/plugins/bosses/scurrius/Lair.Scurrius.js:409`) met openbare en eigen instanties, kill count en buit. Er is een document over: `docs/scurrius.md`. |
| Golven-minigame | `server/plugins/minigames/Colosseum.plugin.js:17` | Een golventabel in `colosseum/Waves.Colosseum.js`, en elke run is een eigen `PrivateArea` (`server/plugins/minigames/colosseum/Run.Colosseum.js:52`). Fight Caves en Inferno zijn slechtere voorbeelden: ze gebruiken haakpunten voor iedereen (`server/plugins/minigames/TzhaarFightCaves.plugin.js:499`, `:504`). |
| Raid | `server/plugins/minigames/TheatreOfBlood.plugin.js:11` | Eén `require` per unit (lobby, party, kamers, beloningen). Elke party is één `PrivateArea` (`server/plugins/minigames/tob/RaidState.TheatreOfBlood.js:66`). |
| Winkel | `server/plugins/npcs/Shopkeepers.plugin.js:211` | Koppelt de optie 'Trade' van een NPC aan winkels uit data. Eigen winkels gaan voor (`Shopkeepers.plugin.js:111-122`). Een eigen bron voor winkels: `server/plugins/items/skillcapes/Sellers.SkillCapes.js:289`. |
| Teleport-interface | `server/plugins/interface/TeleportInterface.plugin.js:258` | Een eigen scherm (`registerCustomInterface` op `:262`) met tabs, zoeken en favorieten. De docs noemen het het voorbeeld dat alles gebruikt (`server/docs/agents/interfaces.md:52`). |
| Gids | `server/plugins/achievements/AchievementDiaries.plugin.js:190` | Het journaal (`server/plugins/achievements/diaries/Journal.AchievementDiaries.js:1-6`) vult het OSRS-scherm regel voor regel. Voor een eigen scherm buiten de cache is `server/plugins/interface/Commands.plugin.js:104` het voorbeeld uit de docs. |
| Collection log | `server/plugins/achievements/CollectionLog.plugin.js:172` | De events staan bovenaan het bestand beschreven (`CollectionLog.plugin.js:6-25`). |
| Pets | `server/plugins/npcs/Pets.plugin.js:2323` | Een eigen pet voeg je toe zonder dit bestand te wijzigen, via het event `pets:extensions` (`Pets.plugin.js:843-863`, `docs/custom-content.md:100-108`). Dat past ook bij companions. |
| Slayer | `server/plugins/skills/Slayer.plugin.js:36` | Een lijst units (`Slayer.plugin.js:5-30`), gebouwd op de Slayer-tabellen van de cache. Er is een document over: `docs/slayer.md`. |
| Ironman | `server/plugins/modes/Ironman.plugin.js:12` | Units in `server/plugins/modes/ironman/`, met data in `server/plugins/modes/data/ironman.json`. |

Klein, schoon voorbeeld voor elke nieuwe plugin: `server/plugins/items/GoblinBook.plugin.js:1-16`.

## 12. De commando's, met uitvoer en duur

Alles gedraaid op 3 december 2026 in Git Bash. Tijden gemeten met `date`.

**`yarn build` in `server/`** (het build-commando uit `docs/ascendia/verify.config.json:4-7`)

```
exit=0 duur=8s
8ef34c476159653eb56cd4b2322c3e10998a44f1d9c9e1a534245309f93d92f6
```

Het enige wat dit commando afdrukt, is de clientversie. Daarna bestonden `server/dist/Server.js` en 397 `.js`-bestanden in `server/dist/`.

**`node --test "tests/plugin-config-declarations.test.cjs"` in `server/`** (het test-commando uit `verify.config.json:8-13`, zoals `verify.mjs:116` het opbouwt)

```
ℹ tests 16
ℹ pass 16
ℹ fail 0
ℹ duration_ms 516.3737
exit=0 duur=586ms
```

**`node --test --test-concurrency=4 tests/` in `server/`** (alle tests van TSPS)

Gestart om 03:45 (lokale tijd) op de achtergrond. Om 04:52 heb ik hem na ongeveer 67 minuten gestopt, omdat hij bestanden in de repository zette die git niet negeert (deel 13). Hij was toen nog niet klaar. Stand bij het stoppen, geteld in het log:

```
geslaagd: 30628  gefaald: 47
✖ the packaged bot object index matches the current cache and tracked resource IDs
✖ optional surface conversations use exact quest pages and preserve fallthrough
✖ Puro-Puro fixed implings use world spawns, cross wheat and return after a catch
✖ Mimic retrieval feedback: entry after a real death   (en vijf varianten)
✖ tests\native-quest-rows.test.ts
✖ Fishing Contest gate opens through the registered Doors dispatch only with the pass
...
```

Wat dit betekent:

- **De volledige testset van TSPS is op deze machine niet groen**, en hij duurt veel langer dan elders. De docs van TSPS noemen 9539 tests in 444 seconden (`docs/beaver-acquisition.md:17`).
- **Waarom die tests falen, heb ik niet onderzocht.** Dat valt buiten deze taak (zie `findings.md`).
- **Voor Ascendia maakt het nu niet uit.** `verify.mjs` draait alleen de tests die beginnen met `ascendia-` (deel 1).

**`AGENT_MCP=1 BROWSER=none yarn start`** (in de hoofdmap)

```
[client] Compiled successfully!
[server] [network] client websocket listening on 43594
[server] [agent-mcp] listening on http://127.0.0.1:49700/mcp
mcp klaar na 31s sinds start
```

**`bash scripts/agents/mcp ...`**

```
--list                   -> 101 tools (advance_time ... walk_to), waaronder vision_screenshot en vision_clip
login t1                 -> {"username":"t1","x":3089,"y":3524,"z":0,...}   (575 ms)
cache_kinds              -> "kind":"item" ... "count":34766
cache_inspect item 51000 -> "exists":false,"note":"No item 51000 in this cache."
command "item 51000 1"   -> "messages":["Spawned item 51000 x1."]
command "item 50000 1"   -> "messages":["Spawned item 50000 x1."]
observe t1               -> inventory: {"id":51000,"name":"","amount":1}, {"id":50000,"name":"Dragonic katana","amount":1}
logout t1, login t1, observe -> beide items nog aanwezig
vision_screenshot t1     -> fout na 126 s: login did not complete; screenshot van het inlogscherm: 'Your account is already logged in.'
login cam1 (vision1234), logout cam1, vision_screenshot cam1 -> goed, 20 s
```

De screenshots staan in `exports/R0-003/screenshots/` (git negeert deze map, `.gitignore:95`):

- `t0000072-vision-proef.png`: het inlogscherm met 'Your account is already logged in';
- `t0000321-vision-proef-cam1.png`: de speler `cam1` in het spel, bij Edgeville.

**Stoppen**

Na het stoppen van `yarn start` stonden de poorten nog open (`netstat`: 3000, 43594, 49600 en 49700 LISTENING). Daarna:

```
taskkill //PID 11428 //PID 13884 //PID 14588 //T //F
SUCCESS: The process with PID 13884 (child process of PID 2336) has been terminated.
...
```

Daarna was geen van de poorten nog in gebruik.

**`bash scripts/wt ls`**

```
SLOT BRANCH                  CLIENT                 GAME   MCP    GATEWAY ADMIN  STATE
main asc/R0-003-verkenning   http://localhost:3000  43594  49700  43595   49600  stopped
exit=0 duur=544ms
```

**`yarn test custom-item` in `client/`** (de client-test voor eigen items)

```
ok    custom-item-content.test.ts (0.4s)
1 passed, 0 failed, 0 skipped
exit=0 duur=1s
```

**Tellingen en kleine metingen** (in de hoofdmap, tenzij anders vermeld)

```
$ grep -l "\.\./dist/" server/tests/*.test.cjs | wc -l          -> 2244
$ ls server/tests | grep -c '\.test\.cjs$'                     -> 2416
$ grep -rlE "canTeleport\s*\(" server/plugins | wc -l          -> 62
$ du -sh node_modules server/node_modules client/node_modules server/caches
  9.8M node_modules / 104M server/node_modules / 1.3G client/node_modules / 242M server/caches   (15 s)
$ git config --get core.autocrlf                               -> true
$ file scripts/wt                                              -> Bourne-Again shell script, ASCII text executable, with CRLF line terminators
$ cp -c --help                                                 -> niet ondersteund (cp (GNU coreutils) 8.32)
$ command -v claude                                            -> niets (claude: niet op PATH van Git Bash)
$ ls -a | grep -iE 'editorconfig|husky|pre-commit|lint-staged|eslintrc|biome'   -> niets
$ ls .git/hooks | grep -v '\.sample$'                          -> niets
$ grep -c prettier package.json server/package.json client/package.json        -> 0, 0, 0
Inspringen in server/plugins (find + grep '^  [^ ]' en '^    [^ ]'):
  js-bestanden=3490  met 2 spaties=3439  alleen 4 spaties=44
Hoogste id in de gegenereerde namenlijsten (grep op '= <getal>;'):
  ObjectIdentifiers.ts 63333, NpcIdentifiers.ts 16875, ItemIdentifiers.ts 34764
Telling op docs/ascendia/tasks/index.json (node -e, veld 'paden'):
  plugin-paden 156, waarvan drie mappen diep 71, bij 70 taken
  custom-items.json 56 taken, server/data/models/** 20, shops.json 11, world.json 2, testpaden 148
```

**`node scripts/ascendia/verify.mjs`** en **`check-scope.mjs`**

```
ok  padenbeleid: groen (3 gewijzigd bestand(en))
ok  check-lexicon: groen
ok  build en tests: overgeslagen. De commando's in docs/ascendia/verify.config.json zijn nog niet bevestigd (taak 'aannames' in release 0).
exit=0 duur=1s

branch: asc/R0-003-verkenning (taak R0-003)
mag wijzigen:
  - notes/ascendia/**
gewijzigd: 3 bestand(en)
check-scope: groen
```

Build en tests zitten hier dus niet in, omdat `bevestigd` op false staat (deel 1). Die heb ik hierboven los gedraaid.

## 13. Schrijven de server of de build bestanden weg die git niet negeert?

**De server en de build: nee, niet in deze proef. De volledige testset van TSPS: ja.**

- **Wat ik deed.** Vóór de start heb ik een markeerbestand gezet. Na de build, de server, het inloggen, de items en de screenshots zocht ik alle bestanden die nieuwer waren, buiten `node_modules`, `.git` en `server/caches`.
- **Uitkomst.** `git status --porcelain` bleef leeg na de build, tijdens de server en na het stoppen. Elk nieuw bestand valt onder een regel om te negeren (gedraaid: `git check-ignore -v`):

| Wat | Regel die het negeert |
| --- | --- |
| `server/dist/**` (build) | `server/.gitignore:5` |
| `server/src/main/typescript/elvarg/ClientVersion.generated.ts` (build) | `.gitignore:117` |
| `server/logs/*.log` (server) | `server/.gitignore:30` |
| `server/data/saves/players.sqlite*` (spelers) | `server/.gitignore:10` |
| `server/data/definitions/world-admin.token` (paneel) | `.gitignore:102` |
| `client/public/browser-host/interfaces/*.json` (eigen schermen) | `.gitignore:18` |
| `exports/R0-003/**` (vision-tool) | `.gitignore:95` |

- **De volledige testset van TSPS schrijft wél zulke bestanden.** Na de run stond er een nieuwe map `server/data/saves/indexeddb/characters/` met elf bestanden `sheepqa<nummer>.json`, die git niet negeert (gedraaid: `git status --porcelain`). Ze komen van de test `server/tests/plague-sheep-multi.test.cjs`, die spelers `sheepqa<index>` noemt (`:65`). Ze worden opgeslagen door de JSON-opslag van spelers (`server/plugins/persistence/IndexedDbPlayerPersistence.plugin.js:64-71`). `verify.mjs` ziet ze als spelersgegevens en wordt rood. Ik raak ze niet aan; de eigenaar ruimt ze op (zie de pull request). De Ascendia-tests via `verify.mjs` draaien deze test niet.
- **Wel getrackte bestanden, maar niet getest.** De tools om de kaart te bewerken (`place_object` en dergelijke) slaan objecten standaard op in het getrackte `server/data/definitions/object-spawns.json`. Alleen als er al een opgeslagen laag is, gaat het naar een nieuwe laag (`server/plugins/agent/mcp/Edit.AgentMcp.js:8`, `:130`). Wie die tools op een taakbranch gebruikt, wijzigt dus een bestand buiten 'Mag wijzigen'.
- **Namen die git overal negeert.** Een map of bestand met een van deze namen wordt nooit gecommit, ook niet onder `server/plugins/ascendia/`:
  - overal in de repository: `logs` (`.gitignore:51`), `tmp` (`:40`), `.tmp` (`:49`), `caches/` (`:31`), `references` (`:60`), `toolkit` (`:64`), `*.jar` (`:53`), `.env*` (`:80`), `AGENT.md` (`:73`), `.claude` (`:52`; alleen die in de hoofdmap wordt teruggezet, `:121`), en elke `AGENTS.md` of `CLAUDE.md` buiten de hoofdmap (`:62-66`);
  - overal onder `server/`: `dist` (`server/.gitignore:2`, `:5`), `logs/` (`:30`), `caches/` (`:31`), `Function` en `Server` (`:32-33`).

## 14. De aannames A1 tot A11

| # | Oordeel | Bewijs |
| --- | --- | --- |
| A1 Geen nieuwe kaarten; elk gebied hergebruikt een regio met objecten en NPC's erbij | **Klopt** | NPC's en objecten plaats je vanuit een plugin: `api.spawnNpc` (`PT:1094-1100`), `ObjectManager.register` (`core/game/entity/impl/object/ObjectManager.ts:247`, voorbeeld `server/plugins/areas/CraftingGuild.plugin.js:86-87`), en vaste spawns via een eigen bron (`PT:1414-1417`). Een instantie kopieert bestaande kaartstukken (`core/game/model/areas/impl/TemplatedInstanceArea.ts:21-30`). Alleen `replaceMapRegion` vraagt nieuwe kaartdata (`PT:1399-1413`). |
| A2 Elke set heeft vijf stukken: helm, body, legs, gloves, boots | **Klopt** | De vijf slots bestaan: HEAD 0, BODY 4, LEG 7, HANDS 9, FEET 10 (`core/game/model/container/impl/Equipment.ts:17-27`). Een eigen item kiest zijn slot met `itemDef.equipmentType` (`docs/custom-content.md:35-36`). Let op: `docs/ascendia/design.md:414` noemt vleugels 'in een eigen slot'. Dat slot bestaat niet. Er zijn 14 plaatsen, waarvan 6, 8 en 11 leeg (`Equipment.ts:17-27`, `:63-64`). Taak R4-023 'wings' heeft geen kernbestanden in haar paden (`docs/ascendia/tasks/index.json:4075`). |
| A3 Elf tiers in vaste volgorde; forging-tier N = recepten voor set N | **Klopt** | De ontwerpdata heeft precies elf tiers, 1 tot en met 11 (`server/plugins/ascendia/data/design/content.json:330-392`). Forging bestaat niet in TSPS en wordt eigen werk; niets in TSPS staat de koppeling in de weg. |
| A4 Level-eisen boven 99 via een virtueel level uit de XP; het XP-plafond beslist R1 | **Klopt** | Let op: TSPS kent zelf geen virtuele levels (`core/net/packet/PacketSender.ts:1586`, `core/game/content/skill/SkillManager.ts:103-105`). Een plugin kan het level wel uit de XP berekenen; de formule werkt boven 99 (`SkillManager.ts:65-80`). Tot 200 miljoen XP is dat level 126 (`client/rs/skill/skills.ts:89`). Een plafond van 2 miljard is een wijziging aan de kern (`SkillManager.ts:26`) en aan de client (`client/rs/skill/skills.ts:90`). Taak R1-001 'levels' bestaat (`docs/ascendia/tasks/index.json:685`). Tegenspraak: `docs/ascendia/design.md:351` noemt het plafond van 2 miljard al als feit. |
| A5 Bestaande modellen en animaties, met eigen naam, stats en kleuren | **Klopt** | Een eigen NPC kopieert een bestaande NPC (`baseId`) en overschrijft naam, levels, modellen, animaties en kleuren (`core/game/cache/CacheDefinitions.ts:985-1013`, `server/plugins/tools/cache-editor/Fields.CacheEditor.js:75-111`, `server/docs/agents/cache-editor.md:109-119`). Per NPC kan het ook tijdens het spel: `setCombatOverride` (`core/game/entity/impl/npc/NPC.ts:509`) en `setTypeCustomisation` (`NPC.ts:896`), voorbeeld `server/plugins/modes/echobosses/Actors.EchoBosses.js:154-168`. Let op: aanvalssnelheid en aanvals- en verdedigingsbonussen gaan niet via de definitie, alleen via `setCombatOverride` (`core/game/definition/NpcDefinition.ts:70`, `:122-149`). |
| A6 Elite chambers gaan open bij Ascension VI | **Klopt** | `chambers.elite` hoort bij Ascension 6 (`server/plugins/ascendia/data/design/unlocks.json:271-273`). Het staat in de lijst `opent` van Ascension VI (`server/plugins/ascendia/data/design/ascensions.json:257-259`, `:295-303`). |
| A7 HP zonder cijfer (The Shardback, The Zenith Sentinel, Terrath) legt de speckaart vast | **Klopt** | Precies deze drie hebben `"hp": null` (`server/plugins/ascendia/data/design/content.json:15`, `:43`, `:78`), en `content.json:2` zegt wat null betekent. Het balanskader `server/plugins/ascendia/balance/data/curve.json` bestaat nog niet. |
| A8 Aanvallen, droptabellen en stats komen uit de speckaart | **Klopt** | De ontwerpdata geeft per boss alleen sleutel, naam, HP, soort en slot, bijvoorbeeld Vexa (`server/plugins/ascendia/data/design/content.json:5-11`). TSPS heeft de haakpunten om dat te bouwen (deel 4). |
| A9 Tekst in het spel Engels; kaarten, specs en overleg Nederlands | **Klopt** | De regel staat in `.claude/rules/ascendia.md:60`. TSPS is Engels (bijvoorbeeld `core/net/packet/impl/ChatPacketListener.ts:17`). |
| A10 De paden en commando's in de kaarten zijn afgeleid, en de verkenning bevestigt ze | **Klopt niet** | De commando's kloppen (deel 12), maar een deel van de paden niet. **Paden: deels niet:** (1) 71 van de 156 plugin-paden, bij 70 taken, liggen drie mappen diep, waar een `.plugin.js` niet laadt (`PM:278`, `PM:2289-2298`); (2) `shops.json` staat in 'Mag wijzigen' van elf taken maar is gegenereerd (`server/scripts/import-osrs-shops.mjs:3-14`, `server/AGENTS.md:46-49`); (3) de skill voor screenshots werkt niet zoals beschreven (deel 9). Zie `paden.md`. |
| A11 Item-ids vanaf 51000 werken; onder 51000 blijft voor TSPS | **Klopt** | **Server:** het bereik is 50000 tot en met 65022 (`core/game/cache/CacheDefinitions.ts:797-798`), en het netwerk kan het aan (deel 3). Item 51000 werd gegeven en bleef na opnieuw inloggen bewaard (gedraaid, deel 12). **Client:** hetzelfde bereik (`client/custom/items/CustomItemRegistry.ts:22`), en de test `client/tests/custom-item-content.test.ts` met eigen items op 59500 en 59501 (`:27-28`) slaagt (gedraaid, deel 12). TSPS gebruikt nu 50000 tot 50002 (`server/data/definitions/custom-items.json:3`, `:40`, `:41`). **Niet gezien:** een echt eigen item op 51000 op het scherm. Dat kan pas met de eerste taak die items toevoegt (open vraag 1). |

## 15. Open vragen

Wat ik niet kon bevestigen. Ik heb het niet ingevuld.

1. **Een eigen item op 51000 in de client.** Kan pas als de eerste taak met items er is (R1-002). Dan ook nakijken: 'noted', placeholders en free-to-play (deel 3, risico's).
2. **Ids voor NPC's en objecten.** `id-blokken.json` verdeelt alleen item-ids. R0-007 legt blokken vast voor NPC's, objecten en modellen (punt 6 van die kaart). De ruimte is kleiner dan bij items: NPC's vanaf max(50000, het aantal NPC's in de cache), objecten alleen 63334 tot 65534, ongeveer 2200 ids (`CacheDefinitions.ts:921`). Hoeveel objecten en NPC's het hele ontwerp nodig heeft, weet ik niet.
3. **Damage buiten de gewone worp.** Gaan gif, recoil en scripted boss-damage ook door `onCombatHitDamage`? Niet nagegaan. Dat raakt de bonusfunctie voor damage.
4. **Drop rate op gedeelde tabellen.** De events van NpcDrops kunnen de gedeelde tabellen (gem table, rare drop table) niet versnellen, en een kans niet boven 100% brengen (`server/plugins/npcs/NpcDrops.plugin.js:698-706`, `:874-931`). Is dat genoeg voor de bonus tot 1000% van het ontwerp?
5. **Het vleugel-slot (R4-023).** Een nieuw slot vraagt waarschijnlijk wijzigingen aan de kern en de client (`core/game/model/container/impl/Equipment.ts:17-27`). Niet onderzocht hoe groot die zijn.
6. **De officiële client** (via de gateway) en eigen items: niets over gevonden. Eigen items gaan naar de browser-client via het pakket `GAMEMODE_DATA` (`docs/ARCHITECTURE.md:152-154`).
7. **Wie "Jowzo" was.** Het log toont een gewone inlog vanaf deze computer (`server/logs/server.log:18-27`). Wie die bediende en wat er in de chat stond, staat nergens: de server bewaart geen openbare chat. Zie `findings.md`.
8. **De officiële stijl van TSPS.** Prettier met 4 spaties of de 2 spaties van de code? Dit kan alleen TSPS zelf zeggen. Ik volg de code.
9. **Eigen items vanuit de plugin.** Een plugin kan item-regels uit een eigen bron aanmelden (`CacheDefinitions.ts:919-923`). Kunnen die ook stats, een slot en vlaggen dragen? Die worden nu alleen gezet voor `custom-items.json` (`server/plugins/items/ItemDefinitionLoader.plugin.js:462`). Als het kan, hoeven de 56 taken met items het gedeelde bestand niet te wijzigen.
