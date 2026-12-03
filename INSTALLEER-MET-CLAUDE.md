# Opdracht voor Claude Code: installeer het bouwpakket van Ascendia

Je installeert het bouwpakket van Ascendia op een eigen fork van TSPS, voor de eigenaar. Dit zijn de taken R0-001 en R0-002 van de roadmap. Werk de stappen in volgorde af, en laat na elke stap in één regel zien wat er gebeurde. Gaat iets mis, stop dan en leg het uit; probeer geen omwegen.

Je draait in een map met `ascendia-bouwpakket.zip` en dit bestand. De eigenaar werkt op gewoon Windows, met Git for Windows: gebruik de Bash-tool (Git Bash) voor de commando's hieronder.

## 1. Controleer wat er nodig is

- `git --version` werkt.
- `node --version` geeft 22.16 of hoger.
- `bash --version` werkt (Git Bash). Ontbreekt het, stop dan en vraag de eigenaar Git for Windows te installeren via https://git-scm.com/downloads/win en Claude Code opnieuw te starten.
- `gh auth status` zegt dat de eigenaar is ingelogd. Zo niet: stop en vraag de eigenaar zelf `gh auth login` te draaien. Typ of vraag nooit een wachtwoord of token.
- Lees de GitHub-naam van de eigenaar met `gh api user -q .login`. Hieronder heet die `<naam>`.

## 2. Fork en clone

- `gh repo fork RSPSApp/tsps --clone`. Bestaat de fork al, dan clonet dit hem alleen.
- Ga de map `tsps` in. Controleer met `git remote -v` dat `origin` naar `<naam>/tsps` wijst.
- Zet GitHub Actions aan in de fork; in een fork staan ze standaard uit:
  `gh api -X PUT repos/<naam>/tsps/actions/permissions -F enabled=true -f allowed_actions=all`

## 3. Pakket uitpakken en installeren

- Pak `../ascendia-bouwpakket.zip` uit in de map `tsps`, met `unzip -o`, met `tar -xf`, of met PowerShell `Expand-Archive -Force`. Bestanden van TSPS worden niet overschreven.
- Controleer dat `.claude/settings.json` en `docs/ascendia/roadmap.md` bestaan.
- Draai `node scripts/ascendia/installeer.mjs`. Het moet eindigen met "Klaar".

## 4. CODEOWNERS

- Kopieer `CODEOWNERS.voorbeeld` naar `.github/CODEOWNERS` en vervang `JOUW-GEBRUIKERSNAAM` door `<naam>`.

## 5. Commit en push

- `git add -A`
- `git commit -m "[R0-001] bouwpakket Ascendia"`
- `git push origin main`

Dit is de enige keer dat er rechtstreeks op `main` gepusht wordt. Na stap 6 kan dat niet meer.

## 6. Bescherm main

Zet squash-merge aan, met de titel van de pull request als titel van de commit:

```
gh api -X PATCH repos/<naam>/tsps -F allow_squash_merge=true -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=PR_BODY
```

Zet daarna de branch-regel op `main`. Schrijf deze JSON naar een tijdelijk bestand en stuur hem mee met `--input`:

```json
{
  "required_status_checks": { "strict": false, "contexts": ["Ascendia CI", "Ascendia paden"] },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
```

```
gh api -X PUT repos/<naam>/tsps/branches/main/protection --input <bestand>
```

Controleer daarna met `gh api repos/<naam>/tsps/branches/main/protection` dat beide checks erin staan en force-push uit staat.

Een verplichte goedkeuring zetten we bewust niet aan: Claude Code werkt onder het account van de eigenaar, en op GitHub kun je je eigen pull request niet goedkeuren. De eigenaar keurt goed door zelf te mergen.

## 7. TSPS starten

- `npm run setup`. Dit kan een tijd duren.
- Start `yarn start` op de achtergrond. Wacht tot `http://localhost:3000` antwoordt (bijvoorbeeld met `curl -sI http://localhost:3000`), en stop de server dan weer.
- Antwoordt hij na tien minuten nog niet, stop dan en laat de laatste regels van de uitvoer zien.

## 8. Rapport

Geef de eigenaar een kort rapport: wat er gelukt is, de link naar de fork, en wat er eventueel misging. Sluit af met deze tekst, letterlijk:

> De installatie is klaar. Doe nu zelf nog drie dingen:
>
> 1. Start een nieuwe sessie in de map `tsps` (`cd tsps` en dan `claude`), zeg ja als gevraagd wordt of je de map vertrouwt, typ `/hooks` en controleer dat je vier hooks ziet. Vraag daarna: "Voeg een lege regel toe aan docs/ascendia/roadmap.md." Claude Code hoort te weigeren.
> 2. Zeg in die sessie: "Vink R0-001 en R0-002 af." Claude Code vraagt je akkoord.
> 3. Start Claude Code in de map `tsps` met `claude`, en typ `/ascendia-task`. Na elke afgeronde taak typ je `/clear` en weer `/ascendia-task`.

Vink in deze sessie niets af; dat gebeurt in de nieuwe sessie, met akkoord van de eigenaar.
