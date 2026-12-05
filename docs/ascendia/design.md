# Ascendia — ontwerp

Dit is de bron voor alles wat custom is. Alleen de eigenaar wijzigt dit bestand en de ontwerpdata. Claude Code leest het, bouwt ernaar en stelt wijzigingen voor in `notes/ascendia/`.

Drie afspraken over hoe je dit leest:

- **Cijfers en ids** staan ook in `server/plugins/ascendia/data/design/`. Bij een verschil winnen die bestanden.
- **Beslissingen** staan hieronder. Waar een hoofdstuk en een beslissing elkaar tegenspreken, wint de beslissing.
- **De kolom 'Bij Conquest II'** is herkomst, geen opdracht. Die namen mogen nergens in code, data of spelerstekst komen; `check-lexicon` bewaakt dat.

## Beslissingen

Genomen op 3 december 2026, bij het akkoord op het ontwerp.

| Keuze | Besluit |
| --- | --- |
| Hoe streng zijn de sloten? | Zoals beschreven: korte Climbs, alles daarbuiten vrijwillig. |
| Krijgt een tweede account een versnelde route? | Nee bij de start; opnieuw bekijken na de alfa. |
| Bonusplafond voor de hoogste ranks? | Eén plafond van 1.000% voor iedereen. Ranks geven gemak en cosmetica, geen hoger plafond. |
| Komt er een store, en wanneer? | Pas in release 5, na een juridische toets. |
| Welke Era eerst? | Era of Beasts. |
| Wie maakt modellen en animaties? | Bestaande modellen in nieuwe kleuren; eigen werk waar het telt. |
| Hoe laden onderdelen die drie mappen diep staan? (R0-004) | TSPS laadt een `.plugin.js` hooguit twee mappen diep onder `server/plugins/`. Elke taak met een eigen map, zoals `server/plugins/ascendia/bosses/vexa/**`, krijgt één startbestand een niveau hoger, zoals `server/plugins/ascendia/bosses/VexaBosses.plugin.js`. De rest blijft in haar eigen map. Zo doet TSPS het ook. |
| Waar komen winkels vandaan? (R0-004) | Uit de plugin zelf, met een eigen bron (`registerDefinitionSource("shops")`). `shops.json` is gegenereerd uit OSRS en staat in geen enkele taak meer. |
| Waar wijst de stap "Versla een Lunar Warden" naar? (R0-007) | Naar de ene boss `lunar_wardens`. Crimson, Azure en Umbral zijn varianten van die boss en staan niet apart in de lijst met bosses; elke Warden die je verslaat, telt mee. Zo bestaat elke verwijzing in de ontwerpdata. |
| Hoe ver gaat The Ascent mee met de nieuwe Adventure Guide van RS3? (5 december 2026) | De sloten blijven: alleen de Climb opent content, Trails zijn advies. Trails krijgen een soort en mogen keuzes hebben. Een voltooide Ascension of Trail is een Milestone, met een beloning die je één keer ophaalt, in de gids of bij Warden Elyra. Je pint tot drie dingen vast. Het scherm krijgt drie delen: Ascensions, Trails en Pinned. Zie The Ascent › Trails en Milestones, en `notes/ascendia/voorstel-ascent-paden.md`. |

## Aannames

Dit zijn keuzes die het ontwerp openliet en die de roadmap nodig had. Wijzig ze vóór de taak start die erop leunt.

| # | Aanname |
| --- | --- |
| A1 | Geen nieuwe kaarten in release 0 tot 4. Elk gebied hergebruikt een bestaande regio, met objecten en NPC's erbij geplaatst. |
| A2 | Elke set op de gear-ladder is één set van vijf stukken (helm, body, legs, gloves, boots), tenzij de speckaart anders zegt. |
| A3 | De gear-ladder telt elf tiers in vaste volgorde. Forging-tier N zijn de recepten voor set N. |
| A4 | Level-eisen boven 99 gebruiken een virtueel level uit de XP. Of het XP-plafond naar 2 miljard gaat, beslist taak R1 'levels'. |
| A5 | Bosses, monsters en companions gebruiken bestaande modellen en animaties, met eigen naam, stats en kleuren. |
| A6 | Elite chambers gaan open bij Ascension VI. Het ontwerp noemde alleen 'voor wie verder is'. |
| A7 | HP-waarden zonder cijfer in het ontwerp (The Shardback, The Zenith Sentinel, Terrath) legt de speckaart vast binnen het balanskader. |
| A8 | Aanvallen, droptabellen en precieze stats staan niet in het ontwerp. Ze komen uit de speckaart die jij per onderdeel goedkeurt. |
| A9 | Tekst in het spel is Engels. Kaarten, specs en overleg zijn Nederlands. |
| A10 | De paden en commando's in de taakkaarten zijn afgeleid uit de documentatie van TSPS, niet uit een draaiende server. Taak R0 'verkenning' bevestigt ze. Uitkomst van R0-003: de commando's kloppen; 71 plugin-paden lagen te diep en `shops.json` hoorde er niet in. R0-004 heeft de kaarten bijgewerkt (zie Beslissingen). |
| A11 | Elke taak die items toevoegt, krijgt een vast blok van 100 item-ids vanaf 51.000 (`id-blokken.json`). De verkenning bevestigt dat ids in dat bereik werken; ids onder 51.000 blijven voor TSPS. |

## Samenvatting

Ascendia biedt alles wat Conquest II biedt, onder eigen namen, en hangt het op aan één systeem: The Ascent. Dat is een gids die uitlegt wat er is én bepaalt wat er open is.

- **The Ascent.** Tien Ascensions van de eerste kill tot de eindboss. Elke Ascension heeft een korte verplichte route, de Climb, die een vast pakket content en systemen opent.
- **Alles staat in de gids.** Elk onderdeel van de server heeft een tegel met uitleg, eisen, voortgang en wat het oplevert. Wat dicht zit, is zichtbaar en zegt wat je ervoor moet doen.
- **Wat nooit dicht zit.** De bank, handel tussen spelers, chat, gewone combat en alle skilling.
- **De content.** Dertien bosses, vijf raids, vier minigames, vier lagen Slayer, forging, een dozijn eigen systemen, zestien valuta en seizoenen die Eras heten.
- **De namen.** Elke tabel heeft een kolom met de naam bij Conquest II. Samen vormen die tabellen het lexicon.

De cijfers komen van Conquest II en zijn niet getest; het balanskader en de speckaarten leggen de definitieve cijfers vast.

## The Ascent: de gids als ruggengraat

The Ascent is de Adventure Guide van Ascendia, en hij is meer dan een wegwijzer: hij bevat alles wat de server biedt en hij bepaalt wat open is. Wie een Ascension afrondt, opent de content en de systemen die erbij horen.

Alle stappen van een Climb afronden voltooit de Ascension. Dat zet haar sleutels open, en elke ingang in het spel leest die sleutels uit hetzelfde register.

### De onderdelen

| Onderdeel | Naam in Ascendia | Wat het is |
| --- | --- | --- |
| De gids | The Ascent | Eén scherm met alles wat de server biedt, open of vergrendeld |
| Tier | Ascension I tot X | Tien trappen van eerste login tot eindspel |
| Gouden pad | The Climb | De verplichte stappen van een Ascension |
| Zijpad | Trail | Een vrij te kiezen reeks rond één systeem; advies, nooit een slot |
| Soort van een Trail | Slayer, Bosses, Raids, Minigames, Skilling, Gear, Systems, Economy, Eras | De groep waaronder de gids een Trail toont |
| Stap | Step | Eén doel dat het spel zelf controleert |
| Mijlpaal | Milestone | Een voltooide Ascension of Trail, met een beloning die je één keer ophaalt |
| Vergrendeling | Seal | Een stuk content of een systeem dat nog dicht zit |
| Gids-NPC | Warden Elyra | Staat bij het startpunt, opent de gids en geeft klaarliggende Milestone-beloningen |

### Trails en Milestones

Besloten op 5 december 2026, naar het voorbeeld van de nieuwe Adventure Guide van RS3 (`notes/ascendia/voorstel-ascent-paden.md`).

- **Een Trail is advies.** Geen Trail is ooit nodig voor een Ascension, en een Trail zet geen slot. Alleen de Climb opent content.
- **Een soort.** Elke Trail heeft een soort uit `trail_soorten` in `ascensions.json`. De gids toont de Trails per soort.
- **Keuzes.** Een stap van een Trail kan optioneel zijn, een groep stappen kan 'één van' vragen, en een stap kan andere stappen van dezelfde Trail vereisen. Vereisen is advies voor de volgorde: een stap die je eerder haalt, telt gewoon mee. Een Trail is voltooid als alle verplichte delen gehaald zijn. De Climb kent geen keuzes: daar is elke stap nodig.
- **Voltooid blijft voltooid.** Een voltooide Trail wordt bewaard. Een stap die er later bij komt, maakt hem niet weer onvoltooid.
- **Milestones.** Een voltooide Ascension of Trail is een Milestone. 'Voltooid' en 'opgehaald' zijn twee aparte standen. De speler haalt de beloning één keer op, in de gids of bij Warden Elyra; de server controleert elke poging. Een bestaande speler krijgt 'voltooid' voor wat hij al gehaald heeft, en haalt ook die beloning één keer op.
- **Welke beloning.** De beloning van de Milestone van een Ascension komt uit de speckaart van R0-031; die van een Trail uit de speckaart van het onderdeel dat de Trail aanmeldt. Altijd binnen het balanskader: geen regen van XP of coins, en niets wat een Ascension of sleutel koopt (regel 7). Een opgehaalde beloning blijft van de speler, ook als de Trail later verandert.

### Wat de speler ziet

Elk onderdeel van de server is een tegel in The Ascent. Een tegel heeft drie standen.

| Stand | Wat de tegel toont |
| --- | --- |
| Open | Beschrijving, een knop die je erheen brengt, en je voortgang in de bijbehorende Trail |
| Bijna open | Wat het is, wat het oplevert, en precies welke stappen nog ontbreken |
| Vergrendeld | Wat het is en bij welke Ascension het opengaat |

De gids zegt bij elke stap of hij nodig is om iets te openen (een stap van de Climb) of advies is (een stap van een Trail).

Een vergrendelde tegel is dus nooit een zwart gat. De speler ziet wat er achter zit en wat hij moet doen om het te openen. Probeert hij toch naar binnen te gaan, dan krijgt hij dezelfde uitleg in de chat, met een verwijzing naar de gids.

### Wat altijd open is

Bank, handel tussen spelers, chat en vrienden, gewone combat op de trainingsvelden, alle skilling, Highgate, instellingen, presets, outfits en de eerste forging-tier. Deze onderdelen hebben geen Seal, omdat de eerste Climb ze nodig heeft of omdat een slot erop alleen maar hindert.

## De tien Ascensions

Elke Ascension heeft een Climb van vier tot zes stappen en opent een vast pakket content en systemen. De volgorde is mijn voorstel; Conquest II heeft zelf geen sloten, dus schuif gerust. De tabel noemt de hoofdlijnen; de hoofdstukken hierna geven per onderdeel de Ascension.

| Ascension | Naam | De Climb: wat je moet doen | Wat er opengaat |
| --- | --- | --- | --- |
| I | First Light | Modus kiezen, rondleiding door Highgate, tien kills, een eerste item smeden, een preset bewaren | Het teleport-netwerk, de Slayer-lijst Field, de tweede forging-tier, je collection log |
| II | Tempered | Eerste Slayer-taak, een volledige starter-set dragen, level 30 in één verzamelskill, level 40 in één combat-skill | Boons, Bastion Watch op Standard, het Lead-slot voor companions, de Market Board |
| III | Proven | Een Slayer-streak van 10, je eerste boon, Bastion Watch tot golf 10, een item van de tweede tier smeden | Greater foes zoals Vexa, Weapon Attunement, Private chambers, de wereldboss, het Era-gebied |
| IV | Sworn | Vexa verslaan, attunement level 10, de boss-golf op 25, een volledige Stormhide-set dragen | Orders, de raids The Skyhold en Rimevault, Bastion Watch op Siege en de Daily Watch, het Elite-slot, hulp-companions |
| V | Starbound | Één raid voltooien, een Order joinen of zelf oprichten, attunement level 20, Siege tot golf 25 | De Colossi, de Lunar Wardens, de Starborn, de Zenith Sentinel, de Zenith Trial, The Proving Pit, Skirmishes, emblems, halos, wards en Eternal boons |
| VI | Alpha | Een Lunar Warden verslaan, de Zenith Trial halen, Slayer-level 110, attunement level 25 | De Slayer-lijst Alpha, de Gravewarden, de Obsidian Wyrm, de raid The Maelstrom, het Empowered-slot, companion-fusie, de Wheel of Stars, Elite chambers |
| VII | Giantsbane | Een Alpha-taak, de Gravewarden verslaan, de Obsidian Wyrm verslaan, The Maelstrom voltooien | Maulgar, de Venomcrest Hydra, Terrath, de Tithe Vault met zijn winkel, Tithe Rounds, de High Auction, de Sunday Draw en de Wishkeeper's Gifts |
| VIII | Warbound | Maulgar, de Hydra en Terrath verslaan; een item inleveren bij de Tithe Vault | De Sanctum of Echoes, The Warfields op Easy, Contracts, Bastion Watch op Last Stand |
| IX | Ancient | Alle vier Echo Lords verslaan, The Warfields op Hard voltooien, Last Stand tot golf 25 | De Ancient Hunt, de Infernal Regent, het Huntsman's Grimoire, Infernal Devourer-gear |
| X | Ascended | Een Ancient Circle voltooien, de Infernal Regent verslaan, attunement level 35, tien Contracts voltooien | The First Sovereign en de titel Ascended |

### Kleinere sloten binnen een Ascension

Niet alles gaat tegelijk open. Sommige onderdelen hebben een eigen stap in een Trail, zodat de speler ze in de goede volgorde leert.

| Onderdeel | Gaat open na |
| --- | --- |
| The Warfields op Hard | Eén clear op Easy |
| Bastion Watch op Last Stand | Siege met één decree |
| Een raid op Hard of Expert | Eén clear op de stand eronder |
| De derde forging-tier en hoger | Een volledige set van de tier ervoor |
| Hogere tiers van het grimoire | De 48 pagina's van de tier ervoor |

### Waarom deze volgorde

Elk slot gaat open op het moment dat de speler heeft laten zien dat hij het voorgaande beheerst. Je krijgt Orders en raids pas na je eerste echte boss, en de Tithe Vault pas als je drops hebt die het inleveren waard zijn. Zo is een slot ook de uitleg: het zegt wat je eerst moet kunnen.

## De regels van vergrendelen

Sloten werken alleen als ze eerlijk aanvoelen: altijd zichtbaar, altijd haalbaar, en op één plek afgedwongen. Dit zijn de twaalf regels waar het ontwerp en de code zich aan houden.

### Voor de speler

1. **Elk slot is zichtbaar.** De gids toont wat erachter zit en wat ervoor nodig is. Er bestaan geen verborgen eisen.
2. **Geen geluk op de Climb.** Een verplichte stap vraagt nooit een zeldzame drop. Kills, levels, clears en smeedbeurten wel.
3. **Geen andere spelers nodig.** Elke verplichte stap is solo haalbaar. Waar samenspel de bedoeling is, staat er een solo-alternatief naast.
4. **Geen dagtaken.** Niets op de Climb komt elke dag terug.
5. **Meelopen mag.** Een speler mag met een party een raid in die hij zelf nog niet heeft geopend, als de leider hem wel heeft. Hij krijgt dan gewone buit, maar geen unieke drops.
6. **Elke modus komt erdoor.** Een stap die een modus niet kan doen, zoals handelen voor een ironman, heeft een alternatief.
7. **Niet te koop.** Een Ascension of een sleutel is nergens te koop, ook niet voor supporters.

### Voor de server

8. **Eén register.** Elk vergrendelbaar onderdeel heeft een sleutel. Elke ingang, zoals een teleport, een NPC, een interface of een raid-poort, vraagt aan dezelfde functie of het account die sleutel heeft.
9. **De server beslist.** De client verbergt een knop, maar de server weigert het verzoek. Een verborgen knop alleen is geen slot.
10. **Stappen lezen de stand van het account.** Kills, levels en logs die er al zijn, tellen mee. Een bestaand account krijgt dus meteen wat het al verdiend heeft.
11. **Wat open is, blijft open.** Een update sluit nooit iets wat een account al had. Komt er een onderdeel bij in een Ascension die je al voltooid hebt, dan heb je het direct.
12. **Een Climb ligt vast.** De stappen van een Ascension die live is, veranderen niet meer. Nieuwe verplichte content komt in Ascension XI of later.

### Het risico van sloten

Sloten kunnen ervaren spelers en tweede accounts irriteren, omdat die de uitleg niet meer nodig hebben. Twee dingen dempen dat. De Climb is kort, vier tot zes stappen, en alles wat verder gaat staat in vrijwillige Trails. En de stappen zijn dingen die een ervaren speler toch al doet op weg naar de volgende boss.

Of een tweede account een versnelde route krijgt, staat bij de open keuzes.

## De wereld en home

Ascendia draait om één stad, Highgate, van waaruit een teleport-netwerk naar alle content loopt. Dat is dezelfde opzet als de ommuurde stad van Conquest II, onder eigen namen.

### Highgate

| Plek in Highgate | Wat je er doet | Bij Conquest II |
| --- | --- | --- |
| The Spire | De burcht in het midden; startpunt en Warden Elyra met The Ascent | De keep |
| Exchange Court | Het handelsplein met de Market Board | De Grand Exchange-ring en de Trading Post |
| The Anvil | Smeden, opwaarderen en salvagen | De forge |
| Hunters' Hall | De Slayer-meesters en de winkels voor punten | De slayer masters |
| The Tithe Vault | Items inleveren voor Tithe coins, en de Tithe Store | De Grand Treasury |
| Keymaster's Coffer | Eén kist voor alle sleutels | De Key Chest |
| Offering Brazier | Sunseals offeren | De Gold Pile |
| Hidden caches | Verstopte vondsten rond de stad | De hidden bushes |
| Het altaar en de shops | Prayer, voorraden en gear voor beginners | Het altaar en de shops |
| Brother Aldwin | Haalt de ironman-status weg als je dat wilt | Paul, de ironman-tutor |

### Gebieden

| Gebied | Wat het is | Bij Conquest II |
| --- | --- | --- |
| Trainingsvelden | De gewone monsters voor beginners, rond de stad | De starter-gebieden |
| Greenhollow Glade | Woodcutting, Fletching en Firemaking | Oddwood Glade |
| Ironvein Quarry | Mining en Smithing | Oddstone Quarries |
| Silverfin Ponds | Fishing en Cooking | Oddfin Ponds |
| Boss-arena's | Een eigen arena per boss, bereikbaar via de teleport-interface | De boss-kamers |
| Raid-poorten | De ingangen van de vijf raids | De raid-lobby's |
| The Bastion | Het kasteel van Bastion Watch | Het kasteel van Castle Defense |
| Het Era-gebied | Het tijdelijke gebied van het lopende seizoen | Primal Dominion |
| Patron's Rest | Het gebied voor supporters | De Donator Zone |

### De teleport-interface

Eén scherm met alle bestemmingen, ingedeeld in monsters, bosses, raids, minigames, skilling en steden. Een bestemming achter een Seal staat er wel in, maar grijs en met de Ascension erbij. Zo werkt de teleport-interface als tweede ingang naar The Ascent.

## Game modes en de start

Een nieuw account kiest één van vier modi in een overzichtsscherm en krijgt daarna een rondleiding door Highgate. De rondleiding is meteen de eerste stap van Ascension I.

| Modus in Ascendia | Regels | Bij Conquest II |
| --- | --- | --- |
| Standard | Volledige handel en de Market Board | Normaal account |
| Ironsworn | Geen handel; Brother Aldwin kan de status weghalen | Ironman |
| Oathsworn | Ironsworn zonder weg terug; 1,3 keer zoveel Tithe coins bij het inleveren | Ironman Vow |
| Ironband | Een groep ironmen met gedeelde bank in Highgate; status niet te verwijderen | Group ironman |

### De eerste tien minuten

1. Het scherm met de vier modi, met per modus wat wel en niet kan.
2. Een rondleiding langs The Spire, de bank, The Anvil en Hunters' Hall.
3. Warden Elyra opent The Ascent en pint de eerste stap vast.
4. De speler krijgt een starterkit en teleporteert naar de trainingsvelden.

Conquest II heeft hiervoor de Path of Conquest met acht stappen en twee vertakkingen. In Ascendia zijn dat de Climb van Ascension I en twee Trails ernaast: één voor wie wil vechten en één voor wie wil skillen.

### Wat TSPS hier al meebrengt

Ironman en group ironman bestaan in TSPS al als mode-plugins, net als een Adventure Paths-plugin met een eigen interface. Onze modi en The Ascent bouwen op die patronen en vervangen ze niet in de kern.

## Slayer

Slayer heeft vier lagen, net als bij Conquest II, en is de draad die van de eerste taak tot het eindspel loopt. De skill zelf en de gewone taken komen uit TSPS; de lagen erboven zijn eigen werk.

| Laag in Ascendia | Eis | Wat het is | Bij Conquest II | Opent bij |
| --- | --- | --- | --- | --- |
| Field | Geen | De gewone takenlijst | General | Ascension I |
| Alpha | Slayer-level 110 | Zwaardere monsters met eigen drops, waaronder de Gravewarden | Apex | Ascension VI |
| Ancient Hunt | Ascension IX | Een aparte laag met dertien wezens, een eigen puntensoort en eigen scherven | Elder Slayer | Ascension IX |
| Contracts | Ascension VIII | Opdrachten op bosses, af te sluiten door te winnen of met 500 contract points | Reaper contracts | Ascension VIII |

### Wat eromheen hangt

| Onderdeel in Ascendia | Hoe het werkt | Bij Conquest II |
| --- | --- | --- |
| Keuze van lijst | Bij de meester kies je uit alle taken, alleen Field of alleen Alpha | All, General en Apex |
| Streak | Elke taak op rij telt; bij 250 taken krijg je de helft meer punten | Slayer Streak |
| Streak ward | Een item dat je streak één keer redt | Streak Wards |
| Codex of the Ancients | Een boek van 15 pagina's dat je vult tijdens de Ancient Hunt | Tome of the Elders |
| Ancient Circle | Alle dertien wezens één keer; geeft een zegel en een Ancient Cache | Elder Circle |
| Huntsman's Grimoire | 48 pagina's per tier, vijf tiers; van 50% tot 250% damage, tegen 25% minder drop rate | Erethdor's Grimoire |
| Hunt keys | Sleutels uit taken voor de Keymaster's Coffer | Slayer keys |

### Eén afwijking van Conquest II

Bij Conquest II komt de toegang tot de zwaarste sleutel-boss uit een drop van 1 op 1.000. In Ascendia geeft een voltooide Ancient Circle altijd één Regent-zegel. Dat is nodig omdat de Infernal Regent op de Climb van Ascension X staat, en een verplichte stap niet van geluk mag afhangen.

## Bosses

Ascendia heeft dertien bosses buiten de raids, van een eerste Greater foe met 12.000 HP tot een eindboss met 10 miljoen. De HP-waarden zijn die van Conquest II; de namen zijn nieuw.

| Boss in Ascendia | HP | Soort | Bij Conquest II | Opent bij |
| --- | --- | --- | --- | --- |
| Vexa, the Dune Matriarch | 12.000 | Greater foe; de eerste echte boss | Scorpia | III |
| The Shardback | Schaalt mee | Wereldboss, elke 4 uur, met eigen drop rate | Prismatic Crab | III |
| The Colossi | 60.000 | Drie reuzen, één per combat-stijl | Titans | V |
| The Lunar Wardens | 600.000 | Crimson, Azure en Umbral; droppen Lunarite | Enraged Moons | V |
| The Starborn | 600.000 | Tegenhangers van de Wardens met eigen mechanieken | Astrals | V |
| The Zenith Sentinel | Niet gepubliceerd | Bewaker van de Zenith Trial | Cosmic Warden | V |
| The Gravewarden | 30.000 | Alpha-monster van Slayer | Malevolent Custodian | VI |
| The Obsidian Wyrm | 1 miljoen | Draak met één lange fase | Blackstone Dragon | VI |
| Maulgar the Devourer | 2 miljoen | Loopt tussen voedselbronnen; basis van een eigen gear-lijn | Tuska | VII |
| The Venomcrest Hydra | 1,5 miljoen | Vraagt 50.000 schade voor buit | Malevolent Hydra | VII |
| Terrath, the Living Mountain | Niet gepubliceerd | Boss met pilaren die geen spatschade nemen | Vorago | VII |
| The Infernal Regent | 4 miljoen | Sleutel-boss; toegang met een Regent-zegel | Demonic King | IX |
| The First Sovereign | 10 miljoen solo, 2 miljoen per extra speler | Eindboss voor 1 tot 8 spelers | Elder King | X |

### Regels voor alle bosses

- **Eigen arena.** Elke boss staat in een eigen gebied met eigen regels voor teleporteren en aanvallen.
- **Private chambers.** Voor 25.000 Trophy tickets huur je ongeveer een half uur een eigen kamer.
- **Elite chambers.** Zwaardere versies met 200.000 HP voor wie verder is.
- **Eigen log en companion.** Elke boss heeft een collection log en een companion als zeldzame drop.
- **Eén account per speler.** Meerdere accounts bij dezelfde boss is niet toegestaan, ook niet in aparte kamers.
- **AFK-controle.** Bij bosses vraagt het spel af en toe om een handeling.

### Wat TSPS hier al meebrengt

TSPS heeft tientallen bosses uit OSRS al werkend als plugin, waaronder de Moons of Peril, de Royal Titans, de Alchemical Hydra en de Gemstone Crab. Onze bosses zijn eigen plugins met eigen stats, namen en buit, die het patroon van die bestaande plugins volgen. Het gedrag hoeft Claude Code dus niet te verzinnen; er staat een werkend voorbeeld naast.

## Raids

Er zijn vijf raids, elk voor 1 tot 6 spelers, in dezelfde vormen als bij Conquest II. Twee gaan vroeg open, één in het midden en twee in het eindspel.

| Raid in Ascendia | Vorm | Bij Conquest II | Opent bij |
| --- | --- | --- | --- |
| The Skyhold | Kamers met een eindboss, op Normal, Hard en Expert | Halls of Odin | IV |
| Rimevault | Kamers met een ijsthema; de eerste kamer zonder tijdslimiet | Chambers of Frost | IV |
| The Maelstrom | Zee-raid met eigen punten | Tides of Havoc | VI |
| Sanctum of Echoes | Een hal die naar één van vier bosses leidt | Reapers Sanctum | VIII |
| The Warfields | Een eiland met zes kampen en een kasteel met zes bosses, op Easy en Hard | Battlegrounds | VIII |

### Sanctum of Echoes

De Echo Hall leidt naar één van vier Echo Lords: Morvane, the Twin Sirens, Calderis en Lady Nyxara. Elke Lord is een contract dat je afsluit door te winnen of door 500 contract points te betalen. Een overwinning geeft een kans van 1 op 10 op de zeldzame tafel met 39 beloningen, waaronder amuletten, ringen, zeven raid-companions en de Twin Siren blades.

### The Warfields

| Onderdeel in Ascendia | Hoe het werkt | Bij Conquest II |
| --- | --- | --- |
| Zes war-camps | Monsterkampen die de groep in eigen volgorde neemt | Zes monster camps |
| War gear | Gear dat alleen binnen de raid telt, in de kwaliteiten Crude, Tempered, Masterwork en Exalted | Raid gear in vier kwaliteiten |
| War draughts | Vier drankjes: Sweep, Wrath, Swiftness en Bounty | Cleave, Fury, Haste en Fortune |
| Zes Warlords | Brakkar, Vel'Sharra, High Marshal Idris, the Stonehide, Ky'Zuul en Aelira | Zes kasteel-bosses |
| Warlord crests | Een crest per Warlord: drie geven 10% damage, drie 10% drop rate | Heart sigils |
| Warlord-gear | Melee- en ranged-set uit Hard, als gebroken stukken die je smeedt | Bannerlord |

### Voor alle raids

- Tot zes spelers; solo is mogelijk.
- Iedere deelnemer krijgt een eigen roll.
- Een hogere stand gaat pas open na een clear op de stand eronder.
- Meelopen zonder eigen sleutel mag, zonder unieke drops.

### Wat TSPS hier al meebrengt

Chambers of Xeric, Theatre of Blood en Tombs of Amascut bestaan in TSPS als plugins. Onze raids zijn eigen plugins die hetzelfde patroon volgen.

## Minigames en activiteiten

Naast bosses en raids zijn er vier minigames, twee wekelijkse momenten en drie activiteiten voor tussendoor. Alles heeft een eigen tegel in The Ascent en een eigen Trail.

| In Ascendia | Wat het is | Bij Conquest II | Opent bij |
| --- | --- | --- | --- |
| Bastion Watch | Golven verdedigen bij het kasteel, met een oorlogstafel en checkpoints | Castle Defense | II |
| The Zenith Trial | Solo-arena met vier ankers en hun bewakers | Cosmic Crucible | V |
| The Proving Pit | Gevechten tegen kampioenen | Gladiator Trials | V |
| Skirmishes | Kampen die op vaste tijden verschijnen | Warbands | V |
| Wheel of Stars | Een rad dat een tijdelijke boost rolt | Fortune Spin | VI |
| Tithe Rounds | Een AFK-activiteit die tot 480 rolls opspaart en 120 schatten kent | Treasury AFK | VII |
| The Sunday Draw | Wekelijkse loterij; de winnaar krijgt 90% van de pot | Grand Lottery | VII |
| The High Auction | Eén item per week, bieden in Sunseals | Weekly Auction | VII |
| Private chambers | Een eigen boss-kamer voor een half uur | Solo boss rooms | III |

### Bastion Watch

| Modus | Wat het is | Opent bij |
| --- | --- | --- |
| Standard | Golven met een boss op 25, 50, 75 en 100 | II |
| Siege | De groep kiest tot zes decrees die het zwaarder maken | IV |
| Last Stand | Vijftig golven op de zwaarste stand | VIII |
| Daily Watch | Eén vaste opstelling per dag | IV |

Bastion Watch levert Bastion marks op voor een eigen winkel, en zeldzame buit waaronder de Hallowed ring.

### The Zenith Trial

De toegang kost 10.000 Trophy tickets, die je alleen terugkrijgt bij een volledige clear. Bij Conquest II zijn dat Treasury coins, maar onze Tithe coins komen pas bij Ascension VII vrij. Je doodt vier ankers in vaste volgorde; elk roept een bewaker op die blijft staan. Na afloop kies je één beloning: drie Zenith draughts, een krat, een talisman, een gok op een Sunseal of voortgang voor de Zenith emblem.

### Wheel of Stars

Een draai kost één token en rolt drie dingen: een duur van 15 tot 60 minuten, een damage-bonus en een drop-rate-bonus van 100% tot 500%. Je bewaart tot vijf uitkomsten. Na tien draaien zonder zeldzame uitkomst is de volgende gegarandeerd.

Dit is een kans-systeem. Het draait op tokens uit het spel; of je die tokens ook in de store wilt aanbieden, is een aparte keuze met een juridische kant.

## Skilling

Skilling is nooit vergrendeld en heeft eigen plekken rond Highgate, zodat een skiller niet de wereld af hoeft. De skills zelf komen uit TSPS; de plekken, de hulpmiddelen en één vervangen skill zijn eigen werk.

| In Ascendia | Wat het is | Bij Conquest II |
| --- | --- | --- |
| Vijftien skilling-skills | Alle niet-combat skills, met een XP-plafond van 2 miljard | Vijftien skills, plafond 2 miljard |
| Greenhollow Glade | Woodcutting, Fletching en Firemaking | Oddwood Glade |
| Ironvein Quarry | Mining en Smithing | Oddstone Quarries |
| Silverfin Ponds | Fishing en Cooking | Oddfin Ponds |
| Cutpurse marks | Doelwitten voor Thieving | Thieving marks |
| Skyfowl hunting | Hunter | Jubbly Hunting |
| Building sites | Construction buiten je huis | Construction sites |
| De Spire-baan | Agility over de burcht | De castle agility course |
| Glyphcrafting | Vervangt Runecrafting | Reliccrafting |
| Gatherer's Ledger | Een verzamelaar voor je opbrengst, met briefpapier en dozen voor training | Skilling Collector, skill note paper en boxes |
| Wisp | Een companion die skilling-XP opspaart | Effy |
| Skill-highscores | Een ranglijst per skill, in het spel | Skill hiscores |

### Plaats in The Ascent

Elke skill heeft een eigen Trail van vier stappen: ga naar de plek, verzamel, verwerk, haal level 30. Die Trails hangen aan Ascension I en II en leveren kleine beloningen op. De Climb van Ascension II vraagt level 30 in één verzamelskill naar keuze, zodat ook een vechter de skilling-plekken één keer ziet.

## Gear en forging

Gear komt bijna altijd uit de smederij: een boss dropt onderdelen, en The Anvil maakt er met valuta een item van. Dat is het hart van Conquest II en blijft dat in Ascendia.

### Forging

| Onderdeel | Hoe het werkt |
| --- | --- |
| Recept | Onderdelen uit drops plus valuta, zoals Sunmarks, Trophy tickets of Tithe coins |
| Kans | Meestal 85%; enkele recepten altijd raak, enkele 40% |
| Alles tegelijk | Met rechtsklik smeed je je hele inventory in één keer |
| Gebroken stukken | Raid-gear dropt gebroken en wordt in de smederij heel gemaakt |
| Salvagen | Overbodige gear haal je uit elkaar voor grondstof |

### De gear-ladder

Conquest II kent ruim tien armour-sets en een reeks eindspel-sets. De volgorde hieronder is mijn indeling; de namen zijn nieuw.

| Trede | Set in Ascendia | Bron | Bij Conquest II |
| --- | --- | --- | --- |
| Start | Ironbark, Duskweave, Stormhide | Trainingsvelden en Field-taken | De vroege sets |
| Midden | Wyrmscale, Tidecaller, Prismshard, Aetherite | Greater foes, raids en de Colossi | Dragonkin, Seasinger, Gemstone, Azzandrite |
| Laat | Umbral, Skyforged, Abyssal, Forsworn | Alpha-monsters, The Maelstrom en de grote bosses | Shadow gem, Ragnaral, Oceans, Forsaken |
| Boss-lijn | Devourer en Hexbound | Maulgar en het Era-gebied | Tuska en Hanto, met Occultist als opwaardering |
| Eindspel | Warlord | The Warfields op Hard | Bannerlord |
| Eindspel | Venomcrest | De Venomcrest Hydra | Malevolent hydra armour |
| Eindspel | Infernal Devourer | Gesmeed uit Devourer met onderdelen van de Infernal Regent | Demonic tuska |
| Tijdelijk | Lunarite, in Crimson, Azure en Umbral | De Lunar Wardens en de Starborn | Moonite |

### Twee sets die slijten

- **Lunarite** geeft als volledige set 250% drop rate, en elk stuk vergaat na 2,5 uur combat.
- **Infernal Devourer** valt na 27 tot 45 uur combat terug naar gewone Devourer; voor een ironman duurt dat twee keer zo lang.

Het slijten houdt de vraag naar dezelfde drops in stand. Dat is een bewuste sink.

### Wapens en accessoires

| In Ascendia | Wat het is | Bij Conquest II |
| --- | --- | --- |
| Sovereign's Edge | Het sterkste zwaard; elke soort Ancient scherf die je bezit geeft 5% damage, tot 105% | Elder King's blade |
| Dawnbringer sword en crossbow | Gesmeed uit vier delen; raakt dubbel op bepaalde Ancient-monsters | Saradyn weapons |
| Twin Siren blades | Zeldzame drop uit de Sanctum; de special raakt vier keer | Twin Fury blades |
| Colossus staffs | Drie staven, één per kleur, elk met een eigen spreuk | Titan staffs |
| Lunar swords | Gesmeed met Lunarite; 40% kans | Moon swords |
| Crown en Ring of Ascendia | De sterkste accessoires, uit de Wishkeeper's chest, de Radiant Cache of voor 50 miljoen Tithe coins | Crown en Ring of Conquest |
| Sovereign's wings | Vleugels in vijf tiers, in een eigen slot | Elder King's wings |
| Hallowed ring | Zeldzame buit uit Bastion Watch | Holy ring |

De stats zijn net zo groot als bij Conquest II: een eindwapen heeft een attack-bonus van rond de 7.000. Dat hoort bij het genre en bij de keuze om Conquest II te volgen.

### Wat TSPS hier al meebrengt

Custom items zijn in TSPS regels in een databestand, met ids vanaf 50.000. De client krijgt ze bij het inloggen toegestuurd, dus er is geen aangepaste client nodig. Een eigen special attack is één veld in dat bestand plus een kleine plugin.

## Systemen

Ascendia neemt alle eigen systemen van Conquest II over, elk onder een nieuwe naam en elk met een eigen Seal in The Ascent. Bijna allemaal voeden ze dezelfde twee getallen: damage-bonus en drop-rate-bonus.

| Systeem in Ascendia | Hoe het werkt | Bij Conquest II | Opent bij |
| --- | --- | --- | --- |
| Boons | Een scherm in de stijl van Leagues; je offert items om boons te openen en te verhogen | Perks | II |
| Eternal boons | Boons zonder eindpunt, die je per level verhoogt | Eternal perks | V |
| Companions | Drie slots: Lead, Elite en Empowered; tiers tot 10 | Pets in drie slots | II, IV en VI |
| Hulp-companions | Elf helpers die buit rapen, botten begraven of relics sparen | Secondary pets | IV |
| Companion-fusie | Twee companions samensmelten tot een sterkere | Pet Fusion | VI |
| Weapon Attunement | Wapens levelen van 1 tot 45 en krijgen vijf technieken | Weapon Mastery | III |
| Orders | Een vaste groep tot 12 spelers met weektaken, een kist en een streak | Squads | IV |
| Order Bond | Tot 12% damage en drop rate als leden samen spelen | Squad Synergy | IV |
| Emblems | Uitrustbare bonussen, met een satchel om er meer te dragen | Sigils en de sigil pouch | V |
| Halos | Tijdelijke bonussen met een looptijd en een wachttijd | Auras | V |
| Wards | Verbruikbare versterkingen in het halo-slot, in drie sterktes | Glyphs | V |
| Wishkeeper's Gifts | Negen items uit een kist die samen blijvende sets van 5% vormen | Genie's Offerings | VII |
| Outfits | Vier cosmetische slots over je echte gear | Outfit manager | Altijd open |
| Presets | Gear, vleugels en alle drie de companions in één klik | Presets | Altijd open |

### De vijf technieken van Weapon Attunement

| Techniek in Ascendia | Bij Conquest II |
| --- | --- |
| Quickhand | Frequent |
| Arc | Sweep |
| Crushing Blow | Heavy |
| Double Strike | Twin Strike |
| Overwhelm | Overkill |

Een attunement lamp verdubbelt de ervaring die een wapen krijgt.

### Het bonusplafond

Alle bonussen samen lopen tegen een plafond aan. Bij Conquest II is dat 1.000% voor de meeste spelers en loopt het met de hoogste donator-ranks op tot 2.000%. Of Ascendia dat tweede plafond overneemt, staat bij de open keuzes.

Voor de code betekent dit één regel: elke bron van bonus loopt door één functie, die optelt en het plafond toepast. Geen enkel systeem telt zelf op.

### Wat TSPS hier al meebrengt

TSPS heeft een Pets-plugin waar een andere plugin eigen companions aan kan toevoegen, en een League Mode met relics, taken en gebiedsontgrendeling. Boons en The Ascent kunnen het patroon van die League-plugins volgen.

## Economie

De economie draait op veel valuta, elk gekoppeld aan één soort content, en op één grote sink waar spelers drops inleveren. Dat is de opzet van Conquest II; alleen de namen zijn nieuw.

### Valuta en punten

| In Ascendia | Waar het vandaan komt | Waar het heen gaat | Bij Conquest II |
| --- | --- | --- | --- |
| Coins | Alles | Winkels en kleine kosten | Coins |
| Sunmarks | 1.000 coins per stuk | Forging en handel | Platinum tokens |
| Sunseals | De grootste eenheid, voor dure handel | De Sunday Draw, de High Auction, de Offering Brazier | Platinum Vouchers |
| Trophy tickets | Kills op monsters en bosses | Private chambers, forging, de Zenith Trial | PvM tickets |
| Trophy seals | Een gebundelde vorm van Trophy tickets | Dure recepten | PVM Vouchers |
| Tithe coins | Drops inleveren bij de Tithe Vault | De Tithe Store | Treasury coins |
| Bastion marks | Bastion Watch | De winkel van Bastion Watch | Paladin tickets |
| Watch tickets | Bastion Watch | Bastion Watch zelf | Castle tickets |
| War tokens | The Warfields | War gear en draughts | Battle tokens |
| Contract points | Contracts | Een contract afkopen voor 500 punten; de contract-winkel | Reaper points |
| Spirit points | De Sanctum of Echoes | De Sanctum-winkel | Soul points |
| Slayer points | Slayer-taken | De Slayer-winkel | Slayer points |
| Ancient hunt points | De Ancient Hunt | De winkel van de Ancient Hunt | Elder Slayer points |
| Era pact points | Het Era-gebied | Era-beloningen | Primal Pact points |
| Maelstrom points | The Maelstrom | De Maelstrom-winkel | ToH points |
| Ascendia credits | De store | Store-items; verhandelbaar | $ Bonds |

### De Tithe Vault

De Tithe Vault is de belangrijkste sink. Je levert drops in, krijgt Tithe coins en koopt daarmee in de Tithe Store. Per week geldt een limiet per soort item, zodat één farm de winkel niet leegkoopt. Een Oathsworn-account krijgt 1,3 keer zoveel.

De Vault gaat open bij Ascension VII. Dat is laat genoeg dat een speler drops heeft die het inleveren waard zijn, en vroeg genoeg voor de dure eindspel-recepten.

### De Market Board

- Verkoop- en koopaanbiedingen; een koopaanbieding blijft 14 dagen staan.
- Zoeken op naam en filteren op soort.
- Gaat open bij Ascension II; handel tussen spelers onderling is altijd open.
- Ironsworn, Oathsworn en Ironband kunnen er niet bij.

### Wat verhandelbaar is

Drops, gesmede gear en de meeste valuta zijn verhandelbaar. Voortgang is dat nooit: Ascensions, sleutels in het register, boons, attunement-levels en Annals zitten vast aan het account.

### Sinks op een rij

| Sink | Wat er verdwijnt |
| --- | --- |
| Forging | Onderdelen en valuta, ook bij een mislukte poging |
| Tithe Vault | Drops |
| Boons | Items die je offert |
| Slijtende sets | Lunarite en Infernal Devourer |
| Sunday Draw | 10% van de pot |
| High Auction | Het winnende bod |
| Private chambers | Trophy tickets |

### Voor de code

Elke valuta staat als gegeven in één bestand, met naam, bron en plafond. Een balans-simulatie rekent per release uit hoeveel er per uur binnenkomt en verdwijnt. Dat getal staat in de pull request, zodat je inflatie ziet voordat spelers haar voelen.

## Lange termijn

The Ascent brengt een speler tot het eindspel; daarna houden vier systemen hem bezig. Ze lopen vanaf het begin mee, maar zijn nooit een voorwaarde voor een Ascension.

| In Ascendia | Wat het is | Bij Conquest II |
| --- | --- | --- |
| Annals | Zeven boeken met elk vier rangen; honderden taken met een beloning per rang | Achievement Diaries: zeven categorieën, vier tiers, 837 taken in de vijf open boeken |
| Collection logs | Een log per boss, raid en minigame, met een beloning bij mijlpalen | Collection logs met beloningen |
| The Ledger | Je profiel in drie pagina's: statistieken, bonussen en voortgang | Player Panel |
| Highscores | Ranglijsten voor skills, kills en snelste clears, in het spel en op de site | Hiscores |
| Mantle of Ascendia | De cape voor wie alles heeft gedaan | Conqueror's cape |

### De gids en de Annals naast elkaar

De twee lijken op elkaar, dus de rolverdeling moet scherp zijn.

|  | The Ascent | Annals |
| --- | --- | --- |
| Doel | Leren en ontgrendelen | Verzamelen en afmaken |
| Omvang | Tien Climbs van vier tot zes stappen, plus Trails | Honderden taken |
| Opent content | Ja | Nee |
| Vraagt geluk | Nooit | Soms, zoals een zeldzame drop |
| Verandert na release | De Climb niet | Er komen taken bij |

Een Trail-stap mag doorverwijzen naar een Annals-boek, maar een Climb vraagt er nooit een.

### Na Ascension X

- **Nieuwe Ascensions.** Een grote update komt als Ascension XI, met een eigen Climb en eigen sleutels.
- **Nieuwe Trails.** Een kleinere update krijgt een Trail onder een bestaande Ascension.
- **De mantle.** De Mantle of Ascendia vraagt Ascension X en alle zeven Annals-boeken op de hoogste rang. Die eis is mijn voorstel.
- **Herhaalbare doelen.** Orders hebben weektaken, Bastion Watch een dagopstelling, en elke Era een eigen ladder.

Zo wijst de gids ook na het eindspel nog ergens heen, zonder dat een speler die klaar is opnieuw moet beginnen.

## Eras

Een Era is een seizoen: een tijdelijk gebied met een eigen ladder, eigen bosses en een pass. Conquest II heeft er vier gehad; Ascendia neemt de vorm over en geeft elk seizoen een eigen naam.

| Era in Ascendia | Thema | Bij Conquest II |
| --- | --- | --- |
| Era of Frost | IJs en winter | Frozen Conquest |
| Era of the North | Noordse mythen | Ragnarok |
| Era of the Black Tide | Piraten en zee | Black Flag |
| Era of Beasts | Jacht en oerdieren | Primal Dominion |

De eerste Era die we bouwen is Era of Beasts, omdat ik van het voorbeeld daarvan de meeste details heb.

### Onderdelen van een Era

| Onderdeel in Ascendia | Hoe het werkt | Bij Conquest II |
| --- | --- | --- |
| Het Era-gebied | Een eigen zone met eigen monsters en drops | Het seizoensgebied |
| Era-rangen | Zes rangen: Initiate, Tracker, Warcaller, Beastmaster, Primeval en Vanquisher | Hunter, Stalker, Warlord, Beastlord, Primal en Conqueror |
| De Era Altar | 120 levels met blijvende bonussen binnen de Era | Het altaar met 120 levels |
| Prestige | Opnieuw beginnen voor 5% per keer, tot 50% | Prestige tot 50% |
| Era Legends | Drie bosses in zes moeilijkheden | Primal Legends |
| Era pact points | De eigen valuta van de Era | Primal Pact points |
| De Era Pass | 30 tiers; het Iron-spoor is gratis, het Gilded-spoor betaald | Season pass met Silver en Golden |

Bij Conquest II vraagt de hoogste rang het hoogste diary. In Ascendia vraagt Vanquisher het Era-boek van de Annals.

### Plaats in The Ascent

- **Toegang bij Ascension III.** Het Era-gebied gaat open zodra een speler de basis kent. Zo kan een nieuw account nog meedoen aan het lopende seizoen.
- **Nooit op de Climb.** Een Era is tijdelijk, dus geen enkele verplichte stap hangt ervan af.
- **Een eigen Era-Trail.** Elke Era krijgt één Trail in de gids, die verdwijnt naar een archief als de Era eindigt.
- **Wat blijft.** Cosmetica en titels blijven. Gear uit een Era blijft bruikbaar, maar de Era-bonussen stoppen bij het einde.

### Voor de code

Een Era is één plugin die je per wereld aan- en uitzet. TSPS zet plugins per wereld aan in een configuratiebestand, en de League Mode daar is al een compleet seizoen met punten, taken en rangen. Een Era volgt dat patroon.

## Supporters en store

Conquest II verdient aan ranks, kisten en een seizoenspas. Ascendia kan dezelfde opzet volgen, maar dit is het onderdeel met het grootste juridische risico en het komt daarom als laatste.

### Ranks

| Rank in Ascendia | Bij Conquest II | Plafond bij Conquest II |
| --- | --- | --- |
| Patron | Premium | 1.000% |
| Benefactor | Archon | 1.000% |
| Luminary | Celestial | 1.000% |
| Paragon | Empyrean | 1.000% |
| Exalted | Eternal | 1.000% |
| Highborn | Ascendant | Loopt op |
| Seraphic | Sovereign | Loopt op |
| Mythic | Transcendent | Loopt op |
| Peerless | Immortal | 2.000% |

Een rank geeft toegang tot Patron's Rest, extra gemak zoals meer presets, en een hogere bonus.

### Store

| In Ascendia | Prijs bij Conquest II | Bij Conquest II |
| --- | --- | --- |
| Patron Scroll | 50 dollar | Premium Scroll |
| Radiant Cache | 100 dollar | Deluxe Box |
| Ancient Cache | 25 dollar | Elder Box |
| Gilded Era Pass | 1.000 donator-punten | Golden season pass |
| Ascendia credits | Vrij bedrag | $ Bonds |

### Stemmen

Een speler stemt op een toplist en haalt de beloning op met `::claimvote`. Een aankoop haalt hij op met `::claim`. Stemmen blijft gratis en geeft een kleine, vaste beloning.

### Wat de store nooit verkoopt

1. **Geen Ascension en geen sleutel.** Voortgang in The Ascent is niet te koop, ook niet indirect via een overslaan-knop.
2. **Geen stap op de Climb.** Een verplichte stap vraagt nooit een rank of een store-item.
3. **Geen content die alleen betaald bestaat.** Patron's Rest is gemak, geen eigen boss of raid.

Deze drie regels zijn van ons; Conquest II heeft geen gids met sloten en kent deze vraag dus niet. Ze beschermen het ene systeem waar de hele server op leunt.

### Het risico

Geld vragen op een server die het spel van Jagex nabootst, is naar mijn inschatting de stap die het meeste risico op optreden geeft. Kisten met een kans op een item kunnen daarnaast in sommige landen onder kansspelregels vallen. Ik ben geen jurist; laat dit nakijken voordat de store opengaat.

Praktisch betekent dit drie dingen. De server draait en groeit eerst zonder store. De store is een losse plugin die uit kan zonder dat er iets breekt. En een bonusplafond van 2.000% voor betalers is een keuze die je bewust moet maken; ze staat bij de open keuzes.

## Client en gemak

Ascendia speel je in de browser, zonder download. Dat is het grootste verschil met Conquest II, dat een eigen Java-launcher heeft, en het komt rechtstreeks uit TSPS.

### De client

| Onderdeel | In Ascendia | Bij Conquest II |
| --- | --- | --- |
| Spelen | In de browser; TSPS beschrijft ook een desktop-versie rond dezelfde webclient | Java-launcher met een client in de stijl van RuneLite |
| Graphics | Instellingen via de plugin hub van de client, zoals anti-aliasing en draw distance | 117 HD |
| Custom content | Wordt bij het inloggen meegestuurd; geen eigen client-build nodig | Niet bekend |
| Updates | Een nieuwe versie staat direct live voor iedereen | Via de launcher |

De repo van TSPS bevat ook een gateway waarmee de officiële OSRS-client kan verbinden. Die laten we uit: het voegt naar mijn inschatting risico toe en we hebben het niet nodig.

### The Ascent op het scherm

De gids is op drie plekken zichtbaar, zodat een speler nooit hoeft te zoeken wat de volgende stap is.

| Plek | Wat je ziet |
| --- | --- |
| Het gidsscherm | Drie delen. **Ascensions:** de tien Ascensions met hun stand, hun Climb en de tegels van wat ze openen. **Trails:** per soort, met de stappen van elke Trail als boom: gehaald, beschikbaar, nog niet beschikbaar, en waar je nu bent. **Pinned:** wat je volgt. Rechts steeds de gekozen stap of tegel met uitleg, eisen, voortgang, beloning, waar hij aan bijdraagt en waarom hij nog dicht is |
| Pinned | Een klein vak naast de minimap met tot `gids_max_pins` dingen die je volgt (`content.json` › vaste_cijfers): een Ascension, een Trail of één stap, elk met voortgang, de volgende stap en een knop om erheen te gaan. Standaard de eerste open stap van je lopende Climb |
| De slot-melding | Wie iets probeert dat dicht zit, krijgt de naam van de Ascension en een knop naar de gids |

Het gidsscherm opent via Warden Elyra, via een knop in het menu en met `::guide`.

### Gemak

| In Ascendia | Wat het doet | Bij Conquest II |
| --- | --- | --- |
| Presets | Gear, vleugels en companions in één klik | Presets |
| Outfits | Vier cosmetische slots | Outfit manager |
| The Ledger | Je profiel en al je bonussen op één plek | Player Panel |
| Away mode | Dimt het scherm en meldt het als er iets gebeurt | AFK Mode plugin |
| Bulk openen | Tot 10.000 kisten of sleutels tegelijk | Bulk opening |
| Vriendenlijst | Toont wereld, activiteit en Order | De vernieuwde friends list |
| Loot tracker | Houdt je buit per boss bij | Niet in mijn analyse; komt uit TSPS |
| Teleport-interface | Alle bestemmingen in één scherm, met de sloten erbij | Niet in mijn analyse; komt uit TSPS |

### Wat TSPS hier al meebrengt

Een teleport-interface, een loot tracker en een collection log bestaan in TSPS als plugin. Eigen schermen registreer je vanaf de server, zonder de client aan te passen. Het gidsscherm en The Ledger zijn zulke eigen schermen.

## Bijlage: ontwerpdata

Vijf bestanden in `server/plugins/ascendia/data/design/` zijn de machineleesbare vorm van dit ontwerp.

| Bestand | Wat erin staat |
| --- | --- |
| `unlocks.json` | Het register: elke sleutel met zijn Ascension, en de kleine sloten |
| `ascensions.json` | De tien Ascensions, de stappen van elke Climb, de staptypes en de soorten van een Trail |
| `content.json` | Bosses met HP, raids, minigames, valuta, de gear-ladder en de vaste cijfers |
| `lexicon.json` | Alle namen in het spel, en de verboden namen |
| `id-blokken.json` | Per taak het blok item-ids dat ze mag gebruiken |

## Bijlage: staptypes

| Type | Wat het meet | Mag op een Climb |
| --- | --- | --- |
| `boss_kill` | Kills op één boss, of op één uit een lijst | ja |
| `npc_kill` | Kills op een soort monster | ja |
| `skill_level` | Het level in één skill, of in één uit een lijst | ja |
| `own_item` | Een item in je bezit | nee: kan van geluk afhangen |
| `own_set` | Een volledige set dragen | ja: sets worden gesmeed |
| `log_complete` | Een volledig collection log | nee: hangt van geluk af |
| `raid_clear` | Een raid voltooid, eventueel op een stand | ja |
| `minigame_wave` | De hoogste golf in een minigame | ja |
| `mastery_level` | Het hoogste attunement level van één wapen | ja |
| `slayer_streak` | De hoogste Slayer-streak die je ooit haalde | ja |
| `counter` | Een teller uit de tellermodule | ja |
| `path_complete` | Een voltooide Trail | ja |
| `flag` | Een vlag die één keer gezet wordt | ja |

Een stap die gehaald is, blijft gehaald. Voortgang wordt afgeleid uit de stand van het account; alleen 'gehaald' wordt opgeslagen.

In een Trail mag een stap ook optioneel zijn, in een groep 'één van' staan, of andere stappen van dezelfde Trail vereisen (The Ascent › Trails en Milestones). Op een Climb mag dat niet.

## Bijlage: de Climbs

### Ascension I — First Light

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc1.modus` | `flag` | Kies je modus | vlag="mode-chosen" |
| `asc1.rondleiding` | `flag` | Volg de rondleiding door Highgate | vlag="tour-done" |
| `asc1.kills` | `counter` | Versla tien monsters | teller="kills.total", aantal=10 |
| `asc1.smeden` | `counter` | Smeed je eerste item bij The Anvil | teller="forge.total", aantal=1 |
| `asc1.preset` | `counter` | Bewaar een preset | teller="presets.saved", aantal=1 |

Opent: `travel.network`, `slayer.field`, `forge.tier2`, `log.collection`

### Ascension II — Tempered

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc2.slayer` | `counter` | Voltooi je eerste Slayer-taak | teller="slayer.tasks", aantal=1 |
| `asc2.set` | `own_set` | Draag een volledige starter-set | een_van=["ironbark", "duskweave", "stormhide"] |
| `asc2.verzamelskill` | `skill_level` | Haal level 30 in Woodcutting, Mining of Fishing | een_van=["woodcutting", "mining", "fishing"], level=30 |
| `asc2.combat` | `skill_level` | Haal level 40 in Attack, Strength, Ranged of Magic | een_van=["attack", "strength", "ranged", "magic"], level=40 |

Opent: `system.boons`, `minigame.bastion.standard`, `companion.slot.lead`, `market.board`

### Ascension III — Proven

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc3.streak` | `slayer_streak` | Haal een Slayer-streak van 10 | aantal=10 |
| `asc3.boon` | `counter` | Open je eerste boon | teller="boons.unlocked", aantal=1 |
| `asc3.bastion` | `minigame_wave` | Haal golf 10 in Bastion Watch | minigame="bastion.standard", golf=10 |
| `asc3.tier2` | `counter` | Smeed een item van de tweede tier | teller="forge.tier2", aantal=1 |

Opent: `boss.vexa`, `system.attunement`, `chambers.private`, `boss.shardback`, `era.area`

### Ascension IV — Sworn

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc4.vexa` | `boss_kill` | Versla Vexa, the Dune Matriarch | boss="vexa", aantal=1 |
| `asc4.attunement` | `mastery_level` | Breng een wapen naar attunement level 10 | level=10 |
| `asc4.bastion` | `minigame_wave` | Versla de boss van golf 25 in Bastion Watch | minigame="bastion.standard", golf=25 |
| `asc4.set` | `own_set` | Draag een volledige Stormhide-set | een_van=["stormhide"] |

Opent: `system.orders`, `raid.skyhold`, `raid.rimevault`, `minigame.bastion.siege`, `minigame.bastion.daily`, `companion.slot.elite`, `companion.helpers`

### Ascension V — Starbound

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc5.raid` | `raid_clear` | Voltooi The Skyhold of Rimevault | een_van=["skyhold", "rimevault"], aantal=1 |
| `asc5.order` | `flag` | Sluit je aan bij een Order of richt er zelf een op | vlag="order-member" |
| `asc5.attunement` | `mastery_level` | Breng een wapen naar attunement level 20 | level=20 |
| `asc5.siege` | `minigame_wave` | Haal golf 25 in Bastion Watch op Siege | minigame="bastion.siege", golf=25 |

Opent: `boss.colossi`, `boss.lunar_wardens`, `boss.starborn`, `boss.zenith_sentinel`, `minigame.zenith_trial`, `minigame.proving_pit`, `minigame.skirmishes`, `system.emblems`, `system.halos`, `system.wards`, `system.eternal_boons`

### Ascension VI — Alpha

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc6.warden` | `boss_kill` | Versla een Lunar Warden | boss="lunar_wardens", aantal=1 |
| `asc6.trial` | `counter` | Haal The Zenith Trial | teller="zenith_trial.clears", aantal=1 |
| `asc6.slayer` | `skill_level` | Haal Slayer-level 110 | een_van=["slayer"], level=110 |
| `asc6.attunement` | `mastery_level` | Breng een wapen naar attunement level 25 | level=25 |

Opent: `slayer.alpha`, `boss.gravewarden`, `boss.obsidian_wyrm`, `raid.maelstrom`, `companion.slot.empowered`, `companion.fusion`, `minigame.wheel_of_stars`, `chambers.elite`

### Ascension VII — Giantsbane

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc7.alpha` | `counter` | Voltooi een Alpha-taak | teller="slayer.alpha_tasks", aantal=1 |
| `asc7.gravewarden` | `boss_kill` | Versla The Gravewarden | boss="gravewarden", aantal=1 |
| `asc7.wyrm` | `boss_kill` | Versla The Obsidian Wyrm | boss="obsidian_wyrm", aantal=1 |
| `asc7.maelstrom` | `raid_clear` | Voltooi The Maelstrom | een_van=["maelstrom"], aantal=1 |

Opent: `boss.maulgar`, `boss.venomcrest_hydra`, `boss.terrath`, `tithe.vault`, `minigame.tithe_rounds`, `event.high_auction`, `event.sunday_draw`, `system.wishkeeper`

### Ascension VIII — Warbound

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc8.maulgar` | `boss_kill` | Versla Maulgar the Devourer | boss="maulgar", aantal=1 |
| `asc8.hydra` | `boss_kill` | Versla The Venomcrest Hydra | boss="venomcrest_hydra", aantal=1 |
| `asc8.terrath` | `boss_kill` | Versla Terrath, the Living Mountain | boss="terrath", aantal=1 |
| `asc8.tithe` | `counter` | Lever een item in bij The Tithe Vault | teller="tithe.deposits", aantal=1 |

Opent: `raid.sanctum`, `raid.warfields`, `slayer.contracts`, `minigame.bastion.last_stand`

### Ascension IX — Ancient

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc9.morvane` | `boss_kill` | Versla Echo Lord Morvane | boss="echo_morvane", aantal=1 |
| `asc9.sirens` | `boss_kill` | Versla the Twin Sirens | boss="echo_twin_sirens", aantal=1 |
| `asc9.calderis` | `boss_kill` | Versla Echo Lord Calderis | boss="echo_calderis", aantal=1 |
| `asc9.nyxara` | `boss_kill` | Versla Lady Nyxara | boss="echo_nyxara", aantal=1 |
| `asc9.warfields` | `raid_clear` | Voltooi The Warfields op Hard | een_van=["warfields"], stand="hard", aantal=1 |
| `asc9.laststand` | `minigame_wave` | Haal golf 25 in Last Stand | minigame="bastion.last_stand", golf=25 |

Opent: `slayer.ancient_hunt`, `boss.infernal_regent`, `system.grimoire`, `gear.infernal_devourer`

### Ascension X — Ascended

| Stap-id | Type | Tekst voor de speler | Parameters |
| --- | --- | --- | --- |
| `asc10.circle` | `counter` | Voltooi een Ancient Circle | teller="ancient.circles", aantal=1 |
| `asc10.regent` | `boss_kill` | Versla The Infernal Regent | boss="infernal_regent", aantal=1 |
| `asc10.attunement` | `mastery_level` | Breng een wapen naar attunement level 35 | level=35 |
| `asc10.contracts` | `counter` | Voltooi tien Contracts | teller="contracts.completed", aantal=10 |

Opent: `boss.first_sovereign`, `title.ascended`

## Bijlage: sleutels

| Sleutel | Naam | Ascension | Gebouwd in release | Beschrijving voor de gids |
| --- | --- | --- | --- | --- |
| `travel.network` | Het teleport-netwerk | I | 1 | Teleports naar monsters, bosses, raids en minigames. Skilling-plekken en Highgate zijn altijd bereikbaar. |
| `slayer.field` | Slayer: de lijst Field | I | 1 | De gewone takenlijst bij de meesters in Hunters' Hall. |
| `forge.tier2` | Forging: de tweede tier | I | 1 | Recepten voor de tweede set op de gear-ladder. |
| `log.collection` | Collection logs | I | 1 | Een log per boss, raid en minigame, met beloningen bij mijlpalen. |
| `system.boons` | Boons | II | 1 | Blijvende voordelen die je opent en verhoogt door items te offeren. |
| `minigame.bastion.standard` | Bastion Watch: Standard | II | 1 | Golven verdedigen bij het kasteel, met een boss op golf 25, 50, 75 en 100. |
| `companion.slot.lead` | Companions: het Lead-slot | II | 1 | Het eerste slot voor een companion. |
| `market.board` | De Market Board | II | 1 | Koop- en verkoopaanbiedingen op het Exchange Court. |
| `boss.vexa` | Vexa, the Dune Matriarch | III | 1 | De eerste Greater foe. |
| `system.attunement` | Weapon Attunement | III | 1 | Wapens levelen van 1 tot 45 en krijgen technieken. |
| `chambers.private` | Private chambers | III | 1 | Een eigen boss-kamer voor ongeveer een half uur. |
| `boss.shardback` | The Shardback | III | 1 | De wereldboss die elke vier uur verschijnt. |
| `era.area` | Het Era-gebied | III | 5 | Het tijdelijke gebied van het lopende seizoen. |
| `system.orders` | Orders | IV | 2 | Een vaste groep tot twaalf spelers. |
| `raid.skyhold` | Raid: The Skyhold | IV | 2 | Kamers met een eindboss, op Normal, Hard en Expert. |
| `raid.rimevault` | Raid: Rimevault | IV | 2 | Kamers met een ijsthema. |
| `minigame.bastion.siege` | Bastion Watch: Siege | IV | 2 | De groep kiest tot zes decrees die het zwaarder maken. |
| `minigame.bastion.daily` | Bastion Watch: Daily Watch | IV | 2 | Eén vaste opstelling per dag. |
| `companion.slot.elite` | Companions: het Elite-slot | IV | 2 | Het tweede slot voor een companion. |
| `companion.helpers` | Hulp-companions | IV | 2 | Elf helpers die buit rapen, botten begraven of relics sparen. |
| `boss.colossi` | The Colossi | V | 2 | Drie reuzen, één per combat-stijl. |
| `boss.lunar_wardens` | The Lunar Wardens | V | 2 | Crimson, Azure en Umbral; de bron van Lunarite. |
| `boss.starborn` | The Starborn | V | 2 | Tegenhangers van de Wardens met eigen mechanieken. |
| `boss.zenith_sentinel` | The Zenith Sentinel | V | 2 | De bewaker van de Zenith Trial. |
| `minigame.zenith_trial` | The Zenith Trial | V | 2 | Solo-arena met vier ankers en hun bewakers. |
| `minigame.proving_pit` | The Proving Pit | V | 2 | Gevechten tegen kampioenen. |
| `minigame.skirmishes` | Skirmishes | V | 2 | Kampen die op vaste tijden verschijnen. |
| `system.emblems` | Emblems | V | 2 | Uitrustbare bonussen, met een satchel om er meer te dragen. |
| `system.halos` | Halos | V | 2 | Tijdelijke bonussen met een looptijd en een wachttijd. |
| `system.wards` | Wards | V | 2 | Verbruikbare versterkingen in het halo-slot. |
| `system.eternal_boons` | Eternal boons | V | 2 | Boons zonder eindpunt. |
| `slayer.alpha` | Slayer: de lijst Alpha | VI | 3 | Zwaardere monsters met eigen drops. Vraagt ook Slayer-level 110. |
| `boss.gravewarden` | The Gravewarden | VI | 3 | Alpha-monster van Slayer. |
| `boss.obsidian_wyrm` | The Obsidian Wyrm | VI | 3 | Draak met één lange fase. |
| `raid.maelstrom` | Raid: The Maelstrom | VI | 3 | Zee-raid met eigen punten. |
| `companion.slot.empowered` | Companions: het Empowered-slot | VI | 3 | Het derde slot voor een companion. |
| `companion.fusion` | Companion-fusie | VI | 3 | Twee companions samensmelten tot een sterkere. |
| `minigame.wheel_of_stars` | Wheel of Stars | VI | 3 | Een rad dat een tijdelijke boost rolt. |
| `chambers.elite` | Elite chambers | VI | 3 | Zwaardere boss-kamers met 200.000 HP. |
| `boss.maulgar` | Maulgar the Devourer | VII | 3 | Loopt tussen voedselbronnen; basis van de Devourer-lijn. |
| `boss.venomcrest_hydra` | The Venomcrest Hydra | VII | 3 | Vraagt 50.000 schade voor buit. |
| `boss.terrath` | Terrath, the Living Mountain | VII | 3 | Boss met pilaren die geen spatschade nemen. |
| `tithe.vault` | The Tithe Vault en de Tithe Store | VII | 3 | Drops inleveren voor Tithe coins. |
| `minigame.tithe_rounds` | Tithe Rounds | VII | 3 | AFK-activiteit die tot 480 rolls opspaart. |
| `event.high_auction` | The High Auction | VII | 3 | Eén item per week, bieden in Sunseals. |
| `event.sunday_draw` | The Sunday Draw | VII | 3 | Wekelijkse loterij; de winnaar krijgt 90% van de pot. |
| `system.wishkeeper` | Wishkeeper's Gifts | VII | 3 | Negen items die samen blijvende sets vormen. |
| `raid.sanctum` | Raid: Sanctum of Echoes | VIII | 4 | Een hal die naar één van vier Echo Lords leidt. |
| `raid.warfields` | Raid: The Warfields | VIII | 4 | Een eiland met zes kampen en een kasteel met zes Warlords. |
| `slayer.contracts` | Contracts | VIII | 4 | Opdrachten op de Echo Lords. |
| `minigame.bastion.last_stand` | Bastion Watch: Last Stand | VIII | 4 | Vijftig golven op de zwaarste stand. |
| `slayer.ancient_hunt` | The Ancient Hunt | IX | 4 | Een aparte Slayer-laag met dertien wezens. |
| `boss.infernal_regent` | The Infernal Regent | IX | 4 | Sleutel-boss; elke poging kost een Regent-zegel. |
| `system.grimoire` | Het Huntsman's Grimoire | IX | 4 | 48 pagina's per tier, vijf tiers. |
| `gear.infernal_devourer` | Infernal Devourer-gear | IX | 4 | Gesmeed uit Devourer met onderdelen van de Infernal Regent. |
| `boss.first_sovereign` | The First Sovereign | X | 4 | De eindboss voor één tot acht spelers. |
| `title.ascended` | De titel Ascended | X | 4 | Voor wie alle tien Ascensions heeft voltooid. |

## Bijlage: kleine sloten

| Sleutel | Naam | Hoort bij | Gaat open na |
| --- | --- | --- | --- |
| `raid.skyhold.hard` | The Skyhold op Hard | `raid.skyhold` | Eén clear op Normal. |
| `raid.skyhold.expert` | The Skyhold op Expert | `raid.skyhold` | Eén clear op Hard. |
| `raid.warfields.hard` | The Warfields op Hard | `raid.warfields` | Eén clear op Easy. |
| `minigame.bastion.last_stand.entry` | Toegang tot Last Stand | `minigame.bastion.last_stand` | Siege voltooid met minstens één decree. |
| `forge.tier3` | Forging: de derde tier | `forge.tier2` | Een volledige set van de tier ervoor. |
| `forge.tier4` | Forging: de vierde tier | `forge.tier3` | Een volledige set van de tier ervoor. |
| `forge.tier5` | Forging: de vijfde tier | `forge.tier4` | Een volledige set van de tier ervoor. |
| `forge.tier6` | Forging: de zesde tier | `forge.tier5` | Een volledige set van de tier ervoor. |
| `forge.tier7` | Forging: de zevende tier | `forge.tier6` | Een volledige set van de tier ervoor. |
| `forge.tier8` | Forging: de achtste tier | `forge.tier7` | Een volledige set van de tier ervoor. |
| `forge.tier9` | Forging: de negende tier | `forge.tier8` | Een volledige set van de tier ervoor. |
| `forge.tier10` | Forging: de tiende tier | `forge.tier9` | Een volledige set van de tier ervoor. |
| `forge.tier11` | Forging: de elfde tier | `forge.tier10` | Een volledige set van de tier ervoor. |
| `grimoire.tier2` | Grimoire: tier 2 | `system.grimoire` | De 48 pagina's van tier 1. |
| `grimoire.tier3` | Grimoire: tier 3 | `grimoire.tier2` | De 48 pagina's van tier 2. |
| `grimoire.tier4` | Grimoire: tier 4 | `grimoire.tier3` | De 48 pagina's van tier 3. |
| `grimoire.tier5` | Grimoire: tier 5 | `grimoire.tier4` | De 48 pagina's van tier 4. |
