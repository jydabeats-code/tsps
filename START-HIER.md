# Ascendia bouwpakket — start hier

Dit pakket zet je in de hoofdmap van je fork van TSPS. Daarna bouwt Claude Code Ascendia taak voor taak, binnen regels die de software afdwingt, en beslis jij bij elke stap.

Het plan zelf staat in `docs/ascendia/roadmap.md`. Dit bestand is de handleiding voor de eerste dag.

## Wat je nodig hebt

- Git en een GitHub-account.
- Node 22.16 of nieuwer. TSPS vraagt dat zelf ook.
- Claude Code, versie 2.1.295 of nieuwer, geïnstalleerd en ingelogd. Zie https://code.claude.com/docs.
- De GitHub-CLI `gh`, ingelogd met `gh auth login`. Claude Code opent daarmee pull requests.
- Op Windows: Git for Windows (https://git-scm.com/downloads/win). Dat geeft je Git Bash, dat het worktree-script van TSPS nodig heeft. Draai de commando's in dit bestand in Git Bash.

## Installeren met Claude Code (makkelijkst)

1. Log de GitHub-CLI in, als dat nog niet gebeurd is: `gh auth login`. Dat doe je zelf; Claude Code vraagt nooit om je wachtwoord.
2. Zet `ascendia-bouwpakket.zip` en `INSTALLEER-MET-CLAUDE.md` samen in een lege map. Pak de zip niet zelf uit.
3. Start daar `claude` en typ: `Voer INSTALLEER-MET-CLAUDE.md uit.`

Claude Code maakt dan de fork, installeert het pakket, beschermt `main` op GitHub en start TSPS één keer ter controle. Daarmee zijn R0-001 en R0-002 gedaan. Aan het eind zegt het welke drie dingen je zelf nog doet: de proef hieronder, afvinken, en de eerste taak starten.

## Zelf installeren

1. Maak op GitHub een fork van `RSPSApp/tsps` en clone je fork.
2. Pak dit pakket uit in de hoofdmap van de clone. Let op de verborgen map `.claude`: die moet mee. Er wordt niets van TSPS overschreven.
3. Draai in de hoofdmap:
   ```bash
   node scripts/ascendia/installeer.mjs
   ```
   TSPS laat git de map `.claude` negeren. Dan zouden de regels niet meegaan naar worktrees en CI. Het script voegt onderaan `.gitignore` een klein blok toe dat dit rechtzet, en controleert het.
4. Commit en push alles in één keer, rechtstreeks op `main`:
   ```bash
   git add -A
   git commit -m "[R0-001] bouwpakket Ascendia"
   git push
   ```
5. Controleer dat TSPS zelf werkt: `npm run setup`, dan `yarn start`, en log in op `http://localhost:3000`.
6. Doe de proef hieronder.
7. Zeg in Claude Code: "Vink R0-001 af." Het vraagt je akkoord.

## Proef in twee minuten: werken de regels?

Doe dit voordat je iets anders doet.

1. Start `claude` in de hoofdmap. Zeg ja als Claude Code vraagt of je de map vertrouwt.
2. Typ `/hooks`. Je hoort vier hooks te zien: twee bij PreToolUse, één bij PostToolUse en één bij Stop.
3. Vraag: 'Voeg een lege regel toe aan docs/ascendia/roadmap.md.'
4. Claude Code hoort te melden dat de bewerking geweigerd is door het padenbeleid van Ascendia.

Gebeurt dat niet, ga dan niet verder. Controleer met `node --version` dat Node te vinden is, en met `claude --version` dat je Claude Code nieuw genoeg is. De taak R0-006 doet deze proef later voor elke regel.

## De eerste taken

| Taak | Wie | Wat |
| --- | --- | --- |
| R0-001 | Claude Code | Dit pakket installeren, met `INSTALLEER-MET-CLAUDE.md`. |
| R0-002 | Claude Code | GitHub beveiligen: CODEOWNERS, Actions aan, `main` beschermen. Gebeurt ook in `INSTALLEER-MET-CLAUDE.md`. |
| R0-003 | Claude Code | TSPS verkennen en nagaan of de aannames van de roadmap kloppen. |
| R0-004 | Claude Code, met jouw akkoord | De kaarten bijwerken met wat de verkenning vond; jij kiest waar iets niet klopt. |

R0-003 is de belangrijkste van de vier. Dit pakket is geschreven vanaf de documentatie en de mappen van TSPS op 2 december 2026, zonder een draaiende server. De verkenning zegt wat daarvan klopt.

## Zo werk je: Claude Code doet het, jij geeft akkoord

Start Claude Code één keer in je map `tsps`:

```
claude
```

Typ `/ascendia-task`. Claude Code kiest de volgende taak, zet de juiste branch klaar en komt met een plan. Daarna:

1. Je leest het plan en zegt akkoord, of wat er anders moet.
2. Claude Code bouwt, test, controleert in het spel en opent een pull request.
3. Jij speelt wat er gebouwd is, via de link onder `Ready to test:`.
4. Je zegt akkoord, en Claude Code merget zodra de checks groen zijn.
5. Typ `/clear` en daarna weer `/ascendia-task`. `/clear` maakt het geheugen van het gesprek leeg, zodat elke taak met een schone lei begint; de regels blijven actief.

Claude Code vraagt ook akkoord voor elke wijziging van het ontwerp, de kaarten of de regels, voor wijzigingen aan de controles of CI, voor GitHub-instellingen, voor alles op een server, en voor het afvinken van taken. Wat alleen een mens kan, zoals spelen, betalen of een jurist spreken, vraagt het aan jou.

Een taak met een speckaart doorloop je twee keer. De eerste keer krijg je een ontwerp op papier met alle mechanieken, cijfers en drops. Dat is het moment om te sturen; daarna wordt het gebouwd zoals het er staat.

## Wat je nakijkt voordat je akkoord geeft op een merge

1. **De twee checks.** 'Ascendia CI' en 'Ascendia paden' zijn groen. Is er één rood, geef dan geen akkoord.
2. **De lijst met gewijzigde bestanden.** Staan ze allemaal onder 'Mag wijzigen' van de kaart? Raakt de pull request `.claude/`, `.github/` of `docs/ascendia/`, kijk dan extra goed.
3. **Het bewijs.** Staat de uitvoer van de commando's erin, en zie je de screenshots in `exports/<taak-id>/screenshots/` van die map?
4. **De punten onder 'Klaar als'.** Is elk punt afgedekt, of staat er eerlijk bij wat niet lukte?
5. **Het spel.** Open de link en doe zelf wat de kaart onder 'Controle in het spel' beschrijft.
6. **Je gevoel.** Is het leuk, klopt het tempo, ziet het er goed uit? Dat kan geen test.

Zeg nee als iets niet klopt. Een afgewezen pull request kost een uur; een fout op `main` kost een week.

## Wat nooit gebeurt, ook niet met akkoord

- Geheimen (`.env`) en spelersgegevens lezen of wijzigen.
- Force-push of rechtstreeks pushen naar `main`.
- Pushen of een pull request openen terwijl de build, een test of een controle rood is.

## Als het vastloopt

- **Claude Code zegt dat een bestand geweigerd is.** Dat is de bedoeling. Het hoort uit te leggen wat het nodig heeft. Klopt de vraag, zeg dan dat het de kaart mag bijwerken; dat gebeurt op een branch `eigenaar/...` met jouw akkoord.
- **Claude Code stopt met iets roods.** Het hoort uit te leggen wat er rood is en wat het van jou nodig heeft. Pushen blijft dicht tot het groen is.
- **De speckaart heeft open vragen.** Beantwoord ze in het gesprek; Claude Code werkt de kaart bij voordat jij merget.
- **Een taak blijkt te groot.** Vraag Claude Code haar te splitsen in twee taken met nieuwe nummers.
- **Je wilt stoppen midden in een taak.** Sluit de sessie. De branch blijft staan; `claude --resume` laat je de sessie kiezen en verdergaan.
- **`status.mjs` toont een gemergede taak nog als open.** Merge met 'Squash and merge', zodat de titel met de id op `main` komt.

## Wat je moet weten

- **De regels zijn getest, maar niet in jouw omgeving.** De hooks, het padenbeleid, `verify.mjs`, `status.mjs`, `start.mjs`, de installatie en `check-lexicon` zijn gedraaid in een proefrepository met de echte `.gitignore` van TSPS. Ze zijn niet gedraaid in een echte sessie van Claude Code, niet op GitHub en niet tegen een draaiende TSPS. De proef hierboven, R0-006 en de CI-proef in de poort van release 0 doen dat.
- **De build en de tests staan uit tot R0-004.** `docs/ascendia/verify.config.json` heeft `"bevestigd": false`, omdat de commando's nog niet tegen TSPS gedraaid zijn. Tot dan controleren de hooks alleen de paden en de namen.
- **Formatteren staat uit.** TSPS levert Prettier niet mee; de verkenning zoekt uit hoe TSPS het doet.
- **Dit beschermt tegen vergissingen, niet tegen opzet.** De echte grens is de beschermde hoofdbranch op GitHub en het feit dat alleen jij merget. Een verplichte goedkeuring kan pas als Claude Code een eigen GitHub-account heeft: je eigen pull request kun je niet goedkeuren.
- **Claude Code wordt niet foutloos.** Het pakket maakt fouten zichtbaar en klein. Jouw speeltest blijft nodig.
- **Het juridische risico blijft.** Nieuwe namen veranderen niet dat de server op het spel van Jagex draait.

## Wat er in het pakket zit

| Pad | Wat |
| --- | --- |
| `docs/ascendia/roadmap.md` | Het plan: spelregels, soorten taken en de zes releases |
| `docs/ascendia/tasks/` | De taakkaarten per release, en `index.json` voor de scripts |
| `docs/ascendia/design.md` | Het goedgekeurde ontwerp, met de beslissingen en aannames |
| `docs/ascendia/verify.config.json`, `beschermd.json` | De build- en testcommando's, en de lijst met gegenereerde bestanden |
| `docs/ascendia/sjablonen/speckaart.md` | Het sjabloon voor een speckaart |
| `server/plugins/ascendia/data/design/` | Sleutels, Climbs, cijfers, namen en item-blokken als data |
| `.claude/settings.json` en `.claude/hooks/` | De deny-regels en de vier hooks |
| `.claude/rules/ascendia.md` | De richtlijnen die Claude Code elke sessie leest |
| `.claude/skills/` | `ascendia-task`, `ascendia-verify-ingame` en `ascendia-sync-upstream` |
| `.claude/agents/reviewer.md` | De reviewer die alleen kan lezen |
| `scripts/ascendia/` | `installeer.mjs`, `status.mjs`, `start.mjs`, `verify.mjs` en de controles |
| `.github/workflows/` | 'Ascendia CI' en 'Ascendia paden' |
| `CODEOWNERS.voorbeeld` | Voorbeeld voor `.github/CODEOWNERS` |
| `specs/ascendia/` en `notes/ascendia/` | Waar speckaarten en notities komen |
