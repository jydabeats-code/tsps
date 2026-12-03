---
name: ascendia-task
description: Voert één taak van de Ascendia-roadmap uit, van kaart tot pull request. Alleen de eigenaar start dit, met of zonder de id van de taak.
argument-hint: "[taak-id, of leeg voor de volgende taak]"
disable-model-invocation: true
---

Voer een taak van de Ascendia-roadmap uit: taak $ARGUMENTS, of de volgende als er geen id is gegeven. Volg deze stappen in volgorde en sla er geen over.

## 1. Weet waar je staat

1. Is er geen id gegeven, draai dan `node scripts/ascendia/status.mjs` en neem de eerste taak onder 'Nu te starten'.
2. Draai `node scripts/ascendia/status.mjs --taak <id>`. Je ziet de stand, de volgende branch en daaronder de volledige taakkaart. Lees de kaart helemaal. Staat er 'KAN NOG NIET STARTEN', stop dan en zeg welke taken eerst klaar moeten zijn (meestal: een pull request die de eigenaar nog moet mergen).
3. Zet de juiste branch klaar. Controleer met `git status --porcelain` dat er geen ongecommit werk is; is dat er wel, stop dan en vraag wat ermee moet. Bestaat de 'volgende branch' al, ga er dan naartoe met `git switch <branch>`. Anders: `git fetch origin` en `git switch -c <branch> origin/main`. Een taak 'met jouw akkoord' of een poort die niets in de repository wijzigt, heeft geen branch nodig.
4. Raakt de taak controles, CI of de kern van TSPS, dan vraagt elke bewerking daarvan het akkoord van de eigenaar. Leg in je plan uit welke bestanden dat zijn.
5. Lees het stuk van `docs/ascendia/design.md` waar de kaart naar verwijst, en de sleutels, stappen en cijfers die ze noemt in `server/plugins/ascendia/data/design/`.

## 2. Een taak 'met jouw akkoord' of een poort

1. Werk de stappen van de kaart in volgorde af. Leg vóór elke stap die iets verandert (op GitHub, op een server, in het ontwerp of de regels) in twee zinnen uit wat je gaat doen, en wacht op akkoord.
2. Een stap met 'Jij:' doet de eigenaar. Zeg precies wat hij moet doen en wacht tot hij zegt dat het gedaan is. Betaal, teken of beslis nooit voor hem.
3. Wijzigingen in de repository gaan via een branch `eigenaar/<korte-naam>`, een pull request en een merge na akkoord (stap 5).
4. Als alle stappen gedaan zijn, vraag de eigenaar af te vinken met `node scripts/ascendia/status.mjs klaar <id>`. Dat doet hij zelf; de shell-wacht weigert het jou.

## 2a. De branch eindigt op `a`: schrijf de speckaart

1. Lees `docs/ascendia/sjablonen/speckaart.md` en de voorbeeld-plugin die de kaart noemt.
2. Schrijf de speckaart op het pad dat de kaart noemt. Vul elk veld. Elk cijfer past in het balanskader (`server/plugins/ascendia/balance/data/curve.json`, zodra dat bestaat), of je zegt waarom niet.
3. Zet wat je niet kunt weten onder 'Open vragen voor de eigenaar'. Verzin het niet.
4. Schrijf geen code. Ga naar stap 5 met alleen de speckaart.

## 2b. Anders: maak een plan

1. Lees de speckaart die de kaart noemt, als die er is, en de voorbeeld-plugin.
2. Schrijf een plan in gewone taal: welke bestanden je maakt, welke test bij welk punt van 'Klaar als' hoort, en hoe je het in het spel controleert.
3. Noem wat onduidelijk is. Heeft de taak een bestand nodig dat niet onder 'Mag wijzigen' staat, zeg dat nu.
4. Wacht op het akkoord van de eigenaar. Begin niet eerder.

## 3. Bouw

1. Schrijf eerst de tests voor de punten onder 'Klaar als'. Laat zien dat ze falen.
2. Schrijf de code tot ze slagen. Volg het patroon van de voorbeeld-plugin.
3. Draai `node scripts/ascendia/verify.mjs` en los op wat rood is.

## 4. Controleer

1. Doe elke stap onder 'Controle in het spel' van de kaart, met de skill `ascendia-verify-ingame`. Gebruik de taak-id als `run`.
2. Laat de subagent `reviewer` de taak beoordelen: geef hem de taak-id en de uitvoer van `git diff --name-only` tegen de hoofdbranch. Los op wat hij terecht meldt; zeg het erbij als je het ergens niet mee eens bent.
3. Draai `node scripts/ascendia/verify.mjs` nog één keer.

## 5. Lever op

1. Voeg alleen de bestanden van de taak toe, met `git add <pad>` per pad. Gebruik nooit `git add -A`.
2. Commit met een titel die begint met de id en de fase tussen haken, zoals `[R1-027b] Vexa: fight and arena`.
3. Push de branch met haar naam erbij: `git push -u origin <branch>`. De poort op `git push` draait `verify.mjs --push`; is iets rood, los het dan op.
4. Open de pull request met `gh pr create --base main --title "[<id><fase>] ..." --body-file <bestand>`. De titel begint met dezelfde id en fase.
5. De beschrijving, in het Nederlands, bevat:
   - wat er gebouwd is, in drie tot vijf zinnen;
   - per punt van 'Klaar als': de test of het bewijs;
   - de uitvoer van `verify.mjs`;
   - de stappen van 'Controle in het spel' met wat je zag, en de bestandsnamen van de screenshots;
   - wat de reviewer meldde en wat je ermee deed;
   - wat je in `notes/ascendia/findings.md` hebt gezet.
6. Sluit af met `Ready to test: http://localhost:<PORT> (<branch>)` en wat de eigenaar zelf moet spelen. Als hij akkoord is, merget hij zelf.
7. Wacht tot `gh pr checks <nummer>` groen is. Mergen doet de eigenaar zelf, op GitHub met 'Squash and merge'; de shell-wacht weigert het jou. Wacht tot hij zegt dat het gedaan is. Ga dan terug naar `main` met `git switch main` en `git pull`.
8. Zeg tot slot: "Typ `/clear` en `/ascendia-task` voor de volgende taak."

## Stop en vraag

Stop zodra: het ontwerp of de speckaart iets niet zegt dat je nodig hebt; een hook weigert en je denkt dat de regel niet klopt; de taak de kern of een plugin van TSPS moet wijzigen; of een punt van 'Klaar als' niet haalbaar blijkt. Leg uit wat er speelt en wat de keuzes zijn. Omzeil geen weigering, ook niet via de shell of een script.
