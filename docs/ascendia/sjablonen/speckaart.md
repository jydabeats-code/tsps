# Speckaart: <id> · <titel>

Een speckaart is het detailontwerp van één onderdeel. Claude Code schrijft hem in fase a; de merge door de eigenaar is de goedkeuring. De bouw volgt de kaart en wijzigt hem niet.

Vul elk veld. Past een veld niet bij dit onderdeel, schrijf dan 'n.v.t.' met één zin waarom. Tekst die een speler leest staat in het Engels, de rest in het Nederlands.

## 1. Wat het is

Drie tot vijf zinnen voor de eigenaar: wat doet een speler hier, en waarom is het leuk of nuttig? Noem de Ascension en de sleutel uit de ontwerpdata.

## 2. Uit het ontwerp

Wat `docs/ascendia/design.md` en de ontwerpdata hierover vastleggen: de cijfers, de namen en de regels. Neem ze letterlijk over, met de plek waar ze staan. Hier verzin je niets. Gebruik alleen de namen van Ascendia; de kolom 'Bij Conquest II' uit het ontwerp neem je nergens over.

## 3. Voorbeeld in TSPS

Welke plugin van TSPS dient als voorbeeld, met het pad. Wat nemen we over aan opbouw, en waar wijken we af?

## 4. Plek

De regio die we hergebruiken, met coördinaten voor aankomst, NPC's en objecten. Is het een instantie? Welke regels gelden er voor teleporteren, aanvallen en sterven?

## 5. Verloop of mechanieken

Wat er gebeurt, stap voor stap. Voor een boss: elke aanval met zijn schade, zijn tempo, hoe je hem ontwijkt en wanneer hij komt. Voor een systeem: elke handeling van de speler en wat het systeem dan doet. Voor een minigame: start, rondes, einde, en wat er gebeurt bij sterven en uitloggen.

## 6. Cijfers

Een tabel met elk getal: HP, schade, kansen, prijzen, looptijden. Zet er per getal bij welk bereik het balanskader geeft. Een getal buiten het bereik krijgt een reden.

| Wat | Waarde | Bereik uit het balanskader | Opmerking |
| --- | --- | --- | --- |

## 7. Buit en beloningen

De volledige tabel: item, kans, hoeveelheid. Wat is uniek, wat gaat naar het collection log, wat is de companion? Welke valuta levert het op, en hoeveel per uur verwacht je?

| Item | Kans | Aantal | Uniek | In het log |
| --- | --- | --- | --- | --- |

## 8. Sloten

Welke sleutel uit de ontwerpdata elke ingang vraagt: teleport, object, NPC, scherm, private chamber. Geldt de meeloop-regel?

## 9. In The Ascent

De tegel: naam, beschrijving, beloning-tekst en bestemming, in het Engels. De Trail: zijn soort uit `trail_soorten` in `ascensions.json`, elke stap met zijn staptype en parameters, welke stappen optioneel zijn, in een groep 'één van' staan of andere stappen vereisen, en de beloning van zijn Milestone zoals de speckaart van R0-031 dat beschrijft. Welke stappen van een Climb raken dit onderdeel?

## 10. Bonussen, tellers en opslag

- Elke bron die dit onderdeel aanmeldt bij de bonusfunctie: id, naam, bedrag, duur.
- Elke teller en elk event dat het gebruikt of toevoegt.
- Wat er per speler wordt opgeslagen, met de naam van elk attribuut.

## 11. Bestanden

Elk bestand dat de bouw maakt of wijzigt. Alles moet onder 'Mag wijzigen' van de taakkaart vallen. Valt iets erbuiten, zet het hier met een uitroepteken; de eigenaar beslist dan vóór de bouw.

## 12. Testplan

Per punt van 'Klaar als' op de taakkaart: de test die het bewijst. Daarna de stappen voor de controle in het spel.

## 13. Nieuwe namen

Elke naam die een speler ziet en die nog niet in het lexicon staat. De eigenaar keurt ze goed door deze kaart te mergen en zet ze daarna in het lexicon.

| Naam | Waarvoor |
| --- | --- |

## 14. Open vragen voor de eigenaar

Wat je niet uit het ontwerp kon halen en niet wilde verzinnen. Geef bij elke vraag twee of drie keuzes met wat ze betekenen.

## 15. Buiten deze kaart

Wat bewust niet in dit onderdeel zit, en in welke taak het wel komt.
