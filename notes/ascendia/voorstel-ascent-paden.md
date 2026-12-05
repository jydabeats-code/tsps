# Voorstel: The Ascent met keuzes in Trails, mijlpalen en een tracker

Datum: 5 december 2026. Branch: `eigenaar/ascent-voorstel`. Niets hier is een beslissing; jij leest het en beslist (`notes/ascendia/README.md:3`).

## Waar dit vandaan komt

Je gaf een opdracht om The Ascent om te bouwen naar de opzet van de nieuwe Adventure Guide van RuneScape 3: een Journey, Paths, Objectives, een Activity Tracker, herkennen wat een speler al deed, beloningen, en een nieuw scherm. Op 5 december koos je:

| Vraag | Jouw keuze |
| --- | --- |
| Blijft The Ascent bepalen wat open is? | **Ja, de sloten blijven.** De Climb opent content; alles daarbuiten is vrij advies. |
| Waarvoor komen beloningen die je ophaalt? | **Bij mijlpalen:** een voltooide Ascension of een voltooide Trail. Welke beloning, kies je later. |
| Hoe pakken we het aan? | **Eerst dit voorstel**, dan kaarten op de roadmap, dan bouwen, te beginnen met de tracker (R0-018). |

De kern van dit voorstel: **het meeste uit RS3 heeft Ascendia al.** Wat ontbreekt, is vooral vrijheid binnen een Trail, een bewaarde voltooiing, beloningen die je ophaalt, een bredere tracker en een scherm dat die drie laat zien.

## 1. Van RS3 naar Ascendia

| Idee uit RS3 | In Ascendia | Werkt al | Ontbreekt |
| --- | --- | --- | --- |
| Journey: tiers van begin tot eindspel | De tien Ascensions (`design.md:91-106`) | Volgorde, stand per Ascension, wat elke Ascension opent | Niets wezenlijks; RS3 heeft twaalf tiers, Ascendia tien, en nieuwe komen als XI en verder (`design.md:555`) |
| Golden path voor nieuwe spelers | The Climb: vier tot zes verplichte stappen (`design.md:69`, `:93`) | Ja | Niets |
| Paths: losse doelen | Trails: "een vrij te kiezen reeks rond één systeem" (`design.md:70`) | Aanmelden, voortgang, bouwen op een andere Trail | Een soort per Trail, keuzes en optionele stappen, een bewaarde voltooiing |
| Objectives | Steps, dertien soorten die het spel zelf controleert (`design.md:704-722`) | Ja | Een stap kan nog niet optioneel zijn of een andere stap vereisen |
| Activity Tracker | De vastgepinde stap naast de minimap (`design.md:670`, kaart R0-018) | Nog niet gebouwd | Ook een Ascension of een hele Trail vastpinnen |
| Gids los van echte sloten | Trails zijn nooit nodig voor een Ascension (`Trails.AscendiaGuide.js:2-3`); alleen sleutels in het register sluiten iets af (`design.md:140-141`) | Ja | Het scherm maakt het verschil niet zichtbaar |
| Herkennen wat je al deed | Regel 10 (`design.md:142`) | Voor levels, XP en items | Tellers beginnen bij 0 (zie 3) |
| Beloningen, nooit twee keer | Een tegel heeft alleen een beloningstekst (`Tiles.AscendiaGuide.js:116-118`) | Nee | Alles |

## 2. Doorlichting: hoe The Ascent nu werkt

De tien vragen uit je opdracht.

| # | Vraag | Antwoord | Waar |
| --- | --- | --- | --- |
| 1 | Hoe opent de gids? | Met `::guide`, voor iedereen; en via de slot-melding, die een knop "Open The Ascent" geeft. Warden Elyra bestaat nog niet; zij komt met R0-019. | `Screen.AscendiaGuide.js:229-230`, `LockMessage.Ascendia.js:108`, `docs/ascendia/tasks/R0.md:544` |
| 2 | Hoe zijn de tiers opgeslagen? | De Ascensions staan in `ascensions.json`, gesorteerd op nummer. Per speler is alleen het nummer van de laatst voltooide Ascension bewaard. | `Ascensions.AscendiaGuide.js:50`, `Unlocks.Ascendia.js:37` |
| 3 | Hoe zijn Paths opgeslagen? | Een onderdeel meldt zijn Trail aan bij de start, met precies vier velden: id, naam, Ascension en stappen. **Er is nog geen enkele Trail aangemeld**; de eerste komen met de content van release 1 (bijvoorbeeld R1-034). | `Trails.AscendiaGuide.js:25`, `:83`; zoekopdracht op `register-trail` buiten `guide/`: geen treffers in Ascendia |
| 4 | Hoe hangen stappen samen? | Binnen een Climb: allemaal nodig, in elke volgorde. Een Trail kan op een andere Trail bouwen met een stap van het type `path_complete`; meer verbanden zijn er niet. | `Ascensions.AscendiaGuide.js:73`, `Trails.AscendiaGuide.js:181` |
| 5 | Hoe worden eisen gecontroleerd? | De stappen-motor leest de stand van het account: tellers, XP, items in inventory, uitrusting en bank, vlaggen, of een antwoord van een ander onderdeel. | `StepTypes.AscendiaGuide.js:72-129` |
| 6 | Hoe wordt "gehaald" gezien? | Bij het inloggen en telkens als iemand ernaar vraagt. Een gehaalde stap wordt onthouden en blijft gehaald. | `Steps.AscendiaGuide.js:47`, `:422` |
| 7 | Hoe gaan sloten open? | Een sleutel is open als zijn Ascension voltooid is. Een klein slot vraagt zijn bovenliggende sleutel plus een eigen stap, en wordt dan onthouden. Een Ascension kan alleen na de vorige voltooid worden. | `Unlocks.Ascendia.js:116-130`, `:188-189` |
| 8 | Hoe worden beloningen gegeven? | Niet. Een tegel toont een beloningstekst; nergens in Ascendia krijgt een speler een item of titel. | `Tiles.AscendiaGuide.js:29`, `:116-118` |
| 9 | Wat wordt per speler bewaard? | Zeven attributen: gehaalde stappen, vlaggen, voltooide Ascension, open kleine sloten, tellers, hoogste tellerstanden en tijdelijke bonussen. | `Steps.AscendiaGuide.js:47`, `Flags.AscendiaGuide.js:20`, `Unlocks.Ascendia.js:37-38`, `Counters.Ascendia.js:30-31`, `Bonus.Ascendia.js:42` |
| 10 | Hoe werkt het scherm? | Links tien Ascensions en 'Always open', in het midden de tegels en de Climb, rechts de uitleg. Kiezen en zoeken doet de client; het scherm werkt niet bij terwijl het open is. | `Layout.AscendiaGuide.js:39-42`, `server/plugins/ascendia/guide/README.md:190` |

## 3. Wat er beter kan

Langs de punten uit je opdracht.

| Punt uit je opdracht | Hoe het nu is |
| --- | --- |
| Onnodig lineair | Niet bij de Climb: daar mag elke volgorde. Wel bij een Trail: elke stap is nodig, er is geen keuze en niets optioneel (`Trails.AscendiaGuide.js:181`, `:202`). |
| Spelers lopen vast zonder te weten waarom | Een vergrendelde tegel zegt bij welke Ascension hij opengaat, en de slot-melding wijst naar de gids (`design.md:79-85`). Dat werkt. |
| Content te vroeg of te laat open | De volgorde is jouw ontwerp (`design.md:120-122`). De krachtcurve en de balans-simulatie (R0-023, R0-024) toetsen haar. Hier verandert niets. |
| Eerdere voortgang telt niet mee | Levels, XP en items tellen mee. **Tellers beginnen bij 0** (`Counters.Ascendia.js:177-181`): wat een account deed vóór de teller bestond, telt niet. Op een nieuwe server is dat geen probleem; wel als er ooit accounts worden overgezet. |
| Ingewikkelde navigatie | Elf tabs vullen de linkerkolom helemaal (`Layout.AscendiaGuide.js:39-42`). Trails hebben nog geen plek in het scherm. |

Wat de bouw in de weg zit:

- **"Elke stap is nodig" staat op meerdere plekken vast**, los van elkaar: `Trails.AscendiaGuide.js:181` en `:202`, de stand van een tegel (`Tiles.AscendiaGuide.js`), het paneel (`Panel.AscendiaGuide.js`) en de slot-melding (`LockMessage.Ascendia.js:57-68`). Keuzes in een Trail vragen één gedeelde regel voor "voltooid".
- **Een voltooide Trail wordt niet onthouden**, alleen afgeleid (`server/plugins/ascendia/guide/README.md:369-371`). Komt er een stap bij, dan is hij weer onvoltooid. Dat botst met regel 11 (`design.md:143`) en met "één keer ophalen".
- **Nieuwe velden worden geweigerd.** Een Trail mag alleen id, naam, Ascension en stappen hebben (`Trails.AscendiaGuide.js:25`), een stap alleen id, type en teksten plus de velden van zijn type (`StepTypes.AscendiaGuide.js:18`, `:178`).
- **Een stap-id is uniek over alles heen** (`Steps.AscendiaGuide.js:98-107`). Een stap kan dus niet in twee Trails staan; keuzes moeten in de Trail zelf staan.
- **Er is geen melding "stap gehaald".** De motor slaat het stil op. Een tracker die zichzelf bijwerkt en het ophalen van beloningen hebben die melding nodig.
- **De naam "Tracker" is al een rang van de Era's** (`lexicon.json:189`). Het nieuwe vak heeft dus een andere naam nodig.

## 4. Wat blijft

- De sloten, het register en de twaalf regels van vergrendelen (`design.md:124-144`).
- De Climb: kort, verplicht, en vast zodra hij live is (regel 12, `design.md:144`).
- Tegels met drie standen: open, bijna open, vergrendeld (`design.md:77-83`).
- De tien Ascensions en hun volgorde.

## 5. Wat ik voorstel

### a. Trails met een soort

Een Trail krijgt een soort, zodat de gids ze per soort kan tonen, zoals RS3 met Combat, Skilling en Bossing. Mijn voorstel volgt de hoofdstukken van het ontwerp:

| Soort (in het spel) | Waar in het ontwerp |
| --- | --- |
| Slayer | `design.md:213` |
| Bosses | `design.md:240` |
| Raids | `design.md:273` |
| Minigames | `design.md:311` |
| Skilling | `design.md:348` |
| Gear | `design.md:371` (gear en forging) |
| Systems | `design.md:426` |
| Economy | `design.md:469` |
| Eras | `design.md:562` |

De lijst komt in de ontwerpdata, zodat een nieuwe soort geen code vraagt. Elke naam gaat langs het lexicon.

### b. Keuzes binnen een Trail

Een Trail mag meer dan een rij verplichte stappen zijn:

- **Optioneel:** een stap telt niet mee voor "voltooid", maar de gids toont hem wel.
- **Eén van:** een groep stappen waarvan er één genoeg is, bijvoorbeeld "versla één van deze drie bosses".
- **Vereist:** een stap wordt pas "beschikbaar" na andere stappen van dezelfde Trail. Dat is advies voor de volgorde, geen slot: de stap telt ook mee als je hem eerder haalt (regel 10).
- **Geen kringen:** de start weigert een Trail waarin stappen elkaar vereisen, zoals nu al voor Trails die op elkaar bouwen (`Trails.AscendiaGuide.js:126-163`).

Een Trail is voltooid als alle verplichte delen gehaald zijn. **De Climb verandert niet**: daar blijft elke stap nodig.

### c. Een voltooide Trail blijft voltooid

Voltooiing wordt bewaard in een eigen attribuut, net als een voltooide Ascension. Komt er later een stap bij, dan blijft hij voltooid. Dat is regel 11, toegepast op Trails.

### d. Mijlpalen en beloningen

- **Een mijlpaal** is een voltooide Ascension of een voltooide Trail.
- **Twee standen, apart bewaard:** "voltooid" en "opgehaald". Voltooid komt vanzelf; ophalen doet de speler.
- **Eén keer ophalen.** De server controleert bij elke poging of de mijlpaal voltooid is en nog niet opgehaald. Een tweede poging krijgt niets.
- **Een bestaande speler** krijgt bij de eerste login na de bouw "voltooid" voor wat hij al gehaald heeft, en kan de beloning één keer ophalen. Er wordt niets omgezet of weggegooid: de nieuwe attributen beginnen leeg en vullen zich uit wat er al is.
- **Welke beloning** bij welke mijlpaal hoort, staat in de ontwerpdata en komt uit een speckaart van jou. Ik stel geen beloningen voor. Wel de grens: geen XP- of GP-regen, en niets wat regel 7 breekt (`design.md:136`). Het ontwerp kent al "kleine beloningen" voor de skill-Trails (`design.md:369`).
- **Een beloning blijft van jou.** Verandert een Trail later, dan houdt wie hem al ophaalde zijn beloning.

### e. De tracker (R0-018, breder)

- Je kunt **een Ascension, een Trail of één stap** vastpinnen.
- Het vak toont de naam, de voortgang (bijvoorbeeld 2/5) en de volgende stap. Het werkt zichzelf bij als je een stap haalt, zonder de gids te openen.
- Standaard staat de eerste open stap van je lopende Climb erin, zoals de kaart al zegt (`docs/ascendia/tasks/R0.md:529`).
- "Breng me erheen" blijft.
- De keuze overleeft uitloggen.

### f. Het scherm in drie delen

| Deel | Wat je ziet |
| --- | --- |
| De Ascensions (RS3: Journey) | Alle Ascensions met hun stand, de Climb van elk, en wat ze openen |
| De Trails (RS3: Paths) | De soorten, en per Trail de stappen als boom: gehaald, beschikbaar, vergrendeld, en de stap waar je bent; rechts de uitleg met eisen, voortgang, beloning, waar de stap aan bijdraagt en waarom hij nog dicht is |
| Vastgepind (RS3: Tracker) | Wat je volgt, met de voortgang |

Eerst een schets voor jouw akkoord, dan pas bouwen. Geen wijziging aan de client: alles met de eigen schermen die TSPS al heeft.

### g. Advies en slot, duidelijk in beeld

Een stap van de Climb heet in de gids "nodig om te openen"; een stap van een Trail heet "advies". Er komt geen nieuw slot bij.

### h. Herkennen van eerdere voortgang

Levels, XP en items tellen al mee (`StepTypes.AscendiaGuide.js:72-129`). Voor tellers zoek ik in de kaart die het bouwt uit of TSPS zelf al aantallen bijhoudt, zoals kills per monster. Ik beweer nu niet dat dat zo is.

## 6. Open vragen voor jou

1. **De soorten.** Klopt de lijst onder 5a, of wil je minder of andere?
2. **De namen in het spel.** Mijn voorstel: de drie delen heten "Ascensions", "Trails" en "Pinned"; een mijlpaal heet "Milestone". "Tracker" kan niet: dat is al een Era-rang. Journey en Paths zijn de namen van RS3; ik zou de eigen namen van Ascendia houden.
3. **Hoeveel pins tegelijk?** Mijn voorstel: drie, zodat je bijvoorbeeld je Climb, een Trail en één stap tegelijk volgt.
4. **Quests.** Je opdracht noemt quests; het ontwerp niet. Moeten OSRS-quests een plek krijgen, bijvoorbeeld als soort "Quests"? Of TSPS werkende quests heeft, is nog niet uitgezocht.
5. **Waar haal je een beloning op?** In de gids, bij Warden Elyra (komt met R0-019), of allebei.

### Jouw antwoorden (5 december 2026)

| Vraag | Besluit |
| --- | --- |
| Soorten | De negen uit 5a: Slayer, Bosses, Raids, Minigames, Skilling, Gear, Systems, Economy, Eras. Geen quests. |
| Namen | De eigen namen: "Ascensions", "Trails" en "Pinned"; een mijlpaal heet "Milestone". |
| Pins | Drie tegelijk. |
| Ophalen | In de gids én bij Warden Elyra. |
| Volgorde | Eerst Trails (R0-030), dan de tracker (R0-018), dan de Milestones (R0-031 en R0-032), dan het scherm (R0-033). |

## 7. Voorgestelde kaarten

Nieuwe kaarten krijgen het volgende vrije nummer in release 0 en worden nooit hernummerd (`docs/ascendia/roadmap.md:570`).

Zo staan ze nu op de roadmap (verwerkt op 5 december, na jouw antwoorden):

| Kaart | Wat | Soort | Hangt af van |
| --- | --- | --- | --- |
| R0-018 (gewijzigd) | De tracker: tot drie dingen vastpinnen (een Ascension, een Trail of een stap), met de melding "stap gehaald" | Raamwerk | R0-017, R0-030 |
| R0-030 | Trails met een soort, keuzes, optionele en vereiste stappen, en een bewaarde voltooiing | Raamwerk (raakt `check-guide`, dus akkoord per bewerking) | R0-015, R0-016 |
| R0-031 | Speckaart: de beloning van de Milestone van elke Ascension | Speckaart | R0-023 |
| R0-032 | Milestones: voltooid en opgehaald, één keer ophalen in de gids en bij Warden Elyra; item-ids 56600–56699 als de speckaart nieuwe items vraagt | Raamwerk | R0-018, R0-019, R0-030, R0-031 |
| R0-033 | Het gidsscherm in drie delen: Ascensions, Trails en Pinned; de schets keur je goed in het plan | Raamwerk | R0-018, R0-030, R0-032 |

Verder:

- De poort van release 0 (R0-029) hangt ook van R0-033 af, en daarmee van alle vier.
- Kaart R1-034 (de skill-Trails) zegt dat elke skill-Trail de soort Skilling heeft.
- Het sjabloon voor een speckaart (`docs/ascendia/sjablonen/speckaart.md` › In The Ascent) vraagt voortaan de soort van een Trail, de keuzes erin en de beloning van zijn Milestone. Zo hoeven de 52 kaarten die een Trail aanmelden niet elk apart te veranderen.
- De volgorde is R0-030, R0-018, R0-031 en R0-032, dan R0-033 (jouw besluit). R0-018 hangt daarom ook van R0-030 af: de tracker moet "de volgende stap van een Trail" kunnen tonen, en dat hangt af van de keuzes in een Trail.

## 8. Wat ik in het ontwerp verander, na jouw akkoord

| Waar | Wat |
| --- | --- |
| `design.md` › Beslissingen | Een rij: sloten blijven, beloningen bij mijlpalen (5 december 2026) |
| `design.md` › De onderdelen | Soort van een Trail en mijlpaal erbij |
| `design.md` › Wat de speler ziet | Advies en slot zichtbaar; beloning ophalen |
| `design.md` › The Ascent op het scherm | Drie delen; pinnen van een Ascension, Trail of stap |
| `design.md` › Bijlage: staptypes | Optioneel, één van en vereist in een Trail; nooit op de Climb |
| `docs/ascendia/tasks/R0.md`, `R1.md`, `index.json` | De kaarten uit 7 |
| `docs/ascendia/roadmap.md` | De tabel van release 0 en het aantal taken |
| `docs/ascendia/sjablonen/speckaart.md` | Soort, keuzes en Milestone-beloning van een Trail |
| `server/plugins/ascendia/data/design/ascensions.json` | `trail_soorten`: de negen soorten |
| `server/plugins/ascendia/data/design/content.json` | `gids_max_pins`: 3 |
| `server/plugins/ascendia/data/design/id-blokken.json` | Blok 56600–56699 voor R0-032 |
| `server/plugins/ascendia/data/design/lexicon.json` | Milestone, Pinned en de negen soorten |

## Afgewezen alternatieven

- **De gids helemaal los van de sloten** (zoals RS3). Afgewezen door jou: de sloten zijn de kern van Ascendia, en elk slot heeft een reden (`design.md:120-122`).
- **Een beloning per stap.** Afgewezen door jou: lastig in balans te houden.
- **Twaalf tiers zoals RS3.** Niet voorgesteld: de tien Ascensions passen bij de content, en nieuwe komen als XI en verder.
- **Keuzes ook op de Climb.** Niet voorgesteld: de Climb is bewust kort en vast (regel 12).
