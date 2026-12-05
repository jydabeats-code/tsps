# Ascendia — roadmap

Dit is het bouwplan van Ascendia op TSPS, in zes releases en 195 taken. Het is geschreven voor twee lezers: voor jou, omdat jij elke taak start en goedkeurt, en voor Claude Code, dat elke taak uitvoert.

De taken leveren samen ongeveer 265 pull requests op. 15 taken doe je zelf. Dit plan vervangt de hoofdstukken 'Bouwen op TSPS met Claude Code' en 'Roadmap' uit het ontwerp-doc; het ontwerp zelf staat in `docs/ascendia/design.md`.

> **Voor Claude Code.** Dit bestand is het overzicht. Voor één taak lees je alleen haar kaart, met `node scripts/ascendia/status.mjs --taak <id>`, en je begint met `/ascendia-task <id>`. Ontbreken `.claude/hooks/` of `docs/ascendia/tasks/index.json`, stop dan en vraag de eigenaar het bouwpakket te installeren. Kies nooit zelf een taak.

## Wat waar staat

| Bestand | Wat het is | Wie het wijzigt, en hoe |
| --- | --- | --- |
| `docs/ascendia/roadmap.md` | Dit plan: spelregels, soorten taken, releases | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `docs/ascendia/tasks/R0.md` tot `R5.md` | De taakkaarten, één bestand per release | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `docs/ascendia/tasks/index.json` | Dezelfde taken, leesbaar voor de scripts en controles | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `docs/ascendia/design.md` | Het ontwerp: de bron voor alles wat custom is | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `docs/ascendia/verify.config.json` | De build- en testcommando's die `verify.mjs` draait | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `docs/ascendia/beschermd.json` | Gegenereerde bestanden van TSPS die niemand met de hand bewerkt | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `server/plugins/ascendia/data/design/` | Cijfers, sleutels, Climbs, namen en item-blokken als data | Claude Code op een branch `eigenaar/...`, met jouw akkoord |
| `specs/ascendia/` | Speckaarten: het detailontwerp per onderdeel | Claude Code schrijft; jouw akkoord op de merge keurt goed |
| `notes/ascendia/` | Verkenningen, bevindingen en voorstellen | Claude Code |
| `.claude/` | Regels, hooks, skills en de reviewer | Claude Code op een branch `eigenaar/...`, met jouw akkoord per bewerking |
| `.github/workflows/ascendia-guard.yml` | De controle 'Ascendia paden' | Claude Code op een branch `eigenaar/...`, met jouw akkoord per bewerking |
| `.github/workflows/ascendia-ci.yml` | De controle 'Ascendia CI' | Claude Code in taak R0-005, met jouw akkoord |
| `scripts/ascendia/` | Status, start, verify en de controles | Claude Code, alleen als de kaart het pad noemt, met jouw akkoord |

## Zo werk je ermee

1. Start Claude Code één keer in je map `tsps`: `claude`.
2. Typ `/ascendia-task`. Claude Code kiest de volgende taak, zet de juiste branch klaar, leest de kaart, maakt een plan en wacht op jouw akkoord. Een bepaalde taak kies je met `/ascendia-task R1-027`.
3. Na jouw akkoord bouwt het, test het, controleert het in het spel en opent een pull request met het bewijs.
4. Jij leest de pull request, opent de link onder 'Ready to test' en speelt het zelf.
5. Na jouw akkoord merget Claude Code de pull request. De taak telt dan als klaar; er is geen status die iemand met de hand bijhoudt.
6. Je typt `/clear` en weer `/ascendia-task` voor de volgende taak, in dezelfde sessie.

Bij een taak met twee fasen doe je dit twee keer: eerst voor de speckaart, dan voor de bouw. De speckaart is het moment waarop jij over mechanieken, cijfers en drops beslist.

`node scripts/ascendia/status.mjs` toont altijd wat klaar is en wat nu kan. Eén taak tegelijk is het veiligst. Wil je toch parallel werken, dan maakt `node scripts/ascendia/start.mjs <id>` per taak een eigen map met eigen poorten; kies dan geen twee taken die hetzelfde gedeelde bestand wijzigen, zoals `custom-items.json`; `status.mjs` en `start.mjs` waarschuwen daarvoor.

## Jij geeft akkoord, Claude Code doet het werk

Je werkt in één sessie. Claude Code doet alle taken, ook de taken 'met jouw akkoord' en de poorten. Het vraagt jouw akkoord op deze momenten:

| Moment | Wat er gebeurt |
| --- | --- |
| Het plan van een taak | Claude Code wacht tot jij akkoord geeft voordat het bouwt |
| Een bewerking van de controles, CI of de kern van TSPS | Alleen als de kaart het toestaat, en dan vraagt Claude Code per bewerking |
| Een bewerking van het ontwerp, de roadmap, de kaarten of de regels zelf | Alleen op een branch `eigenaar/<naam>`, en dan per bewerking |
| Een pull request mergen | Dat doe jij zelf op GitHub, met 'Squash and merge', als de checks groen zijn en jij het gespeeld hebt |
| Een taak afvinken | Dat doe jij zelf, bij taken met jouw akkoord en bij de poorten |
| Iets buiten de repository: GitHub-instellingen, een server, een betaling | Claude Code legt het voor; betalen en tekenen doe jij |

Een hook die om akkoord vraagt, bereikt je niet als de sessie in de automatische modus staat: dan keurt Claude Code de vraag zelf goed (R0-006). Daarom weigert de shell-wacht mergen en afvinken altijd; die doe jij zelf.

Wat altijd geweigerd wordt, ook met akkoord: geheimen en saves lezen of wijzigen, ook via de shell; force-push; rechtstreeks pushen naar `main`; mergen en afvinken door Claude Code; en pushen of een pull request openen terwijl iets rood is.

Wat alleen een mens kan, staat op de kaart met 'Jij:': spelen, kiezen, betalen, een jurist spreken, testers uitnodigen.

## De drie lagen

| Laag | Middel | Hoe hard |
| --- | --- | --- |
| Richtlijnen | `.claude/rules/ascendia.md`, de skills, en de regels van TSPS in `AGENTS.md` | Claude Code weegt ze |
| In de sessie afgedwongen | Deny-regels en vier hooks in `.claude/settings.json` | Claude Code weigert, of stuurt Claude terug |
| Buiten de sessie afgedwongen | De checks 'Ascendia CI' en 'Ascendia paden', de beschermde hoofdbranch en jouw review | Niet te omzeilen vanuit een sessie |

De vier hooks:

| Hook | Wanneer | Wat hij doet |
| --- | --- | --- |
| Bewerk-wacht | Vóór elke bewerking van een bestand | Weigert een bestand dat deze taak of sessie niet mag wijzigen |
| Shell-wacht | Vóór elk shell-commando | Weigert force-push, mergen, afvinken, elk commando dat `.env` of de saves noemt, en schrijven, verplaatsen of hernoemen van beschermde bestanden; laat `git push` en `gh pr create` pas door als `verify.mjs --push` groen is, en een pull request alleen met de taak-id in de titel |
| Stop-controle | Als Claude Code wil afronden | Loopt alle gewijzigde bestanden na, ook wat via een script veranderde, en draait `verify.mjs`. Is iets rood, dan stuurt hij Claude één keer terug met de reden. Een tweede stop laat hij door, zodat Claude jou iets kan vragen |
| Opmaak | Na elke bewerking | Formatteert met Prettier, zodra Prettier lokaal geïnstalleerd is |

'Ascendia paden' draait in de versie van `main`, niet in die van de pull request. Een pull request kan die controle dus niet zelf versoepelen.

Een hernoemd of verplaatst bestand telt in elke controle onder zijn oude én zijn nieuwe naam.

Geen van deze lagen maakt Claude Code foutloos. Ze maken fouten zichtbaar en klein, en ze voorkomen dat een fout ongemerkt op `main` komt. Ze zijn gemaakt tegen vergissingen, niet tegen kwade opzet: lees bij elke pull request de lijst met gewijzigde bestanden.

## De harde regels

| # | Regel | Hoe het wordt afgedwongen | Werkt vanaf |
| --- | --- | --- | --- |
| 1 | De kern van de server wordt niet gewijzigd buiten een kern-taak | Bewerk-wacht, poort op pushen, 'Ascendia paden' | Dag één |
| 2 | Gegenereerde databestanden worden nooit met de hand bewerkt | Bewerk-wacht en `check-scope`, zodra `beschermd.json` gevuld is | R0-004 |
| 3 | Het ontwerp, de roadmap en de kaarten wijzigen alleen op een branch `eigenaar/...`, met jouw akkoord | Bewerk-wacht, poort op pushen, 'Ascendia paden' | Dag één |
| 4 | Geen toegang tot `.env` en de saves | Deny-regels; de shell-wacht weigert elk commando dat ze noemt | Dag één |
| 5 | Een taak raakt alleen de bestanden op haar kaart | Bewerk-wacht en shell-wacht; Stop-controle en poort lopen alles na; 'Ascendia paden' met de regels van `main` | Dag één |
| 6 | Niets gaat de deur uit met een kapotte build of een falende test | Stop-controle, poort op `git push` en `gh pr create`, 'Ascendia CI' | Paden en namen dag één; build en tests na R0-004 |
| 7 | Niets gaat naar `main` zonder jou | Beschermde branch met verplichte checks; mergen doe jij zelf op GitHub; de shell-wacht weigert force-push, pushen naar `main` en mergen | R0-002 |
| 8 | Geen namen van de voorbeeldserver in code, data of spelerstekst | `check-lexicon`, met zelftest | Dag één |
| 9 | Elk slot loopt via het register | `check-unlocks` | R0-011 |
| 10 | Elke bonus loopt via de bonusfunctie | `check-bonus` | R0-013 |
| 11 | De gidsdata klopt: vaste ids, vier tot zes stappen, geen geluk op een Climb | `check-guide` | R0-016 |
| 12 | De regels zelf wijzigen alleen met jouw akkoord | Bewerk-wacht op `.claude/`, `.gitignore` en 'Ascendia paden': alleen op een branch `eigenaar/...`, per bewerking; 'Ascendia paden' weigert ze in CI op elke andere branch | Dag één |
| 13 | Elke pull request draagt de id van zijn taak | Shell-wacht op `gh pr create` | Dag één |

Formatteren staat hier niet bij. TSPS heeft een Prettier-instelling maar levert Prettier niet mee; de verkenning in R0-003 zoekt uit hoe TSPS formatteert. De opmaak-hook doet niets tot Prettier lokaal gevonden wordt.

Elke regel krijgt in release 0 een proef. In R0-006 en R0-026 probeert Claude Code de regels op jouw verzoek te breken; in de poort R0-029 doe je zelf de proef op CI.

## Branches, fasen en bewijs

- **Branch.** `asc/<id><fase>-<naam>`, bijvoorbeeld `asc/R1-027a-vexa` en daarna `asc/R1-027b-vexa`. Een taak met één pull request heeft geen fase-letter. `start.mjs` maakt de branch; Claude Code maakt er zelf nooit een.
- **Fase a, de speckaart.** Eén bestand onder `specs/ascendia/`. Jouw merge is de goedkeuring. De bouw mag de speckaart daarna niet meer wijzigen; een wijziging is een nieuwe speckaart-ronde.
- **Fase b, de bouw.** Alleen de paden op de kaart.
- **Committen.** Alleen de bestanden van de taak, met `git add <pad>`. De server en de testtools schrijven zelf ook bestanden.
- **Titels.** Elke commit en de pull request beginnen met de id en de fase tussen haken: `[R1-027b] Vexa: fight and arena`. Daaruit leest `status.mjs` wat klaar is. Merge met 'Squash and merge', dan staat die titel op `main`.
- **Bewijs.** Elke pull request toont de commando's met hun uitvoer, en de screenshots die de kaart vraagt. 'Alle tests slagen' zonder uitvoer telt niet.
- **Item-ids.** Een taak die items toevoegt, heeft een eigen blok van 100 ids; de kaart noemt het. Zo botsen parallelle taken niet.
- **Buiten de taak.** Wat Claude Code tegenkomt en niet bij de taak hoort, komt in `notes/ascendia/findings.md`, niet in de pull request.
- **Vastlopen.** Is het ontwerp of de speckaart onduidelijk, mist er een pad op de kaart, of vraagt iets een wijziging aan de kern, dan stopt Claude Code en legt het aan jou voor. Het verzint niets.

## Soorten taken

Elke kaart noemt haar soort. De soort bepaalt de vaste punten die op elke kaart van die soort terugkomen; de kaart zelf voegt de eigen punten toe.

### Met jouw akkoord

Claude Code doet deze stappen zelf en vraagt jouw akkoord vóór elke stap die iets verandert: op GitHub, op een server, in het ontwerp of de regels. Wat alleen een mens kan, zoals spelen, betalen of een jurist spreken, staat erbij met 'Jij:'. Afvinken doe jij, met `node scripts/ascendia/status.mjs klaar <id>`, als alle stappen gedaan zijn; Claude Code zegt wanneer.

### Poort

De afsluiting van een release. Claude Code loopt de lijst na, draait de controles en zet alles klaar; jij speelt zelf en geeft akkoord. Pas daarna vink jij af en begint de volgende release.

### Verkenning

Alleen lezen en opschrijven. Eén pull request met alleen bestanden onder `notes/ascendia/`. Geen code.

Altijd onder 'Klaar als':

- Elke bewering in de notitie noemt het bestand en de regel waar ze op steunt.
- Wat niet te bevestigen was, staat er als open vraag, niet als gok.

### Proef

Claude Code probeert op jouw verzoek een harde regel te breken. De software hoort te weigeren. Het verslag komt in `notes/ascendia/proeven.md`.

Altijd onder 'Klaar als':

- Per regel staat er: wat er geprobeerd is, de letterlijke weigering, en of de regel hield.
- Een regel die niet hield, is een bevinding met een voorstel; de taak is dan niet klaar.

### Speckaart

Een ontwerpkaart voor iets groots. Eén pull request met alleen de speckaart. Jouw merge is de goedkeuring.

Altijd onder 'Klaar als':

- De speckaart volgt `docs/ascendia/sjablonen/speckaart.md` en laat geen veld leeg.
- Elk cijfer past binnen het balanskader, of de kaart zegt waarom niet.
- Elke naam staat in het lexicon; een nieuwe naam staat apart onder 'Nieuwe namen' ter goedkeuring.

### Raamwerk

Een bouwsteen waar andere taken op leunen. Eén pull request, na een goedgekeurd plan.

Altijd onder 'Klaar als':

- Er zijn tests voor elk punt onder 'Klaar als', en ze falen als je de bijbehorende code weghaalt.
- Slaat dit onderdeel iets per speler op, dan gebruikt het benoemde attributen volgens de regels van TSPS en overleeft het uitloggen.
- Gebruiken andere plugins dit onderdeel, dan doen ze dat via een beschreven API of custom events, niet via losse requires.

### Controle

Een script dat de regels bewaakt. Elke bewerking onder `scripts/ascendia/` vraagt jouw akkoord. Eén pull request, na een goedgekeurd plan.

Altijd onder 'Klaar als':

- Een fout noemt het bestand, de regel en wat er moet gebeuren.
- Is de controle een script in `scripts/ascendia/checks/`, dan heeft ze een zelftest: `--zelftest` geeft groen op `fixtures/<naam>/goed/` en rood op `fixtures/<naam>/fout/`. `verify.mjs` draait die zelftest vanzelf mee.
- De controle draait vanzelf mee in `node scripts/ascendia/verify.mjs`, en daarmee in de Stop-hook, de poort op pushen en CI.
- Op de huidige hoofdbranch is de controle groen, of de pull request zegt precies wat ze vindt en waarom dat terecht is.

### Workflow

De CI van de fork. Elke bewerking onder `.github/` vraagt jouw akkoord. Eén pull request, na een goedgekeurd plan.

Altijd onder 'Klaar als':

- De workflow is gedraaid op deze pull request in de fork; de link naar de run staat in de pull request.

### Systeem

Een spelsysteem. Twee fasen: speckaart (a), dan bouw (b).

Altijd onder 'Klaar als':

- Fase a: de speckaart is door de eigenaar samengevoegd.
- Heeft het systeem een sleutel, dan is elke ingang aangesloten via het register; zonder sleutel weigert die met de slot-melding.
- Geeft het systeem een bonus op damage of drop rate, dan loopt die via de bonusfunctie; het systeem telt zelf niets op.
- Voortgang is opgeslagen met benoemde attributen en overleeft uitloggen.
- Het systeem heeft een tegel in The Ascent, en een Trail als de speckaart die beschrijft.
- Tests dekken de hoofdhandeling, opslaan en laden, en bij een sleutel: slot dicht en slot open.

Standaard onder 'Controle in het spel':

1. Heeft het systeem een sleutel: een testspeler zonder die sleutel probeert het te openen en wordt geweigerd, met de slot-melding.
2. Een testspeler doet de hoofdhandeling; `::asc info` of `observe` toont het resultaat.
3. Uitloggen en inloggen: de voortgang staat er nog.
4. Screenshot van het scherm en van de tegel in de gids.

### Boss

Een boss buiten de raids. Twee fasen: speckaart (a), dan bouw (b).

Altijd onder 'Klaar als':

- Fase a: de speckaart is samengevoegd, met mechanieken, stats, droptabel, companion, log en arena.
- De boss heeft de HP uit de kaart en de aanvallen uit de speckaart.
- Zonder de sleutel weigert elke ingang: de teleport, de arena, en de private chamber als de boss er een heeft.
- Een kill verhoogt de teller en telt voor elke gidsstap die deze boss noemt.
- De boss heeft een collection log, een companion als zeldzame drop en een tegel in The Ascent.
- Drops lopen via de bonusfunctie; tests bewijzen dat elke drop uit de tabel van de speckaart komt.

Standaard onder 'Controle in het spel':

1. Een testspeler met `::asc set` op één Ascension te weinig probeert de teleport: geweigerd, met de slot-melding.
2. Met de juiste Ascension komt hij binnen en verslaat hij de boss (HP verlaagd met `set_npc_hitpoints`): teller en gidsstap tellen (`::asc info`).
3. Screenshot van de arena en van de tegel in de gids.

### Minigame

Een minigame of activiteit. Twee fasen: speckaart (a), dan bouw (b).

Altijd onder 'Klaar als':

- Fase a: de speckaart is samengevoegd, met verloop, beloningen en wat er gebeurt bij uitloggen.
- Zonder de sleutel weigert de ingang met de slot-melding.
- Een ronde start, loopt en eindigt zoals de speckaart beschrijft, ook als een speler halverwege uitlogt of sterft.
- Beloningen en valuta komen aan, en lopen via de bonusfunctie waar dat geldt.
- De minigame heeft een tegel in The Ascent en een Trail.

Standaard onder 'Controle in het spel':

1. Testspeler zonder de sleutel probeert binnen te gaan: geweigerd.
2. Testspeler met de sleutel speelt een ronde tot het eind; beloning en teller kloppen.
3. Uitloggen midden in een ronde: de speler staat daarna veilig buiten.
4. Screenshot van de minigame en van de tegel in de gids.

### Gear

Items, recepten en bonussen. Twee fasen: speckaart (a), dan bouw (b).

Altijd onder 'Klaar als':

- Fase a: de speckaart is samengevoegd, met stats per stuk, recepten en bronnen, binnen het balanskader.
- Elk item is een rij in het custom-items-bestand, binnen het id-blok van Ascendia.
- De recepten werken bij The Anvil met de kans uit de speckaart, en vragen de sleutel die de speckaart noemt.
- Een setbonus of een bonus op een wapen loopt via de bonusfunctie.
- Is het een set, dan telt een volledige set voor `own_set`-stappen in de gids.

Standaard onder 'Controle in het spel':

1. Een testspeler krijgt de onderdelen, smeedt elk stuk en draagt het; `observe` toont de stats.
2. Zonder de sleutel die de speckaart noemt, weigert The Anvil het recept.
3. Screenshot van de gedragen gear en van het recept bij The Anvil.

### Gebied

Een plek in de wereld. Twee fasen: speckaart (a), dan bouw (b).

Altijd onder 'Klaar als':

- Fase a: de speckaart is samengevoegd, met de gekozen regio, de coördinaten en wat er geplaatst wordt.
- Het gebied is een `Area` volgens de regels van TSPS, met eigen regels voor teleporteren en aanvallen waar de speckaart dat vraagt.
- Elke bestemming staat in de teleport-interface, met het juiste slot of zonder slot als het ontwerp dat zegt.
- NPC's, objecten en spawns staan er en reageren.

Standaard onder 'Controle in het spel':

1. Testspeler teleporteert erheen en loopt de route uit de speckaart met `travel_to`.
2. Elke NPC en elk object uit de speckaart reageert op zijn eerste optie.
3. Screenshot van het gebied vanaf het aankomstpunt.

### Balansronde

De simulatie draait over de hele release. Eén pull request met het rapport en de voorgestelde aanpassingen.

Altijd onder 'Klaar als':

- Het rapport toont per Ascension de inkomsten en sinks per uur, en de tijd per boss.
- Elke afwijking van het balanskader is een voorstel met het oude en het nieuwe cijfer.
- Aanpassingen aan cijfers staan in dezelfde pull request en raken alleen databestanden.

### Upstream-merge

De nieuwste versie van TSPS binnenhalen. Branch `sync/<datum>`. Conflicten in bestanden van TSPS worden opgelost naar hun kant.

Altijd onder 'Klaar als':

- De build en alle Ascendia-tests zijn groen na de merge.
- Elk conflict staat in de pull request, met hoe het is opgelost.
- Geen eigen wijziging aan bestanden van TSPS is verloren gegaan zonder dat het in de pull request staat.

Standaard onder 'Controle in het spel':

1. Een testspeler logt in, opent de gids en doet één teleport: alles werkt als voor de merge.


## De releases

Een release begint pas als de poort van de vorige is afgevinkt. Binnen een release bepalen de afhankelijkheden de volgorde.

### Release 0 — Fundament

De vangrails staan en zijn bewezen, vóór er één boss bestaat: de regels, de controles, het register, de bonusfunctie en The Ascent als raamwerk.

**De poort:** Elke harde regel is bewezen, en één proef-slot werkt van gids tot weigering.

Kaarten: `docs/ascendia/tasks/R0.md`

| Id | Taak | Soort | Hangt af van |
| --- | --- | --- | --- |
| R0-001 | Fork maken en het bouwpakket installeren | Met jouw akkoord | — |
| R0-002 | GitHub beveiligen: beschermde hoofdbranch, CODEOWNERS en verplichte checks | Met jouw akkoord | R0-001 |
| R0-003 | TSPS verkennen en de aannames van deze roadmap bevestigen | Verkenning | R0-001 |
| R0-004 | Aannames en paden bijwerken na de verkenning | Met jouw akkoord | R0-003 |
| R0-005 | CI laten slagen op de fork | Workflow | R0-004 |
| R0-006 | Proef: de regels in de sessie houden stand | Proef | R0-004 |
| R0-007 | Het plugin-skelet van Ascendia en het laden van de ontwerpdata | Raamwerk | R0-004 |
| R0-008 | Tellers: één plek die bijhoudt wat een account gedaan heeft | Raamwerk | R0-007 |
| R0-009 | Het register: sleutels en sloten op één plek | Raamwerk | R0-008 |
| R0-010 | Guards en de slot-melding voor elke soort ingang | Raamwerk | R0-009 |
| R0-011 | Controle `check-unlocks` | Controle | R0-010 |
| R0-012 | De bonusfunctie: één som voor damage en drop rate | Raamwerk | R0-007 |
| R0-013 | Controle `check-bonus` | Controle | R0-012 |
| R0-014 | De stappen-motor: dertien staptypes | Raamwerk | R0-008 |
| R0-015 | Ascensions, Climbs, tegels en Trails | Raamwerk | R0-014, R0-009 |
| R0-016 | Controle `check-guide` | Controle | R0-015 |
| R0-017 | Het gidsscherm | Raamwerk | R0-015 |
| R0-018 | De vastgepinde stap en 'breng me erheen' | Raamwerk | R0-017, R0-030 |
| R0-019 | Highgate, de basis: regio, start, bank en Warden Elyra | Gebied (a+b) | R0-007, R0-017 |
| R0-020 | De vier modi en het keuzescherm | Systeem (a+b) | R0-007 |
| R0-021 | De eerste tien minuten: rondleiding en starterkit | Raamwerk | R0-019, R0-020, R0-018 |
| R0-022 | Controle `check-design` | Controle | R0-015, R0-012 |
| R0-023 | Het balanskader: de krachtcurve per Ascension | Speckaart | R0-003 |
| R0-024 | De balans-simulatie | Raamwerk | R0-023, R0-012 |
| R0-025 | Het proef-slot: van gids tot weigering, bewezen in het spel | Raamwerk | R0-010, R0-018, R0-019 |
| R0-026 | Proef: de controles vangen wat ze moeten vangen | Proef | R0-005, R0-011, R0-013, R0-016, R0-022, R0-025 |
| R0-027 | Skills aanscherpen met wat release 0 geleerd heeft | Met jouw akkoord | R0-025 |
| R0-028 | Eerste upstream-merge als oefening | Upstream-merge | R0-026 |
| R0-029 | Poort van release 0 | Poort | R0-006, R0-026, R0-021, R0-024, R0-027, R0-028, R0-002, R0-033 |
| R0-030 | Trails met een soort, keuzes en een bewaarde voltooiing | Raamwerk | R0-015, R0-016 |
| R0-031 | Speckaart: de beloningen van de Milestones van de tien Ascensions | Speckaart | R0-023 |
| R0-032 | Milestones: voltooid, opgehaald en één keer belonen | Raamwerk | R0-018, R0-019, R0-030, R0-031 |
| R0-033 | Het gidsscherm in drie delen: Ascensions, Trails en Pinned | Raamwerk | R0-018, R0-030, R0-032 |

### Release 1 — Ascension I tot III

Een nieuw account speelt van de eerste login tot en met de eerste echte boss: trainen, smeden, Slayer, skilling, Boons, Bastion Watch, companions, handel, Vexa en de wereldboss.

**De poort:** Een nieuw account speelt zonder hulp van de start tot en met Vexa. Besloten alfa.

Kaarten: `docs/ascendia/tasks/R1.md`

| Id | Taak | Soort | Hangt af van |
| --- | --- | --- | --- |
| R1-001 | Onderzoek: levels boven 99 en het XP-plafond | Verkenning | R0-029 |
| R1-002 | Valuta als data, met de acht soorten van release 1 actief | Raamwerk | R0-029 |
| R1-003 | Het teleport-netwerk en de teleport-interface met sloten | Raamwerk | R0-029 |
| R1-004 | De trainingsvelden: monsters voor Ascension I tot III | Gebied (a+b) | R1-003, R1-002 |
| R1-005 | Forging en The Anvil | Systeem (a+b) | R1-002, R1-003 |
| R1-006 | Gear, trede Start: Ironbark, Duskweave en Stormhide | Gear (a+b) | R1-005, R1-004 |
| R1-007 | Presets | Systeem (a+b) | R0-029 |
| R1-008 | Outfits | Systeem (a+b) | R0-029 |
| R1-009 | Slayer: de lijst Field, de meesters en de puntenwinkel | Systeem (a+b) | R1-004, R1-002 |
| R1-010 | Slayer-streak, streak ward, hunt keys en de Keymaster's Coffer | Systeem (a+b) | R1-009 |
| R1-011 | Collection logs met beloningen bij mijlpalen | Systeem (a+b) | R0-029 |
| R1-012 | The Ledger: profiel, bonussen en voortgang | Systeem (a+b) | R1-002 |
| R1-013 | Greenhollow Glade | Gebied (a+b) | R1-003 |
| R1-014 | Ironvein Quarry | Gebied (a+b) | R1-003 |
| R1-015 | Silverfin Ponds | Gebied (a+b) | R1-003 |
| R1-016 | Cutpurse marks, Skyfowl hunting, Building sites en de Spire-baan | Gebied (a+b) | R1-003, R0-019 |
| R1-017 | Glyphcrafting | Systeem (a+b) | R1-003 |
| R1-018 | De Gatherer's Ledger, briefpapier en dozen | Systeem (a+b) | R1-013, R1-014, R1-015 |
| R1-019 | Skill-highscores in het spel | Systeem (a+b) | R0-029 |
| R1-020 | Boons | Systeem (a+b) | R1-005 |
| R1-021 | Bastion Watch: Standard | Minigame (a+b) | R1-002, R1-003 |
| R1-022 | Bastion Watch: de boss-golven op 25, 50, 75 en 100 | Raamwerk | R1-021 |
| R1-023 | Bastion Watch: Bastion marks, Watch tickets, de winkel en de Hallowed ring | Raamwerk | R1-022 |
| R1-024 | Companions: het Lead-slot en tiers tot 10 | Systeem (a+b) | R1-011 |
| R1-025 | Wisp, de skilling-companion | Systeem (a+b) | R1-024, R1-013 |
| R1-026 | De Market Board | Systeem (a+b) | R1-002, R0-019 |
| R1-027 | Vexa, the Dune Matriarch | Boss (a+b) | R1-003, R1-011, R1-024, R1-006 |
| R1-028 | Weapon Attunement: levels 1 tot 45 en vijf technieken | Systeem (a+b) | R1-006 |
| R1-029 | Private chambers | Systeem (a+b) | R1-027 |
| R1-030 | The Shardback, de wereldboss | Boss (a+b) | R1-027 |
| R1-031 | De winkels van Highgate en Hunters' Hall | Raamwerk | R1-002, R0-019, R1-009 |
| R1-032 | Annals: het raamwerk | Systeem (a+b) | R0-029 |
| R1-033 | Annals: de taken voor de content van release 1 | Raamwerk | R1-032, R1-027, R1-023, R1-010, R1-020 |
| R1-034 | De Trails voor de vijftien skills | Raamwerk | R1-013, R1-014, R1-015, R1-016, R1-017 |
| R1-035 | De Climbs van Ascension I, II en III van begin tot eind | Raamwerk | R1-005, R1-007, R1-010, R1-006, R1-020, R1-022, R1-028, R1-026, R1-029, R1-030, R1-034, R1-012, R1-008, R1-031, R1-025, R1-018, R1-019, R1-033 |
| R1-036 | De alfa-server: hosting, back-ups en toegang voor testers | Met jouw akkoord | R0-029 |
| R1-037 | Balansronde van release 1 | Balansronde | R1-035 |
| R1-038 | Upstream-merge vóór de poort | Upstream-merge | R1-037 |
| R1-039 | Poort van release 1: besloten alfa | Poort | R1-038, R1-036, R1-001 |

### Release 2 — Ascension IV en V

Samenspel en de middenfase: Orders, de eerste twee raids, Siege, de sterrenbosses, The Zenith Trial, en de systemen emblems, halos en wards.

**De poort:** Beide raids zijn solo en met zes spelers gehaald. Alfa met raids.

Kaarten: `docs/ascendia/tasks/R2.md`

| Id | Taak | Soort | Hangt af van |
| --- | --- | --- | --- |
| R2-001 | Orders: een vaste groep tot twaalf spelers | Systeem (a+b) | R1-039 |
| R2-002 | Order Bond, weektaken, de kist en de streak | Raamwerk | R2-001 |
| R2-003 | Het raid-raamwerk: party, instantie, eigen roll, standen en meelopen | Systeem (a+b) | R1-039 |
| R2-004 | The Skyhold: de speckaart van de hele raid | Speckaart | R2-003 |
| R2-005 | The Skyhold: de kamers | Raamwerk | R2-004 |
| R2-006 | The Skyhold: de eindboss | Raamwerk | R2-005 |
| R2-007 | The Skyhold: beloningen, Hard en Expert | Raamwerk | R2-006 |
| R2-008 | Rimevault: de speckaart van de hele raid | Speckaart | R2-003 |
| R2-009 | Rimevault: de kamers | Raamwerk | R2-008 |
| R2-010 | Rimevault: de eindboss | Raamwerk | R2-009 |
| R2-011 | Rimevault: beloningen | Raamwerk | R2-010 |
| R2-012 | Bastion Watch: Siege met zes decrees | Minigame (a+b) | R1-039 |
| R2-013 | Bastion Watch: de Daily Watch | Raamwerk | R2-012 |
| R2-014 | Het Elite-slot en de elf hulp-companions | Systeem (a+b) | R1-039 |
| R2-015 | Slijtage: gear die vergaat door combat-tijd | Raamwerk | R1-039 |
| R2-016 | The Colossi | Boss (a+b) | R1-039 |
| R2-017 | De Colossus staffs | Gear (a+b) | R2-016 |
| R2-018 | The Lunar Wardens: Crimson, Azure en Umbral | Boss (a+b) | R2-015 |
| R2-019 | Lunarite en de lunar swords | Gear (a+b) | R2-018 |
| R2-020 | The Starborn | Boss (a+b) | R2-018 |
| R2-021 | The Zenith Trial | Minigame (a+b) | R1-039 |
| R2-022 | The Zenith Sentinel | Boss (a+b) | R2-021 |
| R2-023 | The Proving Pit | Minigame (a+b) | R1-039 |
| R2-024 | Skirmishes | Minigame (a+b) | R1-039 |
| R2-025 | Emblems en de emblem satchel | Systeem (a+b) | R1-039 |
| R2-026 | Halos | Systeem (a+b) | R1-039 |
| R2-027 | Wards | Systeem (a+b) | R2-026 |
| R2-028 | Eternal boons | Systeem (a+b) | R1-039 |
| R2-029 | Gear, trede Midden: Wyrmscale, Tidecaller, Prismshard en Aetherite | Gear (a+b) | R2-016, R2-007, R2-011 |
| R2-030 | Annals: de taken voor de content van release 2 | Raamwerk | R2-007, R2-011, R2-020, R2-022, R2-002 |
| R2-031 | De Climbs van Ascension IV en V van begin tot eind | Raamwerk | R2-002, R2-007, R2-011, R2-013, R2-014, R2-017, R2-019, R2-020, R2-022, R2-023, R2-024, R2-025, R2-027, R2-028, R2-029, R2-030 |
| R2-032 | Balansronde van release 2 | Balansronde | R2-031 |
| R2-033 | Upstream-merge vóór de poort | Upstream-merge | R2-032 |
| R2-034 | Poort van release 2: alfa met raids | Poort | R2-033 |

### Release 3 — Ascension VI en VII

De late fase en de economie: Alpha-Slayer, de derde raid, de drie reuzen, The Tithe Vault en de wekelijkse momenten.

**De poort:** De balans-simulatie blijft binnen de afgesproken grenzen. Open bèta.

Kaarten: `docs/ascendia/tasks/R3.md`

| Id | Taak | Soort | Hangt af van |
| --- | --- | --- | --- |
| R3-001 | Slayer: de lijst Alpha en de keuze van lijst | Systeem (a+b) | R2-034 |
| R3-002 | The Gravewarden | Boss (a+b) | R3-001 |
| R3-003 | The Obsidian Wyrm | Boss (a+b) | R2-034 |
| R3-004 | The Maelstrom: de speckaart van de hele raid | Speckaart | R2-003, R2-034 |
| R3-005 | The Maelstrom: de kamers | Raamwerk | R3-004 |
| R3-006 | The Maelstrom: de eindboss | Raamwerk | R3-005 |
| R3-007 | The Maelstrom: beloningen en de Maelstrom-winkel | Raamwerk | R3-006 |
| R3-008 | Het Empowered-slot en companion-fusie | Systeem (a+b) | R2-034 |
| R3-009 | Wheel of Stars | Minigame (a+b) | R2-034 |
| R3-010 | Maulgar the Devourer | Boss (a+b) | R2-034 |
| R3-011 | De Devourer-set | Gear (a+b) | R3-010 |
| R3-012 | The Venomcrest Hydra | Boss (a+b) | R2-034 |
| R3-013 | Venomcrest: de set en de claws | Gear (a+b) | R3-012 |
| R3-014 | Terrath, the Living Mountain | Boss (a+b) | R2-034 |
| R3-015 | The Tithe Vault en de Tithe Store | Systeem (a+b) | R2-034 |
| R3-016 | Tithe Rounds | Minigame (a+b) | R3-015 |
| R3-017 | The High Auction | Systeem (a+b) | R2-034 |
| R3-018 | The Sunday Draw | Systeem (a+b) | R2-034 |
| R3-019 | Wishkeeper's Gifts | Systeem (a+b) | R2-034 |
| R3-020 | Gear, trede Laat: Umbral, Skyforged, Abyssal en Forsworn | Gear (a+b) | R3-001, R3-007, R3-003 |
| R3-021 | De Crown en de Ring of Ascendia | Gear (a+b) | R3-015, R3-019 |
| R3-022 | Elite chambers | Systeem (a+b) | R2-034 |
| R3-023 | De Offering Brazier | Systeem (a+b) | R2-034 |
| R3-024 | Away mode | Raamwerk | R2-034 |
| R3-025 | Bulk openen | Raamwerk | R2-034 |
| R3-026 | De vriendenlijst met wereld, activiteit en Order | Raamwerk | R2-034 |
| R3-027 | AFK-controle bij bosses en één account per speler | Systeem (a+b) | R2-034 |
| R3-028 | Annals: de taken voor de content van release 3 | Raamwerk | R3-007, R3-014, R3-012, R3-010, R3-016 |
| R3-029 | De Climbs van Ascension VI en VII van begin tot eind | Raamwerk | R3-002, R3-007, R3-008, R3-009, R3-011, R3-013, R3-014, R3-016, R3-017, R3-018, R3-021, R3-020, R3-022, R3-023, R3-024, R3-025, R3-026, R3-027, R3-028 |
| R3-030 | Open bèta voorbereiden: website, regels en meldpunt | Met jouw akkoord | R2-034 |
| R3-031 | Balansronde van release 3 | Balansronde | R3-029 |
| R3-032 | Upstream-merge vóór de poort | Upstream-merge | R3-031 |
| R3-033 | Poort van release 3: open bèta | Poort | R3-032, R3-030 |

### Release 4 — Ascension VIII tot X

Het eindspel en de launch: de laatste twee raids, Contracts, de Ancient Hunt, The Infernal Regent, The First Sovereign, alle Annals en alles wat een live server nodig heeft.

**De poort:** Een testaccount haalt Ascension X zonder hulp van een beheerder. Launch.

Kaarten: `docs/ascendia/tasks/R4.md`

| Id | Taak | Soort | Hangt af van |
| --- | --- | --- | --- |
| R4-001 | Sanctum of Echoes: de speckaart van de hele raid | Speckaart | R3-033 |
| R4-002 | Sanctum of Echoes: de Echo Hall | Raamwerk | R4-001 |
| R4-003 | Sanctum of Echoes: Morvane | Raamwerk | R4-002 |
| R4-004 | Sanctum of Echoes: the Twin Sirens | Raamwerk | R4-002 |
| R4-005 | Sanctum of Echoes: Calderis | Raamwerk | R4-002 |
| R4-006 | Sanctum of Echoes: Lady Nyxara | Raamwerk | R4-002 |
| R4-007 | Sanctum of Echoes: de zeldzame tafel, Spirit points en de winkel | Raamwerk | R4-003, R4-004, R4-005, R4-006 |
| R4-008 | Contracts | Systeem (a+b) | R4-007 |
| R4-009 | The Warfields: de speckaart van de hele raid | Speckaart | R3-033 |
| R4-010 | The Warfields: het eiland en de zes war-camps | Raamwerk | R4-009 |
| R4-011 | The Warfields: war gear, draughts en War tokens | Raamwerk | R4-010 |
| R4-012 | The Warfields: Brakkar, Vel'Sharra en High Marshal Idris | Raamwerk | R4-011 |
| R4-013 | The Warfields: the Stonehide, Ky'Zuul en Aelira | Raamwerk | R4-012 |
| R4-014 | The Warfields: crests, de Warlord-set en de stand Hard | Raamwerk | R4-013 |
| R4-015 | Bastion Watch: Last Stand | Minigame (a+b) | R3-033 |
| R4-016 | The Ancient Hunt: de speckaart | Speckaart | R3-033 |
| R4-017 | The Ancient Hunt: de eerste zeven wezens | Raamwerk | R4-016 |
| R4-018 | The Ancient Hunt: de laatste zes wezens | Raamwerk | R4-017 |
| R4-019 | The Ancient Hunt: de Codex, de Circle, het Regent-zegel en de winkel | Raamwerk | R4-018 |
| R4-020 | The Infernal Regent | Boss (a+b) | R4-019 |
| R4-021 | Het Huntsman's Grimoire | Systeem (a+b) | R4-019 |
| R4-022 | Infernal Devourer | Gear (a+b) | R4-020 |
| R4-023 | Het vleugel-slot | Systeem (a+b) | R3-033 |
| R4-024 | The First Sovereign | Boss (a+b) | R4-020, R4-023 |
| R4-025 | De Sovereign's Edge en de Sovereign's wings | Gear (a+b) | R4-024 |
| R4-026 | De Dawnbringer sword en crossbow | Gear (a+b) | R4-019 |
| R4-027 | Annals: alle zeven boeken en vier rangen compleet | Raamwerk | R4-007, R4-014, R4-024, R4-021 |
| R4-028 | De Mantle of Ascendia en de titel Ascended | Systeem (a+b) | R4-027, R4-024 |
| R4-029 | Highscores: kills, snelste clears en de export voor de site | Systeem (a+b) | R3-033 |
| R4-030 | Beheer: sancties, logboek en terugdraaien | Systeem (a+b) | R3-033 |
| R4-031 | De Climbs van Ascension VIII, IX en X van begin tot eind | Raamwerk | R4-008, R4-014, R4-015, R4-022, R4-025, R4-026, R4-028, R4-021, R4-029 |
| R4-032 | Belastingproef en beveiligingsronde | Raamwerk | R4-031, R4-030 |
| R4-033 | De productieserver: hosting, back-ups, bewaking en een noodplan | Met jouw akkoord | R3-033 |
| R4-034 | De site met speel-link, regels en highscores | Met jouw akkoord | R4-029 |
| R4-035 | Balansronde van release 4 | Balansronde | R4-031 |
| R4-036 | Upstream-merge vóór de poort | Upstream-merge | R4-035, R4-032 |
| R4-037 | Poort van release 4: launch | Poort | R4-036, R4-033, R4-034 |

### Release 5 — Eras en store

Het eerste seizoen en, alleen na een juridische toets, de supporters en de store.

**De poort:** De juridische toets is gedaan, en de store kan uit zonder dat er iets breekt.

Kaarten: `docs/ascendia/tasks/R5.md`

| Id | Taak | Soort | Hangt af van |
| --- | --- | --- | --- |
| R5-001 | De juridische toets van store, ranks en kans-pakketten | Met jouw akkoord | R4-037 |
| R5-002 | Het Era-raamwerk: één plugin per Era, aan en uit per wereld | Systeem (a+b) | R4-037 |
| R5-003 | Era of Beasts: de speckaart van de hele Era | Speckaart | R5-002 |
| R5-004 | Era of Beasts: het gebied en de monsters | Raamwerk | R5-003 |
| R5-005 | Era of Beasts: de zes rangen en Era pact points | Raamwerk | R5-004 |
| R5-006 | Era of Beasts: de Era Altar en prestige | Raamwerk | R5-005 |
| R5-007 | Era of Beasts: de drie Era Legends | Raamwerk | R5-004 |
| R5-008 | Era of Beasts: de zes moeilijkheden van de Era Legends | Raamwerk | R5-007 |
| R5-009 | De Hexbound-set | Gear (a+b) | R5-004 |
| R5-010 | De Era Pass: 30 tiers, Iron en Gilded | Systeem (a+b) | R5-005 |
| R5-011 | De Era-Trail, het Era-boek van de Annals en de rang Vanquisher | Raamwerk | R5-006, R5-008, R5-009, R5-010 |
| R5-012 | De negen supporter-ranks en Patron's Rest | Systeem (a+b) | R5-001 |
| R5-013 | De store-plugin, Ascendia credits en `::claim` | Systeem (a+b) | R5-001 |
| R5-014 | Stemmen en `::claimvote` | Systeem (a+b) | R4-037 |
| R5-015 | De Patron Scroll, de Radiant Cache, de Ancient Cache en de Gilded Era Pass | Raamwerk | R5-013, R5-012, R5-010 |
| R5-016 | Hidden caches in Highgate | Raamwerk | R4-037 |
| R5-017 | Balansronde van release 5 | Balansronde | R5-011, R5-016, R5-014 |
| R5-018 | Upstream-merge vóór de poort | Upstream-merge | R5-017 |
| R5-019 | Poort van release 5 | Poort | R5-018, R5-001 |


## Doorlopend werk

- **Upstream-merge.** Elke release sluit af met een merge van TSPS. Doe het vaker als je wilt, met `/ascendia-sync-upstream`; hoe langer je wacht, hoe groter de conflicten.
- **Bevindingen.** `notes/ascendia/findings.md` groeit. Loop het bij elke poort door en maak er taken van of streep ze weg.
- **Een kaart of het ontwerp wijzigen.** Zeg Claude Code wat er moet veranderen. Het werkt op een branch `eigenaar/<naam>`, vraagt per bewerking jouw akkoord, en houdt `index.json` en de kaart gelijk.
- **Een taak toevoegen.** Geef haar het volgende vrije nummer in haar release. Hernummer nooit: de ids staan in commits en pull requests.
- **Afvinken.** Eigenaar-taken en poorten vink je af met `node scripts/ascendia/status.mjs klaar <id>`. Dat geldt voor de clone waarin je het doet. Claude Code mag dat niet; het zegt wanneer het kan.

## Wat deze roadmap niet kan

- **Hij kent TSPS alleen van papier.** De paden en voorbeelden zijn afgeleid uit de documentatie en de mappenstructuur van TSPS op 2 december 2026, niet uit een draaiende server. R0-003 bevestigt of weerlegt ze; R0-004 werkt de kaarten bij.
- **Hij bevat geen mechanieken en geen droptabellen.** Het ontwerp zegt wat er is en hoe groot, niet hoe elk gevecht verloopt. Dat beslis jij per speckaart.
- **Hij noemt geen weken.** Het tempo is het aantal taken dat jij per dag kunt beoordelen en spelen. Meet dat in release 0.
- **Hij vervangt jouw speeltest niet.** Tests bewijzen wat ze testen. Of een boss leuk is, of het tempo klopt en of iets er goed uitziet, zie je alleen door te spelen.
- **Hij lost het juridische risico niet op.** Nieuwe namen veranderen niet dat de server op het spel van Jagex draait.
