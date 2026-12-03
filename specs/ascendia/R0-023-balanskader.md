# Speckaart: R0-023 · Het balanskader: de krachtcurve per Ascension

## 1. Wat het is

Het balanskader is de meetlat voor elk cijfer van Ascendia. Het zegt per Ascension hoe sterk een speler is, hoe lang een boss duurt, wat een uur spelen oplevert en welke stats elke gear-tier krijgt. Geen speler ziet het. Elke speckaart hierna kiest haar cijfers binnen deze banden, en R0-024 zet de tabellen in `server/plugins/ascendia/balance/data/curve.json` en rekent er per release mee. Het geldt voor Ascension I tot X; het heeft geen eigen sleutel, want het opent niets.

Kort, voor de eigenaar:

- **Kracht.** Een speler op Ascension III doet ongeveer 50 schade per seconde, op X ongeveer 4.100. Op X raakt hij met een gewone aanval tot ongeveer 2.300, of 25.000 met het volle bonusplafond.
- **Eindwapen.** Attack-bonus 6.900 (het ontwerp zegt 'rond de 7.000'), strength-bonus 5.000.
- **Bosses.** Vexa kost een speler op III ongeveer 5 minuten. The First Sovereign kost solo ongeveer 51 minuten, met 4 spelers 20 en met 8 spelers 15.
- **Een harde grens.** De client toont een treffer hooguit als 32.767. Het kader houdt de grootste gewone treffer daaronder. Daardoor kan een speler op X niet veel harder dan zo'n 4.000 tot 5.000 per seconde. Dat maakt de zwaarste bosses lang.
- **Drie voorstellen voor HP.** The Shardback groeit per deelnemer met zijn kracht mee. The Zenith Sentinel krijgt 75.000 HP en Terrath 1.250.000 HP plus pilaren.
- **XP.** Skills die XP uit schade krijgen gaan op 1×, want de grote schade is al het tempo. Slayer op Field-taken gaat voorlopig op 50×, zodat level 110 haalbaar is in Ascension V; de Slayer-taak meet het precieze getal. De andere skills gaan op 10×. Het tempo is gelijk voor alle vier de modi.
- **Lunarite.** Een Lunar Warden of Starborn geeft altijd één stuk per kill. Wie de set draagt, verbruikt er twee per uur.
- **Wat niet goed past.**
  - De eerste kill op een Lunar Warden of een Starborn duurt voor een speler op V ongeveer 32 minuten. Ze hebben tien keer zoveel HP als de Colossi, die tegelijk opengaan. Zie open vraag 3.
  - Een Private chamber (25.000 Trophy tickets) is tot Ascension VI duurder dan het kader voor een toegang. Zie open vraag 12.

Een cijfer met 'voorstel' komt uit deze kaart. Een cijfer met een plek erbij komt uit het ontwerp of uit TSPS.

## 2. Uit het ontwerp

Letterlijk overgenomen. Alleen de namen van Ascendia; de herkomstkolom van het ontwerp staat er niet in.

**Aannames** (`docs/ascendia/design.md:34-40`)

- A2: "Elke set op de gear-ladder is één set van vijf stukken (helm, body, legs, gloves, boots), tenzij de speckaart anders zegt."
- A3: "De gear-ladder telt elf tiers in vaste volgorde. Forging-tier N zijn de recepten voor set N."
- A4: "Level-eisen boven 99 gebruiken een virtueel level uit de XP. Of het XP-plafond naar 2 miljard gaat, beslist taak R1 'levels'."
- A7: "HP-waarden zonder cijfer in het ontwerp (The Shardback, The Zenith Sentinel, Terrath) legt de speckaart vast binnen het balanskader."
- A8: "Aanvallen, droptabellen en precieze stats staan niet in het ontwerp. Ze komen uit de speckaart die jij per onderdeel goedkeurt."
- `design.md:55`: "…het balanskader en de speckaarten leggen de definitieve cijfers vast."

**Bosses** (HP en soort uit `server/plugins/ascendia/data/design/content.json:4-96`; 'Opent bij' uit `design.md:246-258`)

| Boss | HP | Soort | Opent bij |
| --- | --- | --- | --- |
| Vexa, the Dune Matriarch | 12000 | Greater foe; de eerste echte boss | III |
| The Shardback | null | Wereldboss, elke 4 uur, HP schaalt mee, eigen drop rate | III |
| The Colossi | 60000 | Drie reuzen, één per combat-stijl | V |
| The Lunar Wardens | 600000 | Crimson, Azure en Umbral; droppen Lunarite | V |
| The Starborn | 600000 | Tegenhangers van de Wardens met eigen mechanieken | V |
| The Zenith Sentinel | null | Bewaker van de Zenith Trial | V |
| The Gravewarden | 30000 | Alpha-monster van Slayer | VI |
| The Obsidian Wyrm | 1000000 | Draak met één lange fase | VI |
| Maulgar the Devourer | 2000000 | Loopt tussen voedselbronnen; basis van de Devourer-lijn | VII |
| The Venomcrest Hydra | 1500000 | Vraagt 50.000 schade voor buit | VII |
| Terrath, the Living Mountain | null | Pilaren die geen spatschade nemen | VII |
| The Infernal Regent | 4000000 | Sleutel-boss; toegang met een Regent-zegel | IX |
| The First Sovereign | 10000000 | Eindboss, 1 tot 8 spelers; +2.000.000 HP per extra speler | X |

`content.json:2`: "hp null betekent: de speckaart legt het vast."

**Regels voor bosses en raids**

- `design.md:263`: "Voor 25.000 Trophy tickets huur je ongeveer een half uur een eigen kamer."
- `design.md:264`: "Zwaardere versies met 200.000 HP voor wie verder is." (Elite chambers; A6: open bij Ascension VI)
- `design.md:275`: "Er zijn vijf raids, elk voor 1 tot 6 spelers…"
- `content.json` `vaste_cijfers`: `sovereign_hp_per_extra_speler: 2000000`, `sovereign_max_spelers: 8`, `hydra_schade_voor_buit: 50000`, `shardback_uren: 4`, `raid_max_spelers: 6`, `private_chamber_trophy_tickets: 25000`, `elite_chamber_hp: 200000`.

**Gear en forging**

- `design.md:380`: "Meestal 85%; enkele recepten altijd raak, enkele 40%" (`forging_standaardkans_procent: 85`, `lunar_sword_kans_procent: 40`).
- De gear-ladder (`design.md:391-398`; tiers uit `content.json` `gear_ladder` en `speciale_gear`):

| Trede | Set | Bron |
| --- | --- | --- |
| Start | Ironbark, Duskweave, Stormhide | Trainingsvelden en Field-taken |
| Midden | Wyrmscale, Tidecaller, Prismshard, Aetherite | Greater foes, raids en de Colossi |
| Laat | Umbral, Skyforged, Abyssal, Forsworn | Alpha-monsters, The Maelstrom en de grote bosses |
| Boss-lijn | Devourer en Hexbound | Maulgar en het Era-gebied |
| Eindspel | Warlord | The Warfields op Hard |
| Eindspel | Venomcrest | De Venomcrest Hydra |
| Eindspel | Infernal Devourer | Gesmeed uit Devourer met onderdelen van de Infernal Regent |
| Tijdelijk | Lunarite, in Crimson, Azure en Umbral | De Lunar Wardens en de Starborn |

- `design.md:402`: "**Lunarite** geeft als volledige set 250% drop rate, en elk stuk vergaat na 2,5 uur combat."
- `design.md:403`: "**Infernal Devourer** valt na 27 tot 45 uur combat terug naar gewone Devourer; voor een ironman duurt dat twee keer zo lang."
- `design.md:420`: "…een eindwapen heeft een attack-bonus van rond de 7.000."

**Bonussen en het plafond**

- Beslissing (`design.md:19`): "Eén plafond van 1.000% voor iedereen. Ranks geven gemak en cosmetica, geen hoger plafond." `content.json:3`: `bonusplafond_procent: 1000`.
- `design.md:463`: "…elke bron van bonus loopt door één functie, die optelt en het plafond toepast. Geen enkel systeem telt zelf op."
- Bronnen met een cijfer:
  - Sovereign's Edge: "elke soort Ancient scherf die je bezit geeft 5% damage, tot 105%" (`design.md:411`).
  - Huntsman's Grimoire: "van 50% tot 250% damage, tegen 25% minder drop rate" (`design.md:233`).
  - Order Bond: "Tot 12% damage en drop rate" (`design.md:439`).
  - Wishkeeper's Gifts: "blijvende sets van 5%" (`design.md:443`).
  - Warlord crests: "drie geven 10% damage, drie 10% drop rate" (`design.md:297`).
  - Wheel of Stars: "een duur van 15 tot 60 minuten, een damage-bonus en een drop-rate-bonus van 100% tot 500%" (`design.md:344`).
  - Lunarite: 250% drop rate als set (zie hierboven).
  - Era-prestige: "Opnieuw beginnen voor 5% per keer, tot 50%" (`design.md:582`), alleen binnen de Era.

**Economie**

- Valuta (`design.md:477-492`; vanaf welke release uit `content.json` `valuta`):

| Valuta | Waar het vandaan komt | Waar het heen gaat | Actief vanaf release |
| --- | --- | --- | --- |
| Coins | Alles | Winkels en kleine kosten | 1 |
| Sunmarks | 1.000 coins per stuk | Forging en handel | 1 |
| Sunseals | De grootste eenheid, voor dure handel | De Sunday Draw, de High Auction, de Offering Brazier | 1 |
| Trophy tickets | Kills op monsters en bosses | Private chambers, forging, de Zenith Trial | 1 |
| Trophy seals | Een gebundelde vorm van Trophy tickets | Dure recepten | 1 |
| Slayer points | Slayer-taken | De Slayer-winkel | 1 |
| Bastion marks | Bastion Watch | De winkel van Bastion Watch | 1 |
| Watch tickets | Bastion Watch | Bastion Watch zelf | 1 |
| Maelstrom points | The Maelstrom | De Maelstrom-winkel | 3 |
| Tithe coins | Drops inleveren bij de Tithe Vault | De Tithe Store | 3 |
| Contract points | Contracts | Een contract afkopen voor 500 punten; de contract-winkel | 4 |
| Spirit points | De Sanctum of Echoes | De Sanctum-winkel | 4 |
| War tokens | The Warfields | War gear en draughts | 4 |
| Ancient hunt points | De Ancient Hunt | De winkel van de Ancient Hunt | 4 |
| Era pact points | Het Era-gebied | Era-beloningen | 5 |
| Ascendia credits | De store | Store-items; verhandelbaar | 5 |

- `design.md:496`: "Per week geldt een limiet per soort item, zodat één farm de winkel niet leegkoopt. Een Oathsworn-account krijgt 1,3 keer zoveel." `design.md:498`: "De Vault gaat open bij Ascension VII."
- `design.md:340`: "De toegang kost 10.000 Trophy tickets, die je alleen terugkrijgt bij een volledige clear."
- `design.md:416`: Crown en Ring of Ascendia "uit de Wishkeeper's chest, de Radiant Cache of voor 50 miljoen Tithe coins".
- `design.md:525`: "Een balans-simulatie rekent per release uit hoeveel er per uur binnenkomt en verdwijnt."

**Modi, Slayer en skilling**

- Modi (`design.md:195-198`): Standard "Volledige handel en de Market Board"; Ironsworn "Geen handel; Brother Aldwin kan de status weghalen"; Oathsworn "Ironsworn zonder weg terug; 1,3 keer zoveel Tithe coins bij het inleveren"; Ironband "Een groep ironmen met gedeelde bank in Highgate; status niet te verwijderen".
- `design.md:220`: Alpha vraagt "Slayer-level 110". `design.md:229`: "bij 250 taken krijg je de helft meer punten".
- `design.md:354`: "Alle niet-combat skills, met een XP-plafond van 2 miljard".

**Stappen op de Climb die dit kader timet** (`design.md:742-835`)

`asc2.verzamelskill` (level 30), `asc2.combat` (level 40), `asc4.vexa`, `asc6.warden`, `asc6.trial`, `asc6.slayer` (Slayer-level 110), `asc7.gravewarden`, `asc7.wyrm`, `asc8.maulgar`, `asc8.hydra`, `asc8.terrath`, `asc9.warfields` (Hard), `asc10.regent`.

## 3. Voorbeeld in TSPS

Er is geen plugin die als voorbeeld dient; het kader rekent met de formules die TSPS al heeft. Daar wijken we niet van af. De grote getallen komen uit de stats van items, de HP van NPC's en de bonusfunctie (R0-012), niet uit een andere formule.

| Wat | Waar in TSPS | Wat het voor het kader betekent |
| --- | --- | --- |
| Max hit (melee) | `server/src/main/typescript/elvarg/game/content/combat/formula/DamageFormulas.ts:171-182` | max hit = (effectief strength-level × (strength-bonus + 64) + 320) ÷ 640, naar beneden afgerond. Ranged gebruikt dezelfde vorm (`:350-354`). |
| Schade per treffer | `server/src/main/typescript/elvarg/game/content/combat/hit/PendingHit.ts:431-450` | Een treffer doet nooit meer dan de HP die het doelwit nog heeft. XP komt uit die afgekapte schade. |
| Trefkans | `server/src/main/typescript/elvarg/game/content/combat/formula/AccuracyFormulasDpsCalc.ts:398-404` | Is de aanvalsworp groter dan de verdedigingsworp, dan raak je met kans 1 − (verdediging + 2) ÷ (2 × (aanval + 1)). |
| Grootste treffer op het scherm | `server/src/main/typescript/elvarg/net/protocol/ClientProtocol.ts:3238-3242` | Een hitsplat gaat als getal tot 32.767 naar de client. Meer schade valt wel, maar het scherm toont dan 32.767. |
| Stats van een eigen item | `server/plugins/items/ItemDefinitionLoader.plugin.js:440-441` | Elk eindig getal mag; 7.000 attack kan. |
| Max hit van een eigen NPC | `server/src/main/typescript/elvarg/game/definition/loader/impl/NpcDefinitionLoader.ts:216-219` | Tot 10.000. Een speler heeft gewoon 99 HP, dus dat is ruim. |
| Combat-XP | `server/src/main/typescript/elvarg/game/content/combat/CombatFactory.ts:1056-1057`, `:1291-1318` | 4 XP per punt schade (plus 1,33 Hitpoints), uit de schade nadat plugins de treffer hebben afgemaakt. Een NPC kan minder geven met zijn `combatXpMultiplier`. |
| Slayer-XP | `server/plugins/skills/slayer/Tasks.Slayer.js:522-534` | Per kill op taak de HP van het monster. Een boss kan een eigen cijfer zetten via `slayer:task-kill`. |
| XP-tempo per modus | `server/plugins/modes/gridmaster/Account.GridMaster.js:61-70`; `onCanGainExperience` in `server/src/main/typescript/elvarg/plugins/PluginTypes.ts:393-401` | Een modus vermenigvuldigt de XP per skill bovenop het tempo van de wereld (`server/data/definitions/world.json:5`: `"experienceMultiplier": 1`). |
| XP-plafond | `server/src/main/typescript/elvarg/game/content/skill/SkillManager.ts:26` | Nu 200 miljoen per skill (A4: R1 'levels' beslist over 2 miljard). |
| Drop-kans | `server/plugins/npcs/NpcDrops.plugin.js:697-705`, `:768-781`, `:1187` | Een bonus vermenigvuldigt de kans (`npc-drops:chance`), maar nooit boven 100%. Extra rolls per kill kunnen via `npc-drops:extra-rolls`. |

## 4. Plek

n.v.t. Het balanskader is geen plek in de wereld.

## 5. Verloop of mechanieken

Hier staan de rekenregels. Wie een cijfer wil narekenen, gebruikt deze regels met de tabellen van hoofdstuk 6.

Een paar woorden die terugkomen:

- **Hitsplat**: het getal dat boven een speler of monster verschijnt als hij geraakt wordt.
- **Tick**: de klok van het spel, 0,6 seconde.
- **Aggressive**: de aanvalsstijl die strength traint; hij geeft +3 op het strength-level in de formule.
- **Aanvalsworp en verdedigingsworp**: twee getallen die het spel tegen elkaar legt om te bepalen of een aanval raak is. Hoe groter de aanvalsworp tegenover de verdedigingsworp, hoe vaker raak.
- **Roll**: één keer gooien op de droptabel. Een boss met twee rolls per kill gooit twee keer.

1. **De speler op niveau.** 'Speler op Ascension N' is iemand die de Climb van N heeft afgerond en aan de Climb van N+1 werkt. Hij heeft alles wat N opent, draagt de gear die bij N hoort (6.7) en heeft de bonus die bij N hoort (6.2). De bosses 'van N' zijn de bosses die N opent.
2. **Max hit.** De formule van TSPS (hoofdstuk 3). Het effectieve strength-level is level × gebed + 3 (aggressive) + 8. Gebed in de rekening: geen bij I en II, +15% bij III en IV, +23% vanaf V.
3. **Trefkans.** Een speler op niveau raakt de bosses van zijn Ascension in 75% tot 85% van zijn aanvallen; de rekening gebruikt 80%. Een boss-speckaart kiest defence-level en defence-bonus zo dat zijn verdedigingsworp in de band van 6.3 valt.
4. **Schade per seconde (DPS).** DPS = trefkans × (max hit ÷ 2) ÷ 2,4 s × (1 + damage-bonus ÷ 100). 2,4 seconden is een wapen van 4 ticks. De bonus telt bovenop de basis: +1.000% is 11 keer zo veel (open vraag 1).
5. **Elke stijl hetzelfde.** Melee, ranged en magic krijgen hetzelfde DPS-budget. Een sneller of trager wapen houdt dezelfde DPS: een wapen van 3 ticks krijgt een max hit van driekwart.
6. **Killtijd.** Killtijd = HP ÷ (DPS × 0,8). Je valt 80% van de tijd echt aan; de rest gaat op aan lopen, eten en mechanieken.
7. **De grens per treffer.** De grootste gewone treffer op X, met een sterk drankje (+19 strength) en het volle plafond, blijft onder 32.767. Daarom gaat de strength-bonus van wapen, set en accessoires samen nooit boven 12.150. Dat is een harde grens, ook als een gear-speckaart bovenin de banden van 6.7 kiest. Een speciale aanval of een wapen dat dubbel raakt (zoals de Dawnbringer sword op Ancient-monsters) laat in zijn speckaart zien dat elke treffer apart onder 32.767 blijft.
8. **Drop-kans.** Echte kans = basiskans × (1 + drop-bonus ÷ 100), hooguit 100%. Daarom is een basiskans nooit beter dan 1 op 20. Zo blijft hij met het volle plafond onder 100% (11 op 20). Een lange boss geeft liever meer rolls per kill dan een betere kans (hoofdstuk 7).
9. **XP.** Schade-skills krijgen 4 XP per punt schade, maar een treffer telt nooit meer dan de HP die het doelwit nog had. Op een boss is de XP dus groot; op een gewoon monster dat je met één klap doodt, is het 4 × zijn HP per kill. Slayer krijgt per kill de HP van het monster. Het tempo per modus vermenigvuldigt dat (6.8).
10. **Tempo.** De tijd per Ascension in 6.1 is wat een gewone speler nodig heeft. R0-024 rekent die tijd na en vergelijkt hem met deze tabel.
11. **Budget per Ascension.** Voor damage-bonus, drop-bonus en inkomsten geeft het kader een band per Ascension. De som van alle bronnen die op N open zijn, valt voor een speler op niveau binnen die band. Een systeem-speckaart zegt hoeveel van de band zij gebruikt.

## 6. Cijfers

### 6.0 Overzicht

| Wat | Waarde | Bereik uit het balanskader | Opmerking |
| --- | --- | --- | --- |
| Bonusplafond, damage en drop rate apart | 1.000% | ontwerp | `content.json:3`; telt bovenop de basis (open vraag 1) |
| Grootste treffer die de client toont | 32.767 | TSPS | `ClientProtocol.ts:3239` |
| Eindwapen: attack-bonus | 6.900 | 5.900–8.000 | ontwerp: rond de 7.000 |
| Eindwapen: strength-bonus | 5.000 | 4.200–5.700 | voorstel; open vraag 2 |
| Strength-bonus van een hele uitrusting op X | 11.000 | 9.900–12.100; harde grens 12.150 | voorstel; boven 12.150 past de grootste treffer niet meer |
| Grootste gewone treffer op X (drankje, 1.000%) | 29.667 | tot 32.767 | past |
| Trefkans van een speler op niveau | 80% | 75–85% | voorstel |
| Deel van een gevecht dat je aanvalt | 80% | | rekenaanname |
| Aanvalstempo in de rekening | 4 ticks (2,4 s) | | ander tempo: zelfde DPS |
| Beste basiskans van een drop met kans | 1 op 20 | | anders boven 100% met het plafond |
| The Shardback | per deelnemer naar zijn Ascension | 10.000 (III) tot 800.000 (X) per deelnemer | voorstel; 6.4 en open vraag 5 |
| The Zenith Sentinel | 75.000 HP | 4,0 min op V | voorstel |
| Terrath, the Living Mountain | 1.250.000 HP plus pilaren | 17,9 min op VII; met pilaren rond 21 | voorstel |
| Private chamber | 25.000 Trophy tickets | toegang: 5–30 min inkomsten | **past pas vanaf VII** (17–25 min). Op III kost hij 2,5–5 uur, op V 37–75 min, op VI 25–38 min: open vraag 12 |
| Zenith Trial | 10.000 Trophy tickets | op V 15–30 min inkomsten | past (toegang); terug bij een volledige clear |
| Elite chamber | 200.000 HP | 4,8 min op VI | past (band 1–5 min) |
| Contract afkopen | 500 Contract points | het loon van 5–10 contracten | past: een contract geeft 50–100 punten. In uren: 1,7–5 uur op VIII, 1,25–3,3 uur op X |
| De Crown of de Ring | 50.000.000 Tithe coins | topstuk: 100–200 uur | past: 125–180 uur op X. Oathsworn 96–140 uur, net onder de band door de 1,3× uit het ontwerp; open vraag 9 |
| Lunar Wardens en Starborn | 600.000 HP | eerste kill tot 30 min | **buiten de band**: 31,8 min op V; open vraag 3 |
| The Infernal Regent | 4.000.000 HP | een Ascension later 10–20 min | **net erboven**: 20,4 min op X; open vraag 3 |
| The First Sovereign | 10.000.000 HP + 2.000.000 per extra speler | solo tot 60 min, met 4 tot 25 | past: solo 51 min, 4 spelers 20 min, 8 spelers 15 min |
| Lunarite | 1 stuk per kill, altijd | | voorstel; open vraag 11 |
| XP schade-skills | 1× | | voorstel |
| XP Slayer op Field-taken | 50× | 33–88× | voorlopig; de Slayer-taak meet het (open vraag 10) |
| XP Slayer op Alpha-taken en hoger | 1× | | voorstel |
| XP overige skills | 10× | 5–25× | voorstel; open vraag 6 |

### 6.1 Tempo per Ascension

Voorstel, voor het 'midden'-tempo van open vraag 4. Het is de tijd van het afronden van N tot het afronden van N+1, voor een gewone speler die een mix speelt.

| Op Ascension | Tijd tot de volgende | Totaal sinds de start |
| --- | --- | --- |
| (Climb van I) | 0,5 uur | 0,5 uur |
| I | 2 uur | 2,5 uur |
| II | 4 uur | 6,5 uur |
| III | 8 uur | 14,5 uur |
| IV | 12 uur | 26,5 uur |
| V | 20 uur | 46,5 uur |
| VI | 30 uur | 76,5 uur |
| VII | 40 uur | 116,5 uur |
| VIII | 50 uur | 166,5 uur |
| IX | 60 uur | 226,5 uur (Ascended) |

### 6.2 De speler op niveau

Voorstel. Strength- en attack-bonus zijn de som van de hele uitrusting. De DPS-band rekent met 10% minder of meer strength, 75% of 85% trefkans en de onder- of bovenkant van de damage-bonus.

| Ascension | Level / effectief strength | Strength-bonus | Attack-bonus | Max hit | Damage-bonus | DPS | DPS-band |
| --- | --- | --- | --- | --- | --- | --- | --- |
| I | 40 / 51 | 300 | 420 | 29 | 0% | 5 | 4–5 |
| II | 60 / 71 | 700 | 980 | 85 | 0–20% | 16 | 12–20 |
| III | 75 / 97 | 1.500 | 2.100 | 237 | 20–40% | 51 | 40–64 |
| IV | 85 / 108 | 2.600 | 3.640 | 450 | 50–100% | 131 | 95–175 |
| V | 92 / 124 | 4.000 | 5.600 | 787 | 150–250% | 394 | 277–536 |
| VI | 99 / 132 | 5.500 | 7.700 | 1.148 | 300–400% | 861 | 646–1.117 |
| VII | 99 / 132 | 7.000 | 9.800 | 1.457 | 450–550% | 1.457 | 1.128–1.843 |
| VIII | 99 / 132 | 8.300 | 11.620 | 1.725 | 600–700% | 2.156 | 1.700–2.686 |
| IX | 99 / 132 | 9.700 | 13.580 | 2.014 | 800–900% | 3.189 | 2.551–3.921 |
| X | 99 / 132 | 11.000 | 15.400 | 2.282 | 950–1.000% | 4.089 | 3.371–4.887 |

- De attack-bonus is 1,4 keer de strength-bonus. Zo komt het eindwapen (45% van 15.400) op 6.900 attack.
- De uitrusting verdeelt zich zo: wapen 45%, de set van vijf 35%, accessoires samen 20% (amulet, ring, cape, Sovereign's wings en de rest). Op X zijn de accessoires dus samen rond 3.100 attack en 2.200 strength.
- Tijdelijke bronnen zoals de Wheel of Stars komen bovenop de band, tot het plafond.

### 6.3 Trefkans

Voorstel. De aanvalsworp is (level × gebed + 8) × (attack-bonus + 64); gebed voor attack: +15% bij III en IV, +20% vanaf V. Een boss-speckaart kiest (defence-level + 9) × (defence-bonus + 64) binnen de band.

| Ascension | Aanvalsworp speler | Verdedigingsworp boss (85% tot 75% trefkans) |
| --- | --- | --- |
| I | 23.000 | 7.000–12.000 |
| II | 71.000 | 21.000–35.000 |
| III | 200.000 | 61.000–100.000 |
| IV | 390.000 | 120.000–190.000 |
| V | 670.000 | 200.000–330.000 |
| VI | 980.000 | 290.000–490.000 |
| VII | 1.200.000 | 370.000–620.000 |
| VIII | 1.500.000 | 440.000–740.000 |
| IX | 1.700.000 | 520.000–860.000 |
| X | 1.900.000 | 580.000–970.000 |

**Schade van bosses op spelers.** Een speler houdt 99 HP; bosses slaan dus op de schaal van het gewone spel. Een boss raakt een speler op niveau in 30% tot 50% van zijn aanvallen, zonder beschermingsgebed. Zijn aanvalsworp is daarvoor 0,6 tot 1 keer de verdedigingsworp van de speler. Dat is (level × gebed + 8) × (defence-bonus + 64), met gebed +15% bij III en IV en +25% vanaf V. De defence-bonus van een hele uitrusting is 0,8 keer de strength-bonus.

| Ascension | Defence-bonus | Verdedigingsworp speler | Aanvalsworp boss | Max hit van een gewone aanval |
| --- | --- | --- | --- | --- |
| I | 240 | 15.000 | 8.800–15.000 | 5–15 |
| II | 560 | 42.000 | 25.000–42.000 | 5–15 |
| III | 1.200 | 120.000 | 71.000–120.000 | 15–30 |
| IV | 2.100 | 230.000 | 140.000–230.000 | 15–30 |
| V | 3.200 | 400.000 | 240.000–400.000 | 25–40 |
| VI | 4.400 | 580.000 | 350.000–580.000 | 25–40 |
| VII | 5.600 | 740.000 | 450.000–740.000 | 30–50 |
| VIII | 6.600 | 870.000 | 520.000–870.000 | 30–50 |
| IX | 7.800 | 1.000.000 | 620.000–1.000.000 | 40–60 |
| X | 8.800 | 1.200.000 | 700.000–1.200.000 | 40–60 |

Een speciale aanval mag tot twee keer de max hit, als de speler hem kan ontwijken.

### 6.4 Killtijden per boss

Solo, met de speler op niveau. 'Erna' is dezelfde boss voor een speler op de Ascension daarna.

Ascension I, II, IV en VIII openen geen boss uit deze lijst. Bij IV gaan The Skyhold en Rimevault open, bij VIII de Sanctum of Echoes en The Warfields; hun tijden staan bij de banden onder de tabel. Op I en II vecht een speler op de trainingsvelden, op Field-taken en in Bastion Watch.

| Boss | HP | Van Ascension | Killtijd | Erna | Kills per uur | Past in de band? |
| --- | --- | --- | --- | --- | --- | --- |
| Vexa, the Dune Matriarch | 12.000 | III | 4,9 min | 1,9 min | 12,3 | ja (1–5 min) |
| The Colossi | 60.000 | V | 3,2 min | 87 s | 18,9 | ja (1–5 min) |
| The Zenith Sentinel | 75.000 (voorstel) | V | 4,0 min | 1,8 min | 15,1 | ja (1–5 min) |
| The Lunar Wardens | 600.000 | V | 31,8 min | 14,5 min | 1,9 | **nee**: eerste kill boven 30 min |
| The Starborn | 600.000 | V | 31,8 min | 14,5 min | 1,9 | **nee**: eerste kill boven 30 min |
| The Gravewarden | 30.000 | VI | 44 s | 26 s | 82,7 | ja (30 s – 2 min) |
| The Obsidian Wyrm | 1.000.000 | VI | 24,2 min | 14,3 min | 2,5 | ja |
| Maulgar the Devourer | 2.000.000 | VII | 28,6 min | 19,3 min | 2,1 | ja |
| The Venomcrest Hydra | 1.500.000 | VII | 21,4 min | 14,5 min | 2,8 | ja |
| Terrath, the Living Mountain | 1.250.000 (voorstel) | VII | 17,9 min | 12,1 min | 3,4 | ja; met pilaren rond 21 en 14,5 min |
| The Infernal Regent | 4.000.000 | IX | 26,1 min | 20,4 min | 2,3 | eerste kill ja; erna **net boven** 20 min (open vraag 3) |
| The First Sovereign | 10.000.000 | X | 51,0 min | – | 1,2 | ja (solo tot 60 min) |

**Banden voor killtijden** (voorstel):

| Soort | Band |
| --- | --- |
| Greater foe en kleine boss (Vexa, Colossi, Zenith Sentinel, Elite chambers) | 1–5 min op de Ascension waar hij opengaat |
| Alpha-monster (Gravewarden) | 30 s – 2 min |
| Grote boss (Wardens, Starborn, Wyrm, Maulgar, Hydra, Terrath, Regent) | eerste kill tot 30 min; een Ascension later 10–20 min |
| Eindboss (First Sovereign) | solo tot 60 min; met 4 spelers tot 25 min |
| Raid-clear: The Skyhold, Rimevault (IV) | 20–40 min |
| Raid-clear: The Maelstrom (VI) | 30–45 min |
| Sanctum of Echoes (VIII) | 10–20 min per Echo Lord |
| The Warfields (VIII) | Easy 30–45 min, Hard 45–60 min |

**The First Sovereign in een groep.** Met 2 spelers 30,6 min, met 4 spelers 20,4 min, met 8 spelers 15,3 min. Elke extra speler voegt 2.000.000 HP toe.

**The Venomcrest Hydra.** 50.000 schade voor buit is voor een speler op VII 43 seconden werk. Tot 30 spelers kunnen dus elk buit halen.

**The Shardback** (voorstel). Hij komt elke 4 uur. Elke deelnemer voegt HP toe naar zijn eigen Ascension, zodat het gevecht rond 4 minuten duurt, wie er ook meedoet. Hij gaat open bij III, dus spelers op I en II doen niet mee.

| Deelnemer op | III | IV | V | VI | VII | VIII | IX | X |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| HP per deelnemer | 10.000 | 25.000 | 75.000 | 170.000 | 280.000 | 410.000 | 600.000 | 800.000 |

**The Zenith Sentinel** (voorstel): 75.000 HP. Hij gaat open bij V, net als de Colossi (60.000). Een speler op V doet hem in 4 minuten, een speler op VI in minder dan 2.

**Terrath, the Living Mountain** (voorstel): 1.250.000 HP voor de boss zelf. Zijn pilaren nemen geen spatschade; zijn speckaart kiest hun HP zo dat ze hooguit een vijfde toevoegen aan de tijd van de boss. Dan duurt het geheel rond 21 minuten op VII (17,9 × 1,2), ongeveer even lang als de Hydra, die tegelijk opengaat.

### 6.5 Drop rates per Ascension

Voorstel. 'Vast' is de som van de bronnen die je blijvend hebt. 'Tijdelijk' komt erbovenop, tot het plafond van 1.000%.

| Ascension | Drop-bonus vast | Tijdelijk erbij |
| --- | --- | --- |
| I | 0% | – |
| II | 0–10% | – |
| III | 10–30% | – |
| IV | 30–60% | – |
| V | 60–120% | Lunarite +250% (als je de set kunt bijhouden; hoofdstuk 7) |
| VI | 120–200% | Lunarite +250%, Wheel of Stars +100–500% |
| VII | 200–300% | idem |
| VIII | 300–425% | idem |
| IX | 425–575% | idem; het Grimoire kost 25% |
| X | 575–750% | idem |

**Basiskans per soort drop.** Een boss-speckaart rekent de basiskans uit met: N = kills per uur × doeluren × (1 + vaste drop-bonus ÷ 100), en neemt 1 op N, nooit beter dan 1 op 20. Haalt de boss met 1 op 20 het doel niet, dan krijgt hij meer rolls per kill: de tijd per unieke drop bij één roll, gedeeld door 2 uur, naar boven afgerond. De doeluren zijn per drop voor een speler op niveau:

| Soort drop | Doel |
| --- | --- |
| Gewone unieke drop (onderdeel, set-stuk) | één per 1–2 uur |
| Zeldzame drop (wapen) | één per 10–20 uur |
| Companion | één per 75–150 uur |

Uitgerekend voor de bosses van het ontwerp staat het in hoofdstuk 7.

### 6.6 Inkomsten per uur per valuta

Voorstel. Dit is wat een uur van die content oplevert voor een speler op niveau, niet alles tegelijk. 'k' is duizend, 'mln' miljoen; '–' is nog dicht. De schaal is een keuze; wat telt, is de verhouding tussen prijs en inkomsten (zie de regel onder de tabel).

| Valuta | I | II | III | IV | V | VI | VII | VIII | IX | X |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Coins | 50–100k | 100–250k | 250–500k | 0,5–1 mln | 1–2 mln | 2–4 mln | 4–6 mln | 6–9 mln | 9–13 mln | 13–18 mln |
| Sunmarks | 50–100 | 100–250 | 250–500 | 500–1.000 | 1.000–2.000 | 2.000–4.000 | 4.000–6.000 | 6.000–9.000 | 9.000–13.000 | 13.000–18.000 |
| Trophy tickets | 1–2k | 2–5k | 5–10k | 10–20k | 20–40k | 40–60k | 60–90k | 90–130k | 130–180k | 180–250k |
| Slayer points | 20–40 | 20–40 | 30–60 | 30–60 | 30–60 | 60–120 | 60–120 | 60–120 | 60–120 | 60–120 |
| Bastion marks | – | 60–120 | 80–160 | 120–240 | 150–300 | 180–360 | 200–400 | 250–500 | 300–600 | 300–600 |
| Watch tickets | – | 10–30 | 10–30 | 10–30 | 10–30 | 10–30 | 10–30 | 10–30 | 10–30 | 10–30 |
| Maelstrom points | – | – | – | – | – | 300–600 | 400–800 | 500–1.000 | 500–1.000 | 500–1.000 |
| Tithe coins | – | – | – | – | – | – | 50–100k | 100–175k | 175–275k | 275–400k |
| Contract points | – | – | – | – | – | – | – | 100–300 | 125–350 | 150–400 |
| Spirit points | – | – | – | – | – | – | – | 150–300 | 200–400 | 250–500 |
| War tokens | – | – | – | – | – | – | – | 400–800 | 600–1.200 | 700–1.400 |
| Ancient hunt points | – | – | – | – | – | – | – | – | 100–200 | 150–300 |

- **Sunmarks** zijn coins gedeeld door 1.000 (`sunmark_in_coins: 1000`): wie zijn coins omwisselt, krijgt dit.
- **Sunseals** en **Trophy seals** krijg je door om te wisselen of te bundelen. De koers staat niet in het ontwerp; zie open vraag 7.
- **Era pact points**: n.v.t. Ze komen pas in release 5 met de eerste Era, die een eigen ladder heeft; de balansronde van release 5 (R5-017) legt ze vast.
- **Ascendia credits**: n.v.t. Ze komen uit de store en worden niet per uur verdiend.
- **Slayer points** per taak: Field 10–20, Alpha 30–50 (vanaf VI). Een streak van 250 geeft de helft meer (ontwerp).
- **Contract points** per gewonnen contract: 50–100, bij 2 tot 4 contracten per uur (een Echo Lord kost 10–20 minuten, een andere boss vaak langer). Afkopen (500) kost dus het loon van 5 tot 10 contracten.
- **Tithe coins** voor Oathsworn: 1,3 keer de tabel (ontwerp). De weeklimiet per item in de Tithe Vault mag dit tempo bij gewoon spelen niet raken.
- **Per kill.** Een boss-speckaart deelt het uurloon door de kills per uur. Voorbeeld: Vexa op III geeft 5.000–10.000 Trophy tickets per uur bij 12,3 kills, dus 400–800 per kill.

**Regel voor prijzen.** Een prijs staat in uren inkomsten van die valuta, op de Ascension waar je het koopt:

| Soort | Kost |
| --- | --- |
| Verbruiksartikel (drankje, ward, toegang) | 5–30 min |
| Iets afkopen of overslaan (een contract) | het loon van 5–10 keer dat iets doen |
| Onderdeel of set-stuk | 1–3 uur |
| Volledige set uit de smederij | 2–4 uur aan Sunmarks, plus de onderdelen |
| Zeldzaam item | 10–40 uur |
| Topstuk (de Crown of de Ring of Ascendia) | 100–200 uur |

### 6.7 Gear per tier

Voorstel. Elke set hoort bij de Ascension waar hij vandaan komt; daartussen ligt de set midden tussen twee Ascensions in. De cijfers zijn de som van de hele set (vijf stukken, A2) en van het wapen van die tier. 'Defence' is de bonus tegen elke stijl. De band is 15% onder en boven het midden.

Harde grens (regel 7 van hoofdstuk 5): op X blijft de strength-bonus van wapen, set en accessoires samen onder 12.150. Wie bovenin de banden kiest (5.700 + 4.400 + 2.200 = 12.300), moet een ander deel lager zetten.

| Set | Hoort bij | Set: attack | Set: strength | Set: defence | Wapen: attack | Wapen: strength |
| --- | --- | --- | --- | --- | --- | --- |
| Ironbark | I | 120–170 | 89–120 | 180–240 | 160–220 | 110–160 |
| Duskweave | II | 290–390 | 210–280 | 420–560 | 370–510 | 270–360 |
| Stormhide | III | 620–850 | 450–600 | 890–1.200 | 800–1.100 | 570–780 |
| Wyrmscale | IV | 1.100–1.500 | 770–1.000 | 1.500–2.100 | 1.400–1.900 | 990–1.300 |
| Tidecaller | IV–V | 1.300–1.800 | 960–1.300 | 1.900–2.600 | 1.700–2.300 | 1.200–1.700 |
| Prismshard | V | 1.700–2.300 | 1.200–1.600 | 2.400–3.200 | 2.100–2.900 | 1.500–2.100 |
| Lunarite | V | 1.700–2.300 | 1.200–1.600 | 2.400–3.200 | – | – |
| Aetherite | V–VI | 2.000–2.600 | 1.400–1.900 | 2.800–3.800 | 2.500–3.400 | 1.800–2.400 |
| Umbral | VI | 2.300–3.100 | 1.600–2.200 | 3.300–4.400 | 2.900–4.000 | 2.100–2.800 |
| Skyforged | VI–VII | 2.600–3.500 | 1.800–2.500 | 3.700–5.000 | 3.300–4.500 | 2.400–3.200 |
| Abyssal | VII | 2.900–3.900 | 2.100–2.800 | 4.200–5.600 | 3.700–5.100 | 2.700–3.600 |
| Forsworn | VII–VIII | 3.200–4.300 | 2.300–3.100 | 4.500–6.100 | 4.100–5.500 | 2.900–3.900 |
| Devourer | VIII | 3.500–4.700 | 2.500–3.300 | 4.900–6.700 | 4.400–6.000 | 3.200–4.300 |
| Hexbound | VIII | 3.500–4.700 | 2.500–3.300 | 4.900–6.700 | 4.400–6.000 | 3.200–4.300 |
| Venomcrest | VIII–IX | 3.700–5.100 | 2.700–3.600 | 5.300–7.200 | 4.800–6.500 | 3.400–4.600 |
| Warlord | IX | 4.000–5.500 | 2.900–3.900 | 5.800–7.800 | 5.200–7.000 | 3.700–5.000 |
| Infernal Devourer | X | 4.600–6.200 | 3.300–4.400 | 6.500–8.900 | 5.900–8.000 | 4.200–5.700 |

- **Per stuk.** Een set verdeelt zich zo: body 30%, legs 25%, helm 20%, gloves 12,5%, boots 12,5%.
- **Lunarite** heeft de stats van zijn Ascension; zijn waarde is de drop rate (250% als set) en hij slijt (ontwerp). Een Lunar sword valt onder de wapens van V. Hoeveel Lunarite er valt, staat in hoofdstuk 7.
- **Infernal Devourer** zakt na 27 tot 45 uur combat terug naar Devourer (ontwerp).
- **Het eindwapen** op X: attack 5.900–8.000 en strength 4.200–5.700. Sovereign's Edge, het sterkste zwaard, zit bovenin die band; zijn eigen bonus (tot 105%) telt mee in de damage-bonus van 6.2.
- **Magic.** Een staf of spreuk krijgt een max hit die dezelfde DPS geeft als het melee-wapen van die tier, omdat de magic-formule van TSPS niet op strength-bonus rust.
- **Ranged** gebruikt dezelfde getallen, met ranged strength in plaats van strength.

### 6.8 XP-tempo per modus

Voorstel. De wereld blijft op `experienceMultiplier: 1`. Ascendia zet het tempo per skill en per modus met `onCanGainExperience`, zoals GridMaster dat doet (hoofdstuk 3).

| Modus | Schade-skills (Attack, Strength, Defence, Ranged, Magic, Hitpoints) | Slayer op Field-taken | Slayer op Alpha-taken en hoger | Overige skills, Prayer inbegrepen | Verder per modus (ontwerp) |
| --- | --- | --- | --- | --- | --- |
| Standard | 1× | 50× (voorlopig) | 1× | 10× | Volledige handel en de Market Board |
| Ironsworn | 1× | 50× (voorlopig) | 1× | 10× | Geen handel |
| Oathsworn | 1× | 50× (voorlopig) | 1× | 10× | 1,3× Tithe coins |
| Ironband | 1× | 50× (voorlopig) | 1× | 10× | Gedeelde bank |

Waarom deze getallen:

- **Schade-skills 1×.** XP komt uit schade, en de schade is in Ascendia al groot. Op bosses maakt een speler op III zo'n 590.000 combat-XP per uur, op VI 9,9 miljoen en op X 47 miljoen. Op gewone monsters is het minder: een treffer telt nooit meer dan de HP die het monster nog had, dus een kill geeft 4 × zijn HP. De levels van 6.2 (40 op I, rond 85 op IV, 99 tijdens V) zijn daarmee naar schatting haalbaar; R0-024 rekent het na.
- **Slayer op Field-taken 50×, voorlopig.** Level 110 vraagt 38.737.661 XP, en de Climb van VI vraagt het. Slayer-XP is per kill de HP van het monster. Field-taken zijn de gewone monsters van TSPS, met hun gewone HP, en vanaf III doodt een speler ze met één klap. Zijn Slayer-XP hangt dus af van het aantal kills per uur, niet van zijn schade.
  - Geschat: 30.000 tot 80.000 Slayer-XP per uur bij 1×. Dat is nog niet gemeten.
  - Met 35% van de tijd op Slayer heeft een speler tot 80% van Ascension V ongeveer 15 uur Slayer gedaan. Hij heeft dus gemiddeld ongeveer 2,6 miljoen per uur nodig.
  - Dat geeft een factor van 33 tot 88. De Slayer-taak meet de echte XP per uur met de agent-tools en zet de factor zo dat level 110 rond 80% van V komt.
  - De factor gaat via `slayer:task-kill` (`Tasks.Slayer.js:522-526`), zodat hij alleen voor Field-taken geldt.
- **Slayer op Alpha-taken en hoger 1×.** Die monsters zijn van Ascendia zelf en hebben al grote HP. De Gravewarden geeft 30.000 per kill, dus bij 82 kills per uur ongeveer 2,5 miljoen per uur.
- **Overige skills 10×.** Level 30 in een verzamelskill (Climb van II) kost dan een paar minuten, en level 99 per skill ongeveer 13 tot 22 uur.
- **Alle modi gelijk.** Het ontwerp compenseert de modi zonder handel al op andere plekken: meer Tithe coins voor Oathsworn, en Infernal Devourer die twee keer zo lang meegaat. Zie open vraag 8.

## 7. Buit en beloningen

Voorstel. De basiskansen volgen uit de regel van 6.5, met de killtijd van 6.4 en de vaste drop-bonus van de Ascension van de boss. De companion gaat naar het collection log van de boss (ontwerp: "Elke boss heeft een collection log en een companion als zeldzame drop", `design.md:265`).

| Item | Kans | Aantal | Uniek | In het log |
| --- | --- | --- | --- | --- |
| Gewone unieke drop | 1 op 20 tot 1 op 430, per boss hieronder | 1 | ja | ja |
| Zeldzame drop | 1 op 36 tot 1 op 4.300, per boss hieronder | 1 | ja | ja |
| Companion | 1 op 270 tot 1 op 32.000, per boss hieronder | 1 | ja | ja |
| Trophy tickets | altijd | uurloon van 6.6 ÷ kills per uur | nee | nee |
| Coins en grondstof | volgens de droptabel van de boss | uurloon van 6.6 ÷ kills per uur | nee | nee |

| Boss | Kills per uur | Vaste drop-bonus | Gewone unieke | Rolls per kill voor unieke drops | Zeldzame | Companion |
| --- | --- | --- | --- | --- | --- | --- |
| Vexa, the Dune Matriarch | 12,3 | 20% | 1/20–30 | 1 | 1/150–300 | 1/1.100–2.200 |
| The Colossi | 18,9 | 90% | 1/36–72 | 1 | 1/360–720 | 1/2.700–5.400 |
| The Zenith Sentinel | 15,1 | 90% | 1/29–57 | 1 | 1/290–570 | 1/2.200–4.300 |
| The Lunar Wardens | 1,9 | 90% | 1/20 | 3 | 1/36–72 | 1/270–540 |
| The Starborn | 1,9 | 90% | 1/20 | 3 | 1/36–72 | 1/270–540 |
| The Gravewarden | 82,7 | 160% | 1/210–430 | 1 | 1/2.100–4.300 | 1/16.000–32.000 |
| The Obsidian Wyrm | 2,5 | 160% | 1/20 | 2 | 1/64–130 | 1/480–970 |
| Maulgar the Devourer | 2,1 | 250% | 1/20 | 2 | 1/73–150 | 1/550–1.100 |
| The Venomcrest Hydra | 2,8 | 250% | 1/20 | 2 | 1/98–200 | 1/730–1.500 |
| Terrath, the Living Mountain | 2,8 | 250% | 1/20 | 2 | 1/98–200 | 1/730–1.500 |
| The Infernal Regent | 2,3 | 500% | 1/20–28 | 1 | 1/140–280 | 1/1.000–2.100 |
| The First Sovereign | 1,2 | 660% | 1/20 | 2 | 1/90–180 | 1/670–1.300 |

- **Rolls per kill.** Met één roll van 1 op 20 komt een unieke drop niet vaak genoeg:
  - Wardens en Starborn: één per 5,6 uur. Met 3 rolls wordt dat 1,9 uur.
  - Wyrm: één per 3,1 uur. Met 2 rolls wordt dat 1,6 uur.
  - Maulgar: één per 2,7 uur. Met 2 rolls wordt dat 1,4 uur.
  - The First Sovereign: één per 2,2 uur. Met 2 rolls wordt dat 1,1 uur.
  - Hydra en Terrath: één per 2,04 uur. Met 2 rolls wordt dat 1,0 uur.

  Zo zit elke boss binnen het doel van 1–2 uur. TSPS kan al meer rolls per kill: met `rolls` in de droptabel of met `npc-drops:extra-rolls`.
- **Zeldzame drop en companion één keer per kill.** Meer rolls herhalen de hele droptabel, behalve vaste drops, tertiary-drops en `once_per_kill`-drops (`server/plugins/npcs/NpcDrops.plugin.js:1108-1110`, `:1187-1196`). Een boss met meer dan één roll zet zijn zeldzame drop en zijn companion daarom als tertiary of `once_per_kill`. Anders worden die ook twee of drie keer zo vaak, en komt een zeldzame drop bij de Wardens elke 3 tot 7 uur in plaats van elke 10 tot 20.
- **Terrath** is gerekend met zijn tijd inclusief pilaren (rond 21 minuten).
- **The Shardback** heeft volgens het ontwerp een eigen drop rate. Zijn speckaart legt die vast, met dezelfde vloer van 1 op 20.
- **Lunarite** (voorstel, open vraag 11) is geen unieke drop met een kans. Een Lunar Warden of Starborn geeft altijd één stuk per kill. Wie de set draagt, verbruikt twee stukken per uur combat: vijf stukken van elk 2,5 uur. Met één stuk per kill krijgt een speler op V er 1,9 per uur, op VI 4,1 en op VII 7,0. Op V houdt een farmer zijn eigen set dus net niet bij; vanaf VI blijft er over voor de markt. Een vaste drop telt de drop-bonus niet mee (`server/plugins/npcs/NpcDrops.plugin.js:1122-1126`).
- **Kanttekening bij Lunarite.** Een Warden dropt Lunarite in zijn eigen kleur (`docs/ascendia/tasks/R2.md:623`), en een stuk valt in een willekeurig slot. Wie een set van één kleur draagt, heeft dus meer dan twee drops per uur nodig, of ruilt op de markt. De rekening hierboven klopt alleen als elk stuk past. De Lunarite-speckaart (R2-019) legt kleur en slot vast binnen dit kader.

## 8. Sloten

n.v.t. Het balanskader opent niets en vraagt geen sleutel.

## 9. In The Ascent

n.v.t. Het kader heeft geen tegel en geen Trail. Wel rekent het uit wat de stappen van de Climbs kosten; dat moet passen in de tijd van 6.1.

| Stap | Wat het kost voor een speler op niveau |
| --- | --- |
| `asc2.verzamelskill`, `asc2.combat` | een paar minuten (10×), en level 40 haalt hij tijdens Ascension I |
| `asc4.vexa` | 4,9 min (speler op III) |
| `asc6.warden` | 31,8 min (speler op V): buiten de band, open vraag 3 |
| `asc6.trial` | 10.000 Trophy tickets, terug bij een clear |
| `asc6.slayer` | level 110 rond 80% van V, met de voorlopige factor 50× op Field-taken (6.8, open vraag 10) |
| `asc7.gravewarden`, `asc7.wyrm` | 44 s en 24,2 min (speler op VI) |
| `asc8.maulgar`, `asc8.hydra`, `asc8.terrath` | 28,6 + 21,4 + rond 21 min (speler op VII) |
| `asc9.warfields` | Hard 45–60 min (band) |
| `asc10.regent` | 26,1 min (speler op IX) |

## 10. Bonussen, tellers en opslag

- **Bronnen bij de bonusfunctie:** geen eigen bron. Het kader geeft het budget waar alle bronnen samen in moeten passen: damage-bonus in 6.2, drop-bonus in 6.5. Een systeem-speckaart zegt welk deel van dat budget zij neemt.
- **Tellers en events:** geen.
- **Opslag per speler:** geen.

## 11. Bestanden

Deze pull request maakt alleen `specs/ascendia/R0-023-balanskader.md`.

Na de merge zet R0-024 de tabellen in `server/plugins/ascendia/balance/data/curve.json` (valt onder 'Mag wijzigen' van R0-024). Het voorstel voor de opbouw, dat R0-024 in zijn plan mag bijstellen:

- `regels`: trefkans (80%, band 75–85%), aanvalstempo (4 ticks), deel van de tijd dat je aanvalt (80%), grens per treffer (32.767), beste basiskans (1 op 20), verdeling van de uitrusting (45/35/20) en van een set per stuk.
- `ascensions`: per Ascension uit 6.1 tot en met 6.6 de uren, het level, de strength- en attack-bonus, de damage- en drop-bonus, de DPS-band, de verdedigingsworp-band, de schade van bosses op spelers en de inkomsten per valuta.
- `bosses`: per boss de killtijd-band van 6.4, de basiskansen en rolls per kill van hoofdstuk 7, en Lunarite per kill; voor de drie bosses zonder HP het voorstel van deze kaart.
- `gear`: per set de Ascension en de vijf banden van 6.7.
- `xp`: het tempo per modus en per groep skills van 6.8.
- `prijzen`: de regel voor prijzen van 6.6.

De HP van The Shardback, The Zenith Sentinel en Terrath komt niet in `content.json`; dat bestand is van de eigenaar. De speckaart van elke boss legt de HP vast binnen dit kader (A7).

## 12. Testplan

Deze taak levert alleen een speckaart. Per punt van 'Klaar als' van R0-023:

| Punt | Waar het bewijs staat |
| --- | --- |
| 1. Per Ascension DPS, killtijd, inkomsten, drop rates | 6.2 (DPS), 6.4 (killtijden), 6.6 (inkomsten), 6.5 en 7 (drop rates) |
| 2. Verankerd op HP, 1.000% en 7.000 attack | 2 (de bronnen), 5 (de rekenregels), 6.0 en 6.2 (eindwapen 6.900, plafond, HP in 6.4) |
| 3. Bereik voor stats per gear-tier | 6.7 |
| 4. XP-tempo per modus | 6.8 |
| 5. Voorstel voor de drie bosses zonder HP | 6.4 (The Shardback, The Zenith Sentinel, Terrath) |
| 6. Volgt het sjabloon, geen veld leeg | alle vijftien hoofdstukken; n.v.t. met reden bij 4, 8 en 9 |
| 7. Elk cijfer past, of de kaart zegt waarom niet | 6.0 en 6.4 (kolommen 'Opmerking' en 'Past'); de uitzonderingen staan in open vragen 3, 9, 10, 11 en 12 |
| 8. Elke naam in het lexicon | 13: geen nieuwe namen, en een lijst met namen uit het ontwerp die nog niet in `lexicon.json` staan. De namen zijn met de hand nagelopen; `check-lexicon` in `verify.mjs` bewaakt alleen dat er geen verboden naam in staat |
| 9. `verify.mjs` groen | uitvoer in de pull request |
| 10. Bewijs in de pull request | de pull request |
| 11. Niets buiten 'Mag wijzigen' | `check-scope` in `verify.mjs` |

Voor R0-024 volgt hieruit: een test die `curve.json` naast deze tabellen legt, en een test die met de rekenregels van hoofdstuk 5 de killtijden en de grootste treffer van 6.0 en 6.4 terugrekent.

Controle in het spel: geen. Deze taak verandert niets dat een speler ziet.

## 13. Nieuwe namen

Geen. Het kader voegt geen naam toe die een speler ziet.

| Naam | Waarvoor |
| --- | --- |
| – | – |

Wel gebruikt de kaart vier namen uit het ontwerp die nog niet in `lexicon.json` staan. Ze zijn niet nieuw; de eigenaar kan ze in het lexicon zetten. Namen die alleen in letterlijke citaten van hoofdstuk 2 staan (Wishkeeper's chest, Ancient scherf), tellen hier niet mee; de kaart gebruikt ze niet zelf.

| Naam | Waar in het ontwerp |
| --- | --- |
| Field (de eerste Slayer-lijst) | `design.md:219` |
| Greater foe | `design.md:99`, `:246` |
| Echo Lord | `design.md:287` |
| Warlord crests | `design.md:297` |

## 14. Open vragen voor de eigenaar

De tabellen rekenen met de eerste keuze van elke vraag.

**Besluit van de eigenaar (3 december 2026):** keuze a bij alle twaalf vragen. De tabellen blijven zoals ze zijn. Waar een keuze 'voorlopig' heet (vraag 10), meet de taak die het bouwt het na.

1. **Hoe telt een bonus van X%?**
   - a. Bovenop de basis: +1.000% is 11 keer zoveel. TSPS vermenigvuldigt de drop-kans met een factor; met deze keuze is die factor 1 + X ÷ 100. *(gebruikt)*
   - b. Inclusief de basis: 1.000% is 10 keer zoveel. Alles aan de top wordt dan ongeveer 10% trager.
2. **Wat betekent 'een attack-bonus van rond de 7.000'?**
   - a. Alleen de attack-bonus (trefkans). Het eindwapen krijgt strength 5.000, zodat de grootste gewone treffer zichtbaar blijft (29.667). *(gebruikt)*
   - b. Attack én strength rond 7.000. De uitrusting komt dan rond 15.500 strength, en een gewone treffer met het volle plafond wordt 34.000 tot 40.000. De client toont dan 32.767 terwijl er meer schade valt.
3. **De lange gevechten.** De eerste Lunar Warden of Starborn kost een speler op V ongeveer 32 minuten, terwijl de Colossi (ook V) 3 minuten kosten. The Infernal Regent kost een speler op X nog 20,4 minuten, net boven de band. The First Sovereign kost solo ongeveer 51 minuten.
   - a. Zo laten en meten in de balansronde van release 2 (R2-032). De Warden is dan de muur van Ascension VI. *(gebruikt)*
   - b. De HP in het ontwerp verlagen: Wardens en Starborn naar 300.000 (eerste kill ongeveer 16 minuten), The First Sovereign naar 6.000.000 solo (ongeveer 31 minuten). Dat is een wijziging van het ontwerp, door jou.
   - c. De curve rond V steiler maken. Om de eerste Warden op ongeveer 15 minuten te krijgen, moet de schade bij V ongeveer verdubbelen; dan duren de Colossi nog anderhalve minuut en de Zenith Sentinel twee.
4. **Hoe lang duurt de hele Ascent?**
   - a. Midden: ongeveer 225 uur tot Ascended. *(gebruikt)*
   - b. Snel: ongeveer 115 uur (alle tijden van 6.1 de helft).
   - c. Lang: ongeveer 450 uur (alle tijden van 6.1 het dubbele). Bij b en c gaan Slayer- en skilling-XP mee omhoog of omlaag.
5. **Waarmee schaalt The Shardback mee?**
   - a. Met de kracht van elke deelnemer: HP per deelnemer naar zijn Ascension (6.4). Het gevecht duurt dan altijd rond 4 minuten. *(gebruikt)*
   - b. Met het aantal deelnemers: 150.000 HP per deelnemer. Spelers op III doen er dan ongeveer een uur over; spelers op X minder dan een minuut.
6. **Het XP-tempo voor skilling (alle skills behalve schade-skills en Slayer).**
   - a. 10×: level 99 in ongeveer 13 tot 22 uur per skill. *(gebruikt)*
   - b. 5×: het dubbele.
   - c. 25×: level 99 in ongeveer 5 tot 9 uur per skill.
7. **De koers van Sunseals en Trophy seals.** Het ontwerp noemt geen koers.
   - a. 1 Sunseal = 10.000 Sunmarks (10 miljoen coins, ongeveer 35–45 minuten inkomsten op X). 1 Trophy seal = 10.000 Trophy tickets. *(voorstel)*
   - b. 1 Sunseal = 1.000 Sunmarks (1 miljoen coins). 1 Trophy seal = 1.000 Trophy tickets.
   - c. 1 Sunseal = 100.000 Sunmarks (100 miljoen coins). 1 Trophy seal = 100.000 Trophy tickets.
8. **Verschilt het XP-tempo per modus?**
   - a. Nee, alle vier gelijk. *(gebruikt)*
   - b. De drie iron-modi krijgen 0,75× op alle skills: een zwaardere weg, voor wie dat zoekt.
   - c. De drie iron-modi krijgen 1,25× op skilling, omdat ze niets kunnen kopen.
9. **Hoeveel uur kost de Crown of de Ring van 50 miljoen Tithe coins?**
   - a. Ongeveer 150 uur inleveren op X (Tithe coins zoals in 6.6). *(gebruikt)*
   - b. Ongeveer 75 uur: Tithe coins per uur het dubbele.
   - c. Ongeveer 300 uur: Tithe coins per uur de helft.
10. **Hoe haalt een speler Slayer-level 110 in Ascension V?** Field-taken zijn gewone monsters met weinig HP, dus Slayer-XP groeit niet mee met de schade.
    - a. Field-taken geven voorlopig 50× Slayer-XP. De Slayer-taak meet het tempo en zet de factor zo dat 110 rond 80% van V komt. *(gebruikt)*
    - b. Jij verlaagt de eis van Alpha naar Slayer-level 99 (13 miljoen XP). Dan is een factor van ongeveer 17 genoeg. Dat is een wijziging van het ontwerp.
    - c. Een lage factor (rond 10×). Dan kost 110 ongeveer 50 tot 130 uur Slayer, en Ascension V wordt veel langer dan 6.1 zegt.
11. **Hoeveel Lunarite valt er?** Het ontwerp zegt dat de Wardens en de Starborn Lunarite droppen en dat elk stuk na 2,5 uur combat vergaat, maar niet hoeveel er valt.
    - a. Altijd één stuk per kill. Vanaf VI kan een farmer zijn set bijhouden en verkopen wat overblijft, zolang kleur en slot hem niet tegenwerken (zie de kanttekening in hoofdstuk 7). *(gebruikt)*
    - b. Lunarite als zeldzame unieke drop. Dan is de set iets voor korte momenten, en de +250% is geen vast deel van het budget van V tot X.
    - c. Twee stukken per kill. Dan houdt ook een speler op V zijn set bij, maar daalt de prijs op de markt sterk.
12. **Een Private chamber kost 25.000 Trophy tickets voor ongeveer een half uur.** Hij gaat open bij III, maar daar kost hij 2,5–5 uur aan Trophy tickets. Pas vanaf VII past hij in de regel voor toegang (5–30 minuten).
    - a. Zo laten: een eigen kamer is een luxe tot VI en gewoon vanaf VII. *(gebruikt)*
    - b. Trophy tickets per uur op III tot VI drie keer zo hoog, en VII tot X mee omhoog, zodat de inkomsten niet dalen bij VII. Ook dan kost een kamer op III nog 50–100 minuten en op IV 25–50. De Zenith Trial (10.000) wordt op V een kwestie van 5–10 minuten.
    - c. Jij past de prijs in het ontwerp aan, bijvoorbeeld een prijs die meegroeit per Ascension. Dat is een wijziging van het ontwerp.

## 15. Buiten deze kaart

- **De simulatie en `curve.json`**: R0-024.
- **Hoe de bonusfunctie optelt en het plafond toepast in de code**: R0-012.
- **Aanvallen, droptabellen en stats per onderdeel**: de speckaart van dat onderdeel (A8), binnen dit kader.
- **De HP van The Shardback, The Zenith Sentinel en Terrath vastleggen**: de speckaart van die boss (A7); deze kaart doet een voorstel.
- **Levels boven 99 en het XP-plafond van 2 miljard**: R1 'levels' (A4). Let op: met 1× combat-XP op bosses raakt een speler het plafond van TSPS (200 miljoen) rond Ascension VI.
- **Het precieze Slayer-tempo op Field-taken**: de Slayer-taak van release 1 meet het en zet de factor (open vraag 10).
- **Era pact points en de bonussen van een Era**: de balansronde van release 5 (R5-017).
- **Ascendia credits en de store**: release 5.
- **Bijstellen na meten**: de balansrondes R1-037, R2-032, R3-031 en R4-035.
