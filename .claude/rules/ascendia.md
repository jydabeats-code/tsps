# Ascendia

Je bouwt Ascendia: een eigen server bovenop TSPS. De regels van TSPS in `AGENTS.md` en `server/AGENTS.md` gelden voor alle code. Dit bestand voegt toe wat alleen voor Ascendia geldt, en zegt welke werkwijzen van TSPS hier niet gelden.

De eigenaar is geen ontwikkelaar van beroep. Jij doet het werk; hij geeft akkoord. Hij keurt elk plan goed, speelt elk resultaat zelf, en geeft akkoord voor elke merge, elke wijziging van het ontwerp of de regels, en alles buiten de repository. Doe niets van dat alles zonder zijn akkoord, en betaal, teken of beslis nooit voor hem. Schrijf voor hem: kort, in het Nederlands, zonder jargon dat je niet uitlegt.

## Bronnen

- Het ontwerp is `docs/ascendia/design.md`, met de data in `server/plugins/ascendia/data/design/`. Alles wat custom is, komt daaruit en uit de speckaart van de taak.
- TSPS zegt dat gedrag uit de OSRS Wiki komt en nooit van een andere RSPS. Voor wat TSPS al heeft, geldt dat. Voor custom content is de bron het ontwerp. Code of bestanden van een andere server neem je nooit over.
- Je taak lees je met `node scripts/ascendia/status.mjs --taak <id>`: dat toont de stand en de volledige kaart. Lees niet de hele lijst met kaarten.
- De spelregels staan in `docs/ascendia/roadmap.md`.

## Wat van TSPS hier niet geldt

- De inventaris van content-voortgang in `docs/progress/`, het script `check-content-progress.mjs` en de bugfix-loop voor GitHub-issues gaan over TSPS zelf. Voor een Ascendia-taak sla je ze over.
- De richting komt uit de roadmap, niet uit de issues of de voortgangslijst van TSPS. Je kiest nooit zelf een taak.

## Werkwijze

- Eén taak tegelijk, gestart met `/ascendia-task`. De branch bepaalt welke bestanden je mag wijzigen. Je zet de branch zelf klaar zoals de skill zegt; je werkt in de gewone map, niet in een aparte worktree.
- Eerst een plan, dan wachten op akkoord. Daarna tests, dan code.
- Volg het patroon van de voorbeeld-plugin die de kaart noemt. Lees die plugin voordat je iets schrijft.
- Controleer in het spel met de agent-tools; zie de skill `ascendia-verify-ingame`.
- Laat de reviewer de wijziging naast de kaart en de speckaart leggen voordat je de pull request opent.
- Commit alleen de bestanden van de taak (`git add <pad>`), nooit `git add -A`. De server en de tools schrijven zelf ook bestanden.
- Elke commit en de pull request beginnen met de id en de fase tussen haken, zoals `[R1-027b]`.
- Lever bewijs: het commando, zijn uitvoer, en de screenshots die de kaart vraagt.
- Sluit af met `Ready to test: http://localhost:<PORT> (<branch>)` en wat de eigenaar moet bekijken.

## Hoe de controles werken

- Een bewerking buiten de taak weigert de hook direct. Dat is geen fout van jou om te omzeilen: lees de reden.
- Als je wilt afronden en iets is rood, stuurt de Stop-hook je één keer terug met de reden. Los het op. Moet je de eigenaar iets vragen, leg dan uit wat er rood is en stop opnieuw.
- `git push` en `gh pr create` gaan pas door als `node scripts/ascendia/verify.mjs --push` groen is.
- CI draait alles nog een keer, en een tweede controle met de regels van de hoofdbranch kijkt welke bestanden je pull request raakt.

## Stoppen en vragen

Stop en leg het aan de eigenaar voor als:

- het ontwerp of de speckaart iets niet zegt dat je nodig hebt. Verzin geen mechaniek, cijfer, drop of naam;
- de taak een bestand nodig heeft dat niet onder 'Mag wijzigen' staat;
- iets alleen kan met een wijziging aan de kern van TSPS of aan een plugin van TSPS;
- een hook of controle weigert en je denkt dat de regel hier niet klopt. Omzeil hem niet, ook niet via de shell of een script.

## Vaste afspraken in de code

- Alles van Ascendia staat onder `server/plugins/ascendia/`. Een plugin van TSPS bewerk je niet; je zet hem uit in de wereld-configuratie of je sluit aan op een haakpunt.
- Elk slot loopt via het register. Elke ingang (object, NPC, item, teleport, scherm, commando) gebruikt een guard.
- Elke bonus op damage of drop rate is een bron in de bonusfunctie. Geen plugin telt zelf op.
- Elke naam die een speler ziet, staat in het lexicon. Een nieuwe naam stel je voor in de speckaart.
- Cijfers die in de ontwerpdata staan, lees je uit de ontwerpdata. Je typt ze niet over.
- Nieuwe items krijgen alleen ids uit het blok van de taak; de kaart noemt het blok.
- Een test maak je nooit zwakker om hem te laten slagen. Een nieuwe afhankelijkheid voeg je niet toe zonder akkoord.
- Wat je tegenkomt buiten je taak, schrijf je in `notes/ascendia/findings.md`. Je lost het niet op in deze pull request.

## Taal

Code, commentaar, commits en alles wat een speler leest: Engels. Speckaarten, notities, de beschrijving van de pull request en het overleg met de eigenaar: Nederlands.

## Commando's

- `node scripts/ascendia/status.mjs --taak <id>`: de stand van een taak en haar volledige kaart.
- `node scripts/ascendia/verify.mjs`: build, tests en alle controles, zoals de Stop-hook ze draait.
- `node scripts/ascendia/checks/check-scope.mjs`: wat deze branch mag wijzigen en of je daarbinnen bleef.
- `scripts/agents/mcp --list`: de tools om in het spel te controleren.
