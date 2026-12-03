---
name: ascendia-verify-ingame
description: Controleert een wijziging van Ascendia in het draaiende spel met de agent-tools van TSPS, zonder zelf een client te bedienen. Gebruik dit voor de stappen onder 'Controle in het spel' van een taakkaart.
---

De volledige uitleg van de tools staat in `server/docs/agents/testing.md`. Lees die de eerste keer. Dit is de korte vorm voor Ascendia.

## Voorbereiden

1. Je werkt in je eigen worktree, op je eigen poorten. `scripts/wt ls` toont ze. Verbind nooit met de server van een andere worktree.
2. Start de server en de client met `yarn start` op de achtergrond, als ze nog niet draaien.
3. `scripts/agents/mcp --list` toont elke tool met zijn invoer. Roep tools aan als `scripts/agents/mcp <tool> '<json>'`.

## Een controle opzetten

1. Log een testspeler in: `scripts/agents/mcp login '{"username":"t1","password":"pw12345"}'`. Gebruik `t2` en verder voor een party.
2. Zet de speler in de juiste stand met de beheerderscommando's van Ascendia, via de tool `command`. Ze bestaan pas zodra de taak die ze bouwt klaar is:
   - `asc info`: de stand tonen (tellers, open sleutels, de lopende Climb, bonussen);
   - `asc set <n>`: Ascension I tot en met n voltooid; `asc reset`: alles terug;
   - `asc counter <naam> <waarde>`: een teller zetten; `asc flag <naam>`: een vlag zetten;
   - `asc bonus <damage|dropRate> <procent> <minuten>`: een tijdelijke testbonus;
   - onderdelen voegen hun eigen subcommando's toe, zoals `asc bastion <golf>`. De kaart van een taak noemt ze.

   Een sleutel los open- of dichtzetten kan niet: het register leidt alles af uit de voltooide Ascensions en de tellers. Zet dus de Ascension of de teller die bij de sleutel hoort.
3. Verplaats de speler met `command` en `tele x y z`, of laat hem lopen met `travel_to`.

## Wat je bijna altijd controleert

| Wat | Hoe |
| --- | --- |
| Het slot is dicht | Zonder de sleutel: doe de handeling (`object_option`, `npc_option`, `can_teleport`). Verwacht een weigering en de slot-melding in `messages`. |
| Er is niets veranderd bij een weigering | `observe` vóór en na: positie, inventory en valuta zijn gelijk. |
| Het slot is open | Met de sleutel: dezelfde handeling slaagt. |
| Een gevecht | `can_attack`, dan aanvallen; verlaag de HP met `set_npc_hitpoints` als het gevecht echt begonnen is. |
| Tellers en stappen | `asc info` of `observe` na de handeling. |
| Opslaan | `logout`, `login`, en dezelfde stand opnieuw uitlezen. |
| Tijd | `advance_time` voor alles wat op een klok loopt. |

## Screenshots

1. Zet de scène eerst klaar met de tools hierboven.
2. `scripts/agents/mcp vision_screenshot '{"player":"t1","run":"<taak-id>","label":"<wat-je-ziet>"}'` geeft het pad van de PNG.
3. Bekijk de PNG zelf met Read voordat je hem als bewijs noemt. Klopt wat je ziet met wat de kaart vraagt?
4. Commit screenshots niet. Noem in de pull request de bestandsnamen onder `exports/<taak-id>/screenshots/` en wat elk toont.

## Wat dit niet kan

Hoe iets voelt, of een animatie op tijd komt en of een gevecht leuk is, ziet alleen een mens. Schrijf in de pull request wat de eigenaar zelf moet spelen.

Faalt een tool of start de server niet, stop dan en meld de fout met de uitvoer. Sla de controle niet over en schrijf niet op dat iets werkt als je het niet gezien hebt.
