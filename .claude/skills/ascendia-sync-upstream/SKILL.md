---
name: ascendia-sync-upstream
description: Haalt de nieuwste versie van TSPS binnen in de fork van Ascendia. Alleen de eigenaar start dit.
disable-model-invocation: true
---

Haal de nieuwste TSPS binnen. De branch heet `sync/<datum>`; de eigenaar heeft hem gemaakt met `node scripts/ascendia/start.mjs <id van de sync-taak>`, of je maakt hem nu vanaf de hoofdbranch.

1. Controleer de remote: `git remote -v`. Ontbreekt `upstream`, voeg hem toe: `git remote add upstream https://github.com/RSPSApp/tsps.git`.
2. `git fetch upstream` en `git merge upstream/main`.
3. Bij een conflict:
   - in een bestand van TSPS: neem hun versie, tenzij Ascendia daar bewust iets wijzigde. Dat laatste hoort zeldzaam te zijn; noteer elk geval.
   - in `server/data/definitions/world.json` of `custom-items.json`: houd beide kanten; onze regels en rijen blijven staan.
   - in een gegenereerd bestand: los het nooit met de hand op. Neem hun versie.
   - onder `server/plugins/ascendia/`, `docs/ascendia/` of `.claude/`: daar hoort TSPS niets te wijzigen. Gebeurt het toch, stop en meld het.
4. Draai `npm run setup` als de afhankelijkheden veranderd zijn.
5. Draai `node scripts/ascendia/verify.mjs`. Breekt een test van Ascendia door een wijziging in TSPS, zoek uit welke wijziging en beschrijf die. Pas onze code alleen aan als de oplossing klein en duidelijk is; anders is het een bevinding voor de eigenaar.
6. Rook-test in het spel met `ascendia-verify-ingame`: inloggen, de gids openen, één teleport.
7. Push met `git push -u origin <branch>` en open de pull request met `gh pr create --base main --title "[<id>] Upstream-merge <datum>" --body-file <bestand>`. Beschrijf: tot welke commit van TSPS, elk conflict en hoe het is opgelost, en wat er in TSPS veranderd is dat Ascendia raakt.

Merge niet zelf.
