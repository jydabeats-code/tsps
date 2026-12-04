#!/usr/bin/env node
// check-bonus: elke bonus loopt via de bonusfunctie (roadmap.md › De harde regels, 10).
// De bonusfunctie is server/plugins/ascendia/core/Bonus.Ascendia.js (core/README.md › Bonus): zij telt
// damage en drop rate op, houdt het plafond aan en past de som toe. Deze controle leest alle andere code
// onder server/plugins/ascendia/ (.js, .cjs, .mjs), zonder haar uit te voeren. Drie regels; elke melding
// noemt bestand, regel en wat er moet gebeuren.
//   1. Geen haakpunt voor damage of drop rate buiten de bonusmodule:
//      - damage: een haak van TSPS uit DAMAGE_HAKEN, als naam (api.onCombatHitDamage, { onNpcHitModify })
//        of als tekst (api["onNpcHitModify"]);
//      - damage en drop rate: een event uit DAMAGE_EVENTS of DROP_EVENTS, als tekst, behalve als eerste
//        argument van emitCustomEvent: het event uitsturen en de regels van anderen lezen mag, erop
//        antwoorden niet. Staat de tekst in een constante, dan telt elk gebruik van die constante dat
//        geen uitsturen is;
//      - de bonusmodule zelf laden, buiten core/: andere delen praten met haar via haar events.
//      Gedrag van een boss dat damage of een dropkans verandert maar geen bonus is (een schild dat de
//      helft tegenhoudt), mag met `// ascendia-geen-bonus: <reden>` op de regel zelf of in het commentaar
//      direct erboven. Dat geldt voor de haken en de events, niet voor het laden van de bonusmodule. Bij
//      groen noemt de controle elke vrijgestelde plek met haar reden.
//   2. Geen eigen plafond: code noemt bonusplafond_procent niet, en kapt een bonus uit ascendia:bonus niet
//      af: niet met Math.min of Math.max (de bonus als argument), en niet met het plafond uit het antwoord
//      als uitkomst van een keuze (x > read.cap ? read.cap : x) of een toewijzing aan een losse naam
//      (x = read.cap). Het plafond bewaren in een eigenschap (view.cap = read.cap) en de grootste bron
//      kiezen (Math.max(...read.sources.map((s) => s.percent))) mag.
//   3. Geen eigen optelling: code rekent niet met een bonus uit ascendia:bonus (+, -, *, /, %, **, ++, --,
//      ook +=, ook tussen haakjes, achter ?? 0 of in Number(...) en parseInt(..., 10)), telt de bronnen uit
//      het antwoord niet op met reduce (ook niet na filter, map en dergelijke, of na [...sources]), en
//      vraagt niet zelf alle bronnen op met emitCustomEvent("ascendia:bonus-sources"). Laten zien mag: in
//      een sjabloon (`${read.percent}%`), of in een optelling die al tekst is als de bonus erbij komt:
//      een tekst links ervan ("Sum: " + read.total + "%") of de bonus vooraan met direct een tekst erachter
//      (read.percent + "%"). Vergelijken (<, >) mag ook. JavaScript telt van links naar rechts, dus
//      read.percent + 50 + "%" en label + read.percent + "%" rekenen eerst: zet de bonus in een sjabloon.
// Een 'bonus uit ascendia:bonus' volgt de controle per bestand:
//   - het object dat de code met emitCustomEvent("ascendia:bonus", X) (ook emitCustomEvent?.(...))
//     uitstuurt, de eventnaam letterlijk of via een constante, met zijn velden percent, total, cap en
//     sources;
//   - een naam die daar letterlijk aan gelijk wordt (const v = X.percent, const { percent } = X), de
//     bronnen na filter, map en dergelijke, en een bron uit sources (for (const s of X.sources),
//     X.sources.map((s) => ...)) met haar percent;
//   - een functie die zo'n object of getal teruggeeft (return X; return X.percent; () => X.percent), en
//     elke aanroep ervan.
//   Een naam geldt in het blok waarin hij gedeclareerd is; een parameter van een callback in die aanroep.
// Wat ze niet ziet: hits op spelers (onPlayerHitModify, registerIncomingDamageModifier: de bonus telt alleen
// tegen NPC's), accuracy (combat:accuracy-rolled en de accuracy-modifiers), stats van uitrusting
// (registerBonusProvider), special attacks, een hit in de wachtrij (combat:hit-queued), extra drops
// (npc-drops:extra-rolls, npc-drops:roll, npc-drops:add, npc-drops:roll-table), een eventnaam die uit stukken
// wordt opgebouwd, een bonus die via een parameter of uit een ander bestand binnenkomt, een naam die pas
// later een bonus krijgt (let x = 0; x = read.percent), een plafond met een eigen getal (x > 1000 ? 1000 : x),
// een afkapping in een eigenschap (if (this.total > read.cap) this.total = read.cap), een bonus die in een
// callback binnen Math.min of Math.max wordt afgekapt, en een eigen roller die een kans met een eigen getal vermenigvuldigt zonder de bonusfunctie te vragen. Wat
// een bron binnen haar eigen bijdrage uitrekent (Emblems die de emblems in de satchel samen als één bijdrage
// melden), is haar deel en telt niet.
//   node scripts/ascendia/checks/check-bonus.mjs             controleer de repository
//   node scripts/ascendia/checks/check-bonus.mjs --zelftest  bewijs dat de controle werkt op fixtures/check-bonus
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJson, repoRoot } from "../../../.claude/hooks/policy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot(here);

const PLUGINS = "server/plugins/ascendia";
const BONUSMODULE = `${PLUGINS}/core/Bonus.Ascendia.js`;
/** Code in deze map mag de bonusmodule laden: de kern laadt haar zelf. */
const KERN = `${PLUGINS}/core/`;
const CODE = /\.(js|cjs|mjs)$/i;
const MARKERING = /\/\/\s*ascendia-geen-bonus:\s*(\S.*?)\s*$/;
const LEGE_MARKERING = /\/\/\s*ascendia-geen-bonus\b:?\s*$/;
/**
 * De haken van TSPS (PluginTypes.ts) die de damage van een hit of de max hit kunnen veranderen.
 * onPlayerDealtDamage komt na de rol maar vóór de hit valt (KerisPartisanOfCorruption.SpecialAttack.js);
 * registerCombatEffectiveLevelModifier verhoogt met purpose "damage" de max hit (VoidEquipment.plugin.js).
 */
const DAMAGE_HAKEN = [
    "onCombatHitDamage",
    "onCombatHitRoll",
    "onNpcHitModify",
    "onPlayerDealtDamage",
    "registerCombatEffectiveLevelModifier",
    "registerMeleeHitModifier",
    "registerRangedHitModifier",
    "registerMagicHitModifier",
    "registerMagicDamageBonusModifier",
    "registerMeleeStrengthPercentModifier",
    "registerMeleeStrengthBonusModifier",
    "registerRangedCombatModifier",
    "setCombatDamageProvider",
    "setCombatEngine",
];
/** De events van TSPS waarop een plugin antwoordt om de damage of de max hit te veranderen. */
const DAMAGE_EVENTS = [
    "combat:hit-rolled", // CombatFactory.ts
    "combat:hit-finalize", // PendingHit.ts
    "combat:damage-apply", // Mobile.ts
    "combat:magic-base-max-hit", // DamageFormulas.ts
    "combat:magic-max-hit",
    "combat:magic-hit-bounds",
    "magic:thrall-max-hit", // ArceuusThralls.ts
    "combat:ranged-ice-max-hit", // KingsBarrage.plugin.js
];
/**
 * De events waarop een plugin antwoordt om de kans op een drop of vondst te veranderen: NpcDrops, de andere
 * rollers, de minigames, en drops:boost-profile, dat de League-plugin op alle drie doorgeeft.
 */
const DROP_EVENTS = ["npc-drops:chance", "npc-drops:tertiary-chance", "drops:chance", "minigame:chance", "drops:boost-profile"];
/** Wie alle bronnen opvraagt, telt ze zelf op: dat doet alleen de bonusfunctie. */
const BRONNEN_VRAAG = "ascendia:bonus-sources";
/** Methoden die van de bronnen weer een lijst maken: wat daarna komt, telt nog als de bronnen. */
const LIJST_KETTING = new Set(["filter", "map", "flatMap", "slice", "sort", "toSorted", "toReversed", "concat"]);
/** Functies die een getal alleen omzetten: Number(read.percent) / 100 rekent nog steeds met de bonus. */
const NUMMER_FUNCTIES = new Set(["Number", "parseInt", "parseFloat", "Math.floor", "Math.ceil", "Math.round", "Math.trunc", "Math.abs"]);
const UITSTUREN = /(?<![\w$])emitCustomEvent\s*(?:\?\.\s*)?\(/g;
/** Een tekst die de bonusmodule noemt, zoals in require("./Bonus.Ascendia"). */
const MODULE = /(^|[/\\])Bonus\.Ascendia(\.js)?$/;
const PLAFOND = "bonusplafond_procent";
const BONUS_VRAAG = "ascendia:bonus";
const GETAL_VELDEN = new Set(["percent", "total", "cap"]);
const BRON_VELD = "sources";
const BRON_GETAL = "percent";
/** Methoden op sources waarvan de callback één bron per keer krijgt. */
const LIJST_METHODEN = new Set(["forEach", "map", "filter", "some", "every", "find", "findLast", "flatMap"]);
const GEEN_FUNCTIE = new Set(["if", "for", "while", "switch", "catch", "with", "return", "typeof"]);
const WOORDEN_VOOR_REGEX = new Set("return typeof case do else in of void yield await delete throw new instanceof".split(" "));
const NAAM = "[A-Za-z_$][\\w$]*";
const DECL = "(?:const|let|var)";
const OPERATOR_NA = /^(\*\*=?|\+\+|--|[-+*/%]=?)/;
const OPERATOR_VOOR = /(\*\*=?|\+\+|--|[-+*/%]=?)$/;
const RONDES = 25;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isTeken = (c) => c === '"' || c === "'" || c === "`";
const isLeeg = (c) => c === " " || c === "\t" || c === "\n" || c === "\r";

const DOE_BRON =
    "Geeft je systeem bonus, meld het dan aan als bron met ascendia:bonus-sources, of als tijdelijke bron met " +
    "ascendia:bonus-temporary (core/README.md › Bonus).";
const DOE_HAAK =
    `alleen de bonusfunctie (core/Bonus.Ascendia.js) past damage en drop rate toe. ${DOE_BRON} ` +
    "Wil je alleen zien welke damage viel, luister dan naar combat:damage-applied. " +
    "Is het gedrag van een boss en geen bonus, zet dan `// ascendia-geen-bonus: <reden>` op deze regel of in het commentaar direct erboven.";

// ---------------------------------------------------------------- de code lezen

function* bestanden(basis, p) {
    const abs = path.join(basis, p);
    if (!fs.existsSync(abs)) return;
    if (fs.statSync(abs).isFile()) {
        if (CODE.test(p)) yield p;
        return;
    }
    const lijst = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of lijst) {
        if (e.name === "node_modules") continue;
        const rel = `${p}/${e.name}`;
        if (e.isDirectory()) yield* bestanden(basis, rel);
        else if (CODE.test(e.name)) yield rel;
    }
}

/**
 * De code met commentaar en de inhoud van teksten en regexen vervangen door spaties, even lang en met
 * dezelfde regeleinden; haakjes en aanhalingstekens blijven staan. Daarbij elke vaste tekst: een tekst
 * tussen ' of ", of een sjabloon zonder ${...}, met de plek van zijn aanhalingstekens.
 */
function masker(src) {
    const uit = src.split("");
    const teksten = [];
    const n = src.length;
    const wis = (a, b) => {
        for (let k = a; k < b && k < n; k++) if (uit[k] !== "\n" && uit[k] !== "\r") uit[k] = " ";
    };
    /** Per open `${`: hoeveel { er binnen nog open staan. */
    const sjablonen = [];
    let vorige = "";
    let i = 0;
    /** Leest een stuk sjabloon vanaf j; `open` is de plek van de backtick als het het eerste stuk is. */
    function sjabloon(j, open) {
        const begin = j;
        while (j < n) {
            if (src[j] === "\\") j += 2;
            else if (src[j] === "`") {
                wis(begin, j);
                if (open !== null) teksten.push({ s: open, e: j + 1, waarde: src.slice(begin, j) });
                return j + 1;
            } else if (src[j] === "$" && src[j + 1] === "{") {
                wis(begin, j);
                sjablonen.push(0);
                return j + 2;
            } else j++;
        }
        wis(begin, n);
        return n;
    }
    function isRegex() {
        if (vorige === "" || "(,=:[!&|?{};+-*%<>~^".includes(vorige)) return true;
        const woord = /([A-Za-z_$][\w$]*)\s*$/.exec(src.slice(Math.max(0, i - 12), i));
        return Boolean(woord) && WOORDEN_VOOR_REGEX.has(woord[1]);
    }
    while (i < n) {
        const c = src[i];
        const d = src[i + 1];
        if (c === "/" && d === "/") {
            let j = src.indexOf("\n", i);
            if (j < 0) j = n;
            wis(i, j);
            i = j;
        } else if (c === "/" && d === "*") {
            let j = src.indexOf("*/", i + 2);
            j = j < 0 ? n : j + 2;
            wis(i, j);
            i = j;
        } else if (c === '"' || c === "'") {
            let j = i + 1;
            while (j < n && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
            teksten.push({ s: i, e: j + 1, waarde: src.slice(i + 1, j) });
            wis(i + 1, j);
            i = j + 1;
            vorige = c;
        } else if (c === "`") {
            i = sjabloon(i + 1, i);
            vorige = c;
        } else if (c === "}" && sjablonen.length && sjablonen[sjablonen.length - 1] === 0) {
            sjablonen.pop();
            i = sjabloon(i + 1, null);
            vorige = "`";
        } else if (c === "/" && isRegex()) {
            let j = i + 1;
            let klasse = false;
            while (j < n && src[j] !== "\n" && (klasse || src[j] !== "/")) {
                if (src[j] === "\\") j++;
                else if (src[j] === "[") klasse = true;
                else if (src[j] === "]") klasse = false;
                j++;
            }
            if (j < n && src[j] === "/") {
                wis(i + 1, j);
                i = j + 1;
                vorige = "a";
            } else {
                vorige = c;
                i++;
            }
        } else {
            if (sjablonen.length && c === "{") sjablonen[sjablonen.length - 1]++;
            if (sjablonen.length && c === "}") sjablonen[sjablonen.length - 1]--;
            if (!/\s/.test(c)) vorige = c;
            i++;
        }
    }
    return { m: uit.join(""), teksten };
}

function lees(basis, rel) {
    const src = fs.readFileSync(path.join(basis, rel), "utf8");
    const { m, teksten } = masker(src);
    const begin = [0];
    for (let i = 0; i < src.length; i++) if (src[i] === "\n") begin.push(i + 1);
    const lijn = (idx) => {
        let lo = 0;
        let hi = begin.length - 1;
        while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            if (begin[mid] <= idx) lo = mid;
            else hi = mid - 1;
        }
        return lo + 1;
    };
    // Per open haakje waar het sluit; per plek het binnenste open haakje eromheen (op een sluitend haakje:
    // het haakje dat het sluit).
    const sluit = new Int32Array(m.length + 1).fill(m.length);
    const open = new Int32Array(m.length + 1).fill(-1);
    const stapel = [];
    for (let i = 0; i < m.length; i++) {
        const c = m[i];
        open[i] = stapel.length ? stapel[stapel.length - 1] : -1;
        if (c === "(" || c === "[" || c === "{") stapel.push(i);
        else if (c === ")" || c === "]" || c === "}") {
            const o = stapel.pop();
            if (o !== undefined) sluit[o] = i;
        }
    }
    return {
        rel, src, m, teksten, lijn, sluit, open,
        tekstOp: new Map(teksten.map((t) => [t.s, t])),
        regels: src.split(/\r?\n/),
    };
}

/** De eerste plek vanaf i die geen witruimte is. */
function na(m, i) {
    while (i < m.length && isLeeg(m[i])) i++;
    return i;
}

/** De laatste plek vóór i die geen witruimte is, of -1. */
function voor(m, i) {
    i--;
    while (i >= 0 && isLeeg(m[i])) i--;
    return i;
}

/** Elke plek in [a, b) waar `re` (met vlag g) begint, met zijn match. */
function* zoek(m, re, a = 0, b = m.length) {
    re.lastIndex = a;
    let r;
    while ((r = re.exec(m)) && r.index < b) {
        yield r;
        if (r[0].length === 0) re.lastIndex++;
    }
}

/** Het binnenste blok { } om plek i, als [open, sluit]; zonder blok het hele bestand. */
function blok(f, i) {
    let j = f.open[i];
    while (j >= 0 && f.m[j] !== "{") j = f.open[j];
    return j < 0 ? [0, f.m.length] : [j, f.sluit[j]];
}

/** De stukken tussen de komma's in [a, b), op het buitenste niveau, als [begin, eind] zonder witruimte. */
function delen(f, a, b) {
    const uit = [];
    let s = a;
    for (let i = a; i <= b; i++) {
        if (i < b && "([{".includes(f.m[i])) i = f.sluit[i];
        else if (i === b || f.m[i] === ",") {
            const x = na(f.m, s);
            const y = voor(f.m, i) + 1;
            if (x < y) uit.push([x, y]);
            s = i + 1;
        }
    }
    return uit;
}

/** Of de { op b het lichaam van een functie is (na `=>`, of na de parameters van een functie of methode). */
function isFunctieLichaam(f, b) {
    const p = voor(f.m, b);
    if (p < 0) return false;
    if (f.m[p] === ">" && f.m[p - 1] === "=") return true;
    if (f.m[p] !== ")") return false;
    const o = f.open[p];
    if (o < 0) return false;
    const w = new RegExp(`(${NAAM})\\s*$`).exec(f.m.slice(Math.max(0, o - 60), o));
    return Boolean(w) && !GEEN_FUNCTIE.has(w[1]);
}

/** Het lichaam van de binnenste functie om plek i, of -1. */
function functieOm(f, i) {
    let j = f.open[i];
    while (j >= 0) {
        if (f.m[j] === "{" && isFunctieLichaam(f, j)) return j;
        j = f.open[j];
    }
    return -1;
}

/** De naam die vóór `begin` aan een functie gegeven wordt: `const F = [async]` of `F: [async]`. */
function naamVoor(f, begin) {
    const tekst = f.m.slice(Math.max(0, begin - 80), begin);
    const w = new RegExp(`(?:${DECL}\\s+(${NAAM})\\s*=|(${NAAM})\\s*:)\\s*(?:async\\s*)?$`).exec(tekst);
    return w ? (w[1] ?? w[2]) : null;
}

/** Waar de parameters van een pijlfunctie beginnen, als `=>` op pijl staat. */
function pijlBegin(f, pijl) {
    const q = voor(f.m, pijl);
    if (f.m[q] === ")") return f.open[q];
    const w = new RegExp(`${NAAM}$`).exec(f.m.slice(Math.max(0, q - 60), q + 1));
    return w ? q + 1 - w[0].length : q;
}

/** De naam van de functie waarvan b het lichaam is, of null als ze naamloos is. */
function functieNaam(f, b) {
    const m = f.m;
    const p = voor(m, b);
    if (m[p] === ">" && m[p - 1] === "=") return naamVoor(f, pijlBegin(f, p - 1));
    const o = f.open[p];
    const tekst = m.slice(Math.max(0, o - 80), o);
    const genoemd = new RegExp(`function\\s*\\*?\\s*(${NAAM})\\s*$`).exec(tekst);
    if (genoemd) return genoemd[1];
    const naamloos = /function\s*\*?\s*$/.exec(tekst);
    if (naamloos) return naamVoor(f, o - tekst.length + naamloos.index);
    const methode = new RegExp(`(${NAAM})\\s*$`).exec(tekst);
    return methode ? methode[1] : null;
}

/** Waar een uitdrukking die op e eindigt, ophoudt: na een terugvaller als `?? 0` of `|| 0`. -1 als er meer volgt. */
function eindeNa(f, e) {
    const m = f.m;
    let j = na(m, e);
    if ((m[j] === "?" && m[j + 1] === "?") || (m[j] === "|" && m[j + 1] === "|")) {
        const k = na(m, j + 2);
        const w = new RegExp(`^(?:-?\\d[\\d_.]*|${NAAM}|"[^"\\n]*"|'[^'\\n]*')`).exec(m.slice(k, k + 80));
        if (!w) return -1;
        e = k + w[0].length;
        j = na(m, e);
    }
    if (j >= m.length || ";,)}]".includes(m[j]) || /\n/.test(m.slice(e, j))) return e;
    return -1;
}

/** Een begin van een naam terug over `a.b.` heen, zodat this.ask(...) als geheel telt. */
function kettingBegin(m, s) {
    let p = voor(m, s);
    while (p >= 0 && m[p] === "." && m[p - 1] !== ".") {
        const w = new RegExp(`${NAAM}$`).exec(m.slice(Math.max(0, p - 60), voor(m, p) + 1));
        if (!w) break;
        s = voor(m, p) + 1 - w[0].length;
        p = voor(m, s);
    }
    return s;
}

/** De markering op of direct boven regel `lijn`: { reden } of { leeg: true } of null. */
function markering(f, lijn) {
    const regels = [f.regels[lijn - 1] ?? ""];
    for (let j = lijn - 2; j >= 0 && f.regels[j].trim().startsWith("//"); j--) regels.push(f.regels[j]);
    for (const r of regels) {
        const w = MARKERING.exec(r);
        if (w) return { reden: w[1] };
    }
    return regels.some((r) => LEGE_MARKERING.test(r)) ? { leeg: true } : null;
}

// ---------------------------------------------------------------- de bonus volgen

/** Elke vaste tekst die een constante krijgt: `const NAAM = "..."`. */
function constanten(f) {
    const uit = new Map();
    for (const w of zoek(f.m, new RegExp(`\\b${DECL}\\s+(${NAAM})\\s*=\\s*`, "g"))) {
        const t = f.tekstOp.get(w.index + w[0].length);
        if (t && eindeNa(f, t.e) >= 0) uit.set(w[1], t.waarde);
    }
    return uit;
}

/** De waarde van een vaste tekst op [a, b), letterlijk of via een constante; anders null. */
function tekstWaarde(f, [a, b], consts) {
    const t = f.tekstOp.get(a);
    if (t && t.e === b) return t.waarde;
    const naam = f.m.slice(a, b);
    return new RegExp(`^${NAAM}$`).test(naam) ? (consts.get(naam) ?? null) : null;
}

/** Het bereik waarin de naam die op plek i gebruikt wordt, gedeclareerd is: { a, b, decl }. */
function bereikVanNaam(f, naam, i) {
    let beste = null;
    for (const w of zoek(f.m, new RegExp(`\\b${DECL}\\s+(${esc(naam)})(?![\\w$])`, "g"), 0, i)) {
        const [a, b] = blok(f, w.index);
        if (a <= i && i <= b) beste = { a, b, decl: w.index + w[0].length - naam.length };
    }
    if (beste) return beste;
    const lichaam = functieOm(f, i);
    return lichaam < 0 ? { a: 0, b: f.m.length, decl: -1 } : { a: lichaam, b: f.sluit[lichaam], decl: -1 };
}

/** Elke aanroep van emitCustomEvent, als { o, c, args, event }: de haakjes, de argumenten en de eventnaam. */
function uitzendingen(f, consts) {
    return [...zoek(f.m, UITSTUREN)].map((w) => {
        const o = w.index + w[0].length - 1;
        const args = delen(f, o + 1, f.sluit[o]);
        return { o, c: f.sluit[o], args, event: args.length ? tekstWaarde(f, args[0], consts) : null };
    });
}

/** Of plek s het eerste argument van emitCustomEvent is: het event uitsturen. */
function isUitgestuurd(f, s) {
    const p = voor(f.m, s);
    return f.m[p] === "(" && /(?<![\w$])emitCustomEvent\s*(?:\?\.\s*)?$/.test(f.m.slice(Math.max(0, p - 40), p));
}

/** Elke plek waar een naam als waarde gebruikt wordt in [a, b): niet als eigenschap, sleutel of declaratie. */
function* gebruikVan(f, naam, a, b, decl) {
    const m = f.m;
    for (const w of zoek(m, new RegExp(`(?<![\\w$])${esc(naam)}(?![\\w$])`, "g"), a, b)) {
        const i = w.index;
        if (i === decl) continue;
        const p = voor(m, i);
        // a.naam en a?.naam zijn een eigenschap; ...naam (spread) is een gebruik.
        if (m[p] === "." && m[p - 1] !== ".") continue;
        if (m[na(m, i + naam.length)] === ":" && "{,".includes(m[p])) continue;
        yield i;
    }
}

/** De constante waarvan tekst t de waarde is (`const NAAM = "..."`): { naam, decl }, of null. */
function constanteVan(f, t) {
    const ervoor = f.m.slice(Math.max(0, t.s - 80), t.s);
    const w = new RegExp(`\\b${DECL}\\s+(${NAAM})\\s*=\\s*$`).exec(ervoor);
    if (!w || eindeNa(f, t.e) < 0) return null;
    return { naam: w[1], decl: t.s - ervoor.length + w.index + w[0].indexOf(w[1], 3) };
}

/**
 * Alles wat in dit bestand een bonus uit ascendia:bonus is: per soort ('antwoord' het object, 'getal' een
 * bonus in procent, 'lijst' de bronnen, 'bron' één bron) elke plek waar het staat, als { soort, s, e, veld }.
 * Bij een getal zegt `veld` welk veld van het antwoord het is: percent, total of cap.
 */
function volg(f, consts) {
    const m = f.m;
    /** Namen met hun soort en bereik: { soort, naam, a, b, decl, veld }. */
    const namen = new Map();
    /** Functies die een antwoord of een getal teruggeven: { soort, naam, veld }. */
    const functies = new Map();
    const voegNaam = (soort, naam, a, b, decl, veld = null) => {
        const k = `${soort} ${naam} ${a} ${b}`;
        if (!namen.has(k)) namen.set(k, { soort, naam, a, b, decl, veld });
    };
    const voegFunctie = (soort, naam, veld = null) => {
        if (naam && !functies.has(`${soort} ${naam}`)) functies.set(`${soort} ${naam}`, { soort, naam, veld });
    };

    // Het begin: elk object dat met emitCustomEvent("ascendia:bonus", X) uitgaat.
    for (const u of uitzendingen(f, consts)) {
        if (u.args.length < 2 || u.event !== BONUS_VRAAG) continue;
        const naam = m.slice(u.args[1][0], u.args[1][1]);
        if (!new RegExp(`^${NAAM}$`).test(naam)) continue;
        const { a, b, decl } = bereikVanNaam(f, naam, u.o);
        voegNaam("antwoord", naam, a, b, decl);
    }

    let plekken = [];
    for (let ronde = 0; ronde < RONDES; ronde++) {
        const voor1 = namen.size + functies.size;
        plekken = plekkenVan(f, namen, functies);
        for (const p of plekken) bindingen(f, p, voegNaam, voegFunctie);
        if (namen.size + functies.size === voor1) break;
    }
    return plekken;
}

/** Elke plek van de bekende namen en functies, en wat erop volgt: velden, en de bronnen na filter of map. */
function plekkenVan(f, namen, functies) {
    const m = f.m;
    const uit = new Map();
    const rij = [];
    const voeg = (soort, s, e, veld = null) => {
        const k = `${soort} ${s} ${e}`;
        if (uit.has(k)) return;
        const p = { soort, s, e, veld };
        uit.set(k, p);
        rij.push(p);
    };
    for (const n of namen.values()) {
        for (const i of gebruikVan(f, n.naam, n.a, n.b, n.decl)) voeg(n.soort, i, i + n.naam.length, n.veld);
    }
    for (const fn of functies.values()) {
        for (const w of zoek(m, new RegExp(`(?<![\\w$])${esc(fn.naam)}\\s*(?:\\?\\.\\s*)?\\(`, "g"))) {
            const o = w.index + w[0].length - 1;
            const c = f.sluit[o];
            if (/function\s*\*?\s*$/.test(m.slice(Math.max(0, w.index - 20), w.index))) continue;
            if (m[na(m, c + 1)] === "{") continue;
            voeg(fn.soort, kettingBegin(m, w.index), c + 1, fn.veld);
        }
    }
    while (rij.length) {
        const p = rij.shift();
        const na1 = m.slice(p.e, p.e + 80);
        // De velden: antwoord.percent, antwoord.sources, bron.percent.
        const veld = new RegExp(`^\\s*\\??\\.\\s*(${NAAM})(?![\\w$])(?!\\s*(?:\\?\\.\\s*)?\\()`).exec(na1);
        if (veld) {
            const e = p.e + veld[0].length;
            if (p.soort === "antwoord" && GETAL_VELDEN.has(veld[1])) voeg("getal", p.s, e, veld[1]);
            else if (p.soort === "antwoord" && veld[1] === BRON_VELD) voeg("lijst", p.s, e);
            else if (p.soort === "bron" && veld[1] === BRON_GETAL) voeg("getal", p.s, e, BRON_GETAL);
        }
        if (p.soort !== "lijst") continue;
        // <lijst>.filter(...), .map(...) en dergelijke: nog steeds de bronnen.
        const methode = new RegExp(`^\\s*\\??\\.\\s*(${NAAM})\\s*(?:\\?\\.\\s*)?\\(`).exec(na1);
        if (methode && LIJST_KETTING.has(methode[1])) voeg("lijst", p.s, f.sluit[p.e + methode[0].length - 1] + 1);
        // [...<lijst>] en Array.from(<lijst>): ook.
        const s0 = voor(m, p.s);
        const e0 = na(m, p.e);
        if (m.slice(s0 - 2, s0 + 1) === "...") {
            const o = voor(m, s0 - 2);
            if (m[o] === "[" && f.sluit[o] === e0) voeg("lijst", o, e0 + 1);
        } else if (m[s0] === "(" && f.sluit[s0] === e0 && /(?<![\w$.])Array\s*\.\s*from\s*$/.test(m.slice(Math.max(0, s0 - 20), s0))) {
            voeg("lijst", kettingBegin(m, voor(m, s0) - 3), e0 + 1);
        }
    }
    return [...uit.values()];
}

/** De namen in een patroon als `{ percent, total: t, sources = [] }`, met hun veld en plek. */
function patroon(f, o) {
    const uit = [];
    for (const [a, b] of delen(f, o + 1, f.sluit[o])) {
        const w = new RegExp(`^(${NAAM})\\s*(?::\\s*(${NAAM}))?`).exec(f.m.slice(a, b));
        if (!w) continue;
        const naam = w[2] ?? w[1];
        uit.push({ veld: w[1], naam, decl: a + w[0].length - naam.length });
    }
    return uit;
}

/** Nieuwe namen en functies die uit plek p volgen. */
function bindingen(f, p, voegNaam, voegFunctie) {
    const m = f.m;
    const ervoor = m.slice(Math.max(0, p.s - 160), p.s);
    const vanaf = p.s - ervoor.length;
    const einde = eindeNa(f, p.e);

    // const v = <plek>
    const decl = new RegExp(`\\b${DECL}\\s+(${NAAM})\\s*=\\s*$`).exec(ervoor);
    if (decl && einde >= 0 && p.soort !== "bron") {
        const [a, b] = blok(f, vanaf + decl.index);
        voegNaam(p.soort, decl[1], a, b, vanaf + decl.index + decl[0].indexOf(decl[1], 3), p.veld);
    }

    // const { percent, sources } = <antwoord>
    const is = voor(m, p.s);
    if (p.soort === "antwoord" && m[is] === "=" && !"=!<>".includes(m[is - 1]) && einde >= 0) {
        const q = voor(m, is);
        const o = m[q] === "}" ? f.open[q] : -1;
        if (o >= 0 && new RegExp(`\\b${DECL}\\s*$`).test(m.slice(Math.max(0, o - 12), o))) {
            const [a, b] = blok(f, o);
            for (const n of patroon(f, o)) {
                if (GETAL_VELDEN.has(n.veld)) voegNaam("getal", n.naam, a, b, n.decl, n.veld);
                else if (n.veld === BRON_VELD) voegNaam("lijst", n.naam, a, b, n.decl);
            }
        }
    }

    // for (const s of <lijst>)
    const lus = new RegExp(`\\bfor\\s*\\(\\s*${DECL}\\s+(${NAAM}|\\{[^{}]*\\})\\s+of\\s+$`).exec(ervoor);
    if (p.soort === "lijst" && lus) {
        const begin = vanaf + lus.index;
        const haak = m.indexOf("(", begin);
        const lichaam = na(m, f.sluit[haak] + 1);
        const b = m[lichaam] === "{" ? f.sluit[lichaam] : blok(f, begin)[1];
        const doel = vanaf + lus.index + lus[0].indexOf(lus[1], 3);
        if (lus[1].startsWith("{")) {
            for (const n of patroon(f, doel)) if (n.veld === BRON_GETAL) voegNaam("getal", n.naam, begin, b, n.decl, BRON_GETAL);
        } else voegNaam("bron", lus[1], begin, b, doel);
    }

    // <lijst>.map((s) => ...), <lijst>.forEach(function (s) { ... })
    const methode = new RegExp(`^\\s*\\??\\.\\s*(${NAAM})\\s*\\(`).exec(m.slice(p.e, p.e + 80));
    if (p.soort === "lijst" && methode && LIJST_METHODEN.has(methode[1])) {
        const o = p.e + methode[0].length - 1;
        const c = f.sluit[o];
        let x = na(m, o + 1);
        const fn = /^function\s*\*?\s*(?:[A-Za-z_$][\w$]*)?\s*\(/.exec(m.slice(x, x + 60));
        if (fn) x = x + fn[0].length - 1;
        if (m[x] === "(") x = na(m, x + 1);
        if (m[x] === "{") {
            for (const n of patroon(f, x)) if (n.veld === BRON_GETAL) voegNaam("getal", n.naam, o, c, n.decl, BRON_GETAL);
        } else {
            const w = new RegExp(`^${NAAM}`).exec(m.slice(x, x + 60));
            if (w) voegNaam("bron", w[0], o, c, x);
        }
    }

    // return <antwoord of getal>;  en  const F = (...) => <antwoord of getal>
    if ((p.soort === "antwoord" || p.soort === "getal") && einde >= 0) {
        if (/\breturn\s*$/.test(ervoor)) {
            const lichaam = functieOm(f, p.s);
            if (lichaam >= 0) voegFunctie(p.soort, functieNaam(f, lichaam), p.veld);
        } else if (m[is] === ">" && m[is - 1] === "=") {
            voegFunctie(p.soort, naamVoor(f, pijlBegin(f, is - 1)), p.veld);
        }
    }
}

// ---------------------------------------------------------------- de controle

/**
 * Plek [s, e) met wat haar alleen omhult: een terugvaller (?? 0, || 0) binnen haakjes, haakjes, of een
 * functie die het getal alleen omzet (Number, Math.floor, parseInt met of zonder radix). Zo telt
 * (read.percent ?? 0) / 100 als rekenen, en parseInt(read.percent, 10) / 100 ook.
 */
function omhul(f, s, e) {
    const m = f.m;
    for (let ronde = 0; ronde < 10; ronde++) {
        let e2 = e;
        const j = na(m, e);
        if ((m[j] === "?" && m[j + 1] === "?") || (m[j] === "|" && m[j + 1] === "|")) {
            const k = na(m, j + 2);
            const w = new RegExp(`^(?:-?\\d[\\d_.]*|${NAAM}|"[^"\\n]*"|'[^'\\n]*')`).exec(m.slice(k, k + 80));
            if (w) e2 = k + w[0].length;
        }
        const s0 = voor(m, s);
        let e0 = na(m, e2);
        if (s0 < 0 || m[s0] !== "(") break;
        const ervoor = m.slice(Math.max(0, s0 - 40), s0);
        const naam = new RegExp(`(${NAAM}(?:\\s*\\.\\s*${NAAM})*)\\s*$`).exec(ervoor);
        const woord = naam?.[1].replace(/\s+/g, "");
        const omzetter = Boolean(naam) && NUMMER_FUNCTIES.has(woord);
        if (f.sluit[s0] !== e0) {
            // Het getal als eerste argument van een omzetter, met meer erachter: parseInt(read.percent, 10).
            if (!omzetter || m[e0] !== ",") break;
            e0 = f.sluit[s0];
        }
        if (omzetter) s = s0 - ervoor.length + naam.index;
        else if (!naam || WOORDEN_VOOR_REGEX.has(woord)) {
            // Haakjes om een uitdrukking, geen aanroep: (read.percent), return (x ?? 0).
            if (")]".includes(m[voor(m, s0)])) break;
            s = s0;
        } else break;
        e = e0 + 1;
    }
    return [s, e];
}

/**
 * Of de + bij plek [s, e) tonen is, geen rekenen. JavaScript telt van links naar rechts, dus de optelling is
 * al tekst als de bonus erbij komt wanneer er links ervan een tekst staat ("Sum: " + read.total + "%"), of
 * wanneer de bonus vooraan staat en er direct een tekst achter komt (read.percent + "%"). In
 * read.percent + 50 + "%" en label + read.percent + "%" wordt eerst gerekend. Telt alleen als er verder
 * geen -, *, / of % in die optelling staat.
 */
function isTekstKetting(f, s, e) {
    const m = f.m;
    const grens = (c) => ",;?:=<>!&|".includes(c);
    let links = 0;
    for (let i = s - 1; i >= 0; i--) {
        const c = m[i];
        if (")]}".includes(c)) {
            if (f.open[i] < 0) break;
            i = f.open[i];
        } else if ("([{".includes(c) || grens(c)) {
            links = i + 1;
            break;
        }
    }
    let rechts = m.length;
    for (let j = e; j < m.length; j++) {
        const c = m[j];
        if ("([{".includes(c)) j = f.sluit[j];
        else if (")]}".includes(c) || grens(c)) {
            rechts = j;
            break;
        }
    }
    let tekstLinks = false;
    let plusLinks = false;
    for (let k = links; k < rechts; k++) {
        const c = m[k];
        if ("([{".includes(c)) k = f.sluit[k];
        else if ("-*/%".includes(c)) return false;
        else if (k < s && isTeken(c)) tekstLinks = true;
        else if (k < s && c === "+") plusLinks = true;
    }
    if (tekstLinks) return true;
    if (plusLinks) return false;
    const j = na(m, e);
    if (m[j] !== "+" || m[j + 1] === "+" || m[j + 1] === "=") return false;
    return isTeken(m[na(m, j + 1)]);
}

/**
 * De berekening waaraan plek [s, e) meedoet, als tekst voor de melding (`read.percent *`, `+= each.percent`),
 * of null. Een + in een optelling met een tekst is tonen, geen berekening.
 */
function rekent(f, s0, e0) {
    const m = f.m;
    const wat = m.slice(s0, e0).replace(/\s+/g, "");
    const [s, e] = omhul(f, s0, e0);
    const j = na(m, e);
    const opNa = OPERATOR_NA.exec(m.slice(j, j + 3));
    if (opNa && !(opNa[1] === "+" && isTekstKetting(f, s, e))) return `${wat} ${opNa[1]}`;
    const i = voor(m, s);
    if (i < 0) return null;
    const opVoor = OPERATOR_VOOR.exec(m.slice(Math.max(0, i - 2), i + 1));
    if (opVoor && !(opVoor[1] === "+" && isTekstKetting(f, s, e))) return `${opVoor[1]} ${wat}`;
    return null;
}

/**
 * Of het plafond op [s, e) de uitkomst van een eigen afkapping is: een tak van een keuze (x > cap ? cap : x)
 * of een toewijzing aan een bestaande losse naam (x = cap). Het plafond bewaren in een eigenschap
 * (view.cap = read.cap, om het later te tonen) telt niet.
 */
function kaptAf(f, s0, e0) {
    const m = f.m;
    const [s] = omhul(f, s0, e0);
    const p = voor(m, s);
    if (p < 0) return false;
    if (m[p] === "?") return m[p - 1] !== "?";
    if (m[p] === ":") {
        for (let i = p - 1; i >= 0; i--) {
            const c = m[i];
            if (")]}".includes(c)) {
                if (f.open[i] < 0) return false;
                i = f.open[i];
            } else if ("([{,;".includes(c)) return false;
            else if (c === "?" && m[i - 1] !== "?" && m[i + 1] !== "?" && m[i + 1] !== ".") return true;
        }
        return false;
    }
    if (m[p] === "=" && !"=!<>+-*/%&|^?".includes(m[p - 1])) {
        const doel = m.slice(Math.max(0, p - 120), p);
        if (new RegExp(`(?:\\.\\s*${NAAM}|\\])\\s*$`).test(doel)) return false;
        return !new RegExp(`\\b${DECL}\\s+(?:${NAAM}|\\{[^{}]*\\}|\\[[^\\[\\]]*\\])\\s*$`).test(doel);
    }
    return false;
}

function controleer(f, fouten, vrijgesteld) {
    const meld = (regel, idx, wat, doe) => fouten.push({ regel, plek: `${f.rel}:${f.lijn(idx)}`, wat, doe });
    const haakpunt = (idx, wat) => {
        const lijn = f.lijn(idx);
        const merk = markering(f, lijn);
        if (merk?.reden) vrijgesteld.push({ plek: `${f.rel}:${lijn}`, reden: merk.reden });
        else meld(1, idx, merk?.leeg ? `${wat}; de markering ascendia-geen-bonus heeft geen reden` : wat, DOE_HAAK);
    };

    // Regel 1 en 2: haken en het plafondveld als naam.
    const namen = new RegExp(`(?<![\\w$])(${[...DAMAGE_HAKEN, PLAFOND].join("|")})(?![\\w$])`, "g");
    for (const w of zoek(f.m, namen)) {
        if (w[1] === PLAFOND) meldPlafond(meld, w.index);
        else haakpunt(w.index, `sluit aan op ${w[1]}, een haakpunt van TSPS dat damage verandert`);
    }
    // Regel 1 en 2: dezelfde als tekst, de events, en de bonusmodule laden.
    const eventWat = (event, via) => {
        const wat = DROP_EVENTS.includes(event) ? "de kans op drops" : "de damage van een hit";
        return `noemt het event "${event}"${via ? ` (via ${via})` : ""}, waarmee een plugin ${wat} verandert (het event uitsturen met emitCustomEvent mag wel)`;
    };
    for (const t of f.teksten) {
        if (DAMAGE_HAKEN.includes(t.waarde)) haakpunt(t.s, `sluit aan op ${t.waarde}, een haakpunt van TSPS dat damage verandert`);
        else if (DROP_EVENTS.includes(t.waarde) || DAMAGE_EVENTS.includes(t.waarde)) {
            const constante = constanteVan(f, t);
            if (!constante) {
                if (!isUitgestuurd(f, t.s)) haakpunt(t.s, eventWat(t.waarde));
                continue;
            }
            // In een constante: elk gebruik dat geen uitsturen is.
            for (const i of gebruikVan(f, constante.naam, 0, f.m.length, constante.decl)) {
                if (!isUitgestuurd(f, i)) haakpunt(i, eventWat(t.waarde, constante.naam));
            }
        } else if (t.waarde === PLAFOND) meldPlafond(meld, t.s);
        else if (MODULE.test(t.waarde) && !f.rel.startsWith(KERN)) {
            meld(
                1,
                t.s,
                `laadt de bonusmodule (${t.waarde}) rechtstreeks`,
                "praat met de bonusfunctie via haar events: ascendia:bonus om een bonus te lezen, ascendia:bonus-sources om een bron aan te " +
                    "melden, ascendia:bonus-temporary voor een tijdelijke bron (core/README.md › Bonus).",
            );
        }
    }

    // Regel 3: zelf alle bronnen opvragen.
    const consts = constanten(f);
    for (const u of uitzendingen(f, consts)) {
        if (u.event !== BRONNEN_VRAAG) continue;
        meld(
            3,
            u.o,
            `vraagt zelf alle bronnen op met emitCustomEvent("${BRONNEN_VRAAG}")`,
            "alleen de bonusfunctie vraagt de bronnen op en telt ze op; lees de som met ascendia:bonus. Je eigen bron meld je aan door " +
                `naar ${BRONNEN_VRAAG} te luisteren en { id, name, amount } toe te voegen.`,
        );
    }

    // Regel 2 en 3: wat de code met een bonus uit ascendia:bonus doet.
    const plekken = volg(f, consts);
    const kappers = [...zoek(f.m, /(?<![\w$])Math\s*\.\s*(min|max)\s*\(/g)].map((w) => {
        const o = w.index + w[0].length - 1;
        return { idx: w.index, wie: w[1], o, c: f.sluit[o] };
    });
    const DOE_PLAFOND =
        "alleen de bonusfunctie houdt het plafond aan: percent in het antwoord van ascendia:bonus is al afgekapt op het plafond " +
        "en nooit onder 0%. Gebruik dat getal zoals het is.";
    for (const p of plekken) {
        if (p.soort === "getal") {
            const som = rekent(f, p.s, p.e);
            if (som) {
                meld(
                    3,
                    p.s,
                    `rekent met een bonus uit ascendia:bonus (${som})`,
                    `de bonusfunctie telt op en past toe. ${DOE_BRON} Laat het getal alleen zien, bijvoorbeeld in een sjabloon: \`\${read.percent}%\`.`,
                );
            }
            // Alleen als argument van Math.min of Math.max zelf: in een callback binnen de aanroep
            // (Math.max(...read.sources.map((s) => s.percent))) kiest de code een bron, ze kapt niet af.
            const [s] = omhul(f, p.s, p.e);
            for (const k of kappers) {
                if (f.open[s] === k.o) meld(2, k.idx, `kapt een bonus uit ascendia:bonus zelf af met Math.${k.wie}`, DOE_PLAFOND);
            }
            if (p.veld === "cap" && kaptAf(f, p.s, p.e)) {
                meld(2, p.s, `kapt een bonus zelf af met het plafond uit ascendia:bonus (${f.m.slice(p.s, p.e).replace(/\s+/g, "")})`, DOE_PLAFOND);
            }
        } else if (p.soort === "lijst" && /^\s*\??\.\s*reduce(?:Right)?\s*(?:\?\.\s*)?\(/.test(f.m.slice(p.e, p.e + 40))) {
            meld(
                3,
                p.s,
                "telt de bronnen uit ascendia:bonus zelf op (reduce)",
                "total in het antwoord van ascendia:bonus is de som van alle bronnen, percent de som na het plafond. Gebruik die.",
            );
        }
    }
}

function meldPlafond(meld, idx) {
    meld(
        2,
        idx,
        `leest het bonusplafond (${PLAFOND}) zelf`,
        "alleen de bonusfunctie houdt het plafond aan. Vraag ascendia:bonus: percent is de som na het plafond en nooit onder 0%.",
    );
}

function scan(basis) {
    const fouten = [];
    const vrijgesteld = [];
    let aantal = 0;
    for (const rel of bestanden(basis, PLUGINS)) {
        if (rel === BONUSMODULE) continue;
        aantal++;
        controleer(lees(basis, rel), fouten, vrijgesteld);
    }
    // Eén melding per regel van de controle en per regel code; de eerste telt.
    const uniek = (lijst, sleutel) => [...new Map(lijst.map((x) => [sleutel(x), x]).reverse()).values()].reverse();
    const volgorde = (p) => p.replace(/:(\d+)$/, (_, n) => `:${n.padStart(6, "0")}`);
    const enkel = uniek(fouten, (x) => `${x.regel} ${x.plek}`).sort(
        (a, b) => volgorde(a.plek).localeCompare(volgorde(b.plek)) || a.regel - b.regel,
    );
    const vrij = uniek(vrijgesteld, (x) => x.plek).sort((a, b) => volgorde(a.plek).localeCompare(volgorde(b.plek)));
    return { fouten: enkel, vrijgesteld: vrij, aantal };
}

const tekst = (f) => `${f.plek}: ${f.wat} → ${f.doe}`;

if (process.argv.includes("--zelftest")) {
    const fx = path.join(here, "fixtures", "check-bonus");
    const goed = scan(path.join(fx, "goed"));
    const fout = scan(path.join(fx, "fout"));
    const verwacht = readJson(path.join(fx, "verwacht.json"), { fout: [], vrijgesteld: [] });
    const problemen = [];
    if (!goed.aantal || !fout.aantal) problemen.push("de voorbeelden in fixtures/check-bonus ontbreken");
    if (goed.fouten.length) problemen.push("het goede voorbeeld geeft een fout:\n" + goed.fouten.map(tekst).join("\n"));
    for (const regel of [1, 2, 3]) {
        if (!fout.fouten.some((f) => f.regel === regel)) problemen.push(`regel ${regel} gaat niet af op het foute voorbeeld`);
    }
    const sleutel = (f) => `${f.regel} ${f.plek}`;
    const gevonden = new Map(fout.fouten.map((f) => [sleutel(f), f]));
    const gewenst = new Set((verwacht.fout ?? []).map(sleutel));
    for (const v of verwacht.fout ?? []) {
        const f = gevonden.get(sleutel(v));
        if (!f) problemen.push(`gemist: regel ${v.regel} op ${v.plek}`);
        else if (v.bevat && !tekst(f).includes(v.bevat)) problemen.push(`de melding op ${v.plek} zegt niet "${v.bevat}": ${tekst(f)}`);
    }
    for (const f of fout.fouten) if (!gewenst.has(sleutel(f))) problemen.push(`onverwacht: regel ${f.regel}: ${tekst(f)}`);
    if (fout.fouten.some((f) => !/^[^:]+:\d+: \S.* → \S/.test(tekst(f)))) problemen.push("een melding noemt geen bestand en regel, of niet wat er moet gebeuren");
    const vrij = new Set(goed.vrijgesteld.map((v) => v.plek));
    const vrijGewenst = new Set(verwacht.vrijgesteld ?? []);
    for (const v of vrijGewenst) if (!vrij.has(v)) problemen.push(`niet vrijgesteld met ascendia-geen-bonus: ${v}`);
    for (const v of vrij) if (!vrijGewenst.has(v)) problemen.push(`onverwacht vrijgesteld: ${v}`);
    for (const v of fout.vrijgesteld) problemen.push(`het foute voorbeeld is vrijgesteld op ${v.plek}: ${v.reden}`);
    if (problemen.length) {
        console.error("check-bonus --zelftest:\n" + problemen.join("\n"));
        process.exit(1);
    }
    console.log(
        `check-bonus --zelftest: groen (${fout.fouten.length} fout(en) gevonden in het foute voorbeeld, elk van de drie regels; ` +
            `${goed.vrijgesteld.length} plek(ken) vrijgesteld in het goede)`,
    );
    process.exit(0);
}

const { fouten, vrijgesteld, aantal } = scan(root);
if (fouten.length) {
    console.error(`check-bonus: ${fouten.length} probleem/problemen.\n` + fouten.map(tekst).join("\n"));
    process.exit(1);
}
console.log(`check-bonus: groen (${aantal} bestand(en) buiten de bonusmodule gelezen; ${vrijgesteld.length} plek(ken) met ascendia-geen-bonus)`);
for (const v of vrijgesteld) console.log(`  ${v.plek}: ${v.reden}`);
