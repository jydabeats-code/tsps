#!/usr/bin/env node
// check-unlocks: elk slot loopt via het register (roadmap.md › De harde regels, 9).
// Vier regels; elke melding noemt bestand, regel en wat er moet gebeuren.
//   1. Elke sleutel in de ontwerpdata heeft naam, naam_en en beschrijving; elk klein slot naam,
//      naam_en, tekst en tekst_en.
//   2. Elke interactie die een plugin onder server/plugins/ascendia/ aansluit (een haak uit HAKEN),
//      heeft een guard: de plugin noemt haar doel als ingang in ascendia:entrances, of de afhandeling
//      vraagt ascendia:guard of ascendia:has-unlock (zelf, of via een functie van dezelfde plugin).
//      Anders staat er direct boven de aanroep `// ascendia-open: <reden>`. De map core/ slaat deze
//      regel over: dat is het slot zelf (de guards hangen aan dezelfde haken), en ::asc is alleen voor
//      eigenaren en nooit op productie.
//   3. Elke sleutel die code gebruikt, heeft een test in server/tests/ascendia-*.test.cjs met refuse,
//      sealed, closed of locked in de titel, die de sleutel noemt (letterlijk of via een constante).
//   4. Code noemt geen sleutel die niet in de ontwerpdata staat (sleutels en kleine sloten). Code in
//      dev/ mag ook een sleutel noemen uit een JSON-bestand onder dev/ met een lijst "sleutels".
// Een sleutel 'gebruiken' is een tekst in de vorm van een sleutel (zoals raid.skyhold) op een
// sleutelplek: na `key:`, in `.key = ...`, in `.keys.push(...)`, of in een constante waarvan de naam
// op KEY of KEYS eindigt. Zo is een teller als boss.vexa geen sleutel, en ook een `key:` van TSPS
// zonder punt niet (key: "cromperty" in een quest).
// De controle leest de code zonder hem uit te voeren. Ze kijkt per object, NPC of item, niet per
// optie: of elke optie van een bewaakt doel bewaakt hoort te zijn, blijft aan de reviewer.
//   node scripts/ascendia/checks/check-unlocks.mjs             controleer de repository
//   node scripts/ascendia/checks/check-unlocks.mjs --zelftest  bewijs dat de controle werkt op fixtures/check-unlocks
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJson, repoRoot } from "../../../.claude/hooks/policy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot(here);

const PLUGINS = "server/plugins/ascendia";
const ONTWERP = `${PLUGINS}/data/design/unlocks.json`;
const TESTS = "server/tests";
const TEST_NAAM = /^ascendia-.*\.test\.cjs$/;
const CODE = /\.(js|cjs|mjs)$/;
const JSON_BESTAND = /\.json$/;
/** De map onder server/plugins/ascendia/ die regel 2 overslaat: het slot zelf. */
const KERN = "core";
/** De map waarvan de code ook sleutels uit haar eigen dev-data mag noemen. */
const DEV = "dev";
const WEIGERT = /refus|sealed|closed|locked/i;
const SLEUTELVORM = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const SLEUTELCONSTANTE = /(^|_)KEYS?$/;
const GUARD_VRAGEN = ["ascendia:guard", "ascendia:has-unlock"];
const MARKERING = /\/\/\s*ascendia-open:\s*\S/;
const TEKSTEN = {
    sleutel: ["naam", "naam_en", "beschrijving"],
    "klein slot": ["naam", "naam_en", "tekst", "tekst_en"],
};

/**
 * De haken van TSPS waarmee een plugin reageert op wat een speler doet (PluginTypes.ts). Per haak: de
 * soort ingang die haar kan dekken en welke argumenten haar doel zijn. Een haak zonder doel dekt alleen
 * een guard-vraag of de markering. `lijst`: elk doel in de lijst moet een ingang zijn; `eenVan`: één
 * doel volstaat. Haken die zelf een toets zijn (onBefore...Interaction, onCan...) staan er niet in.
 */
const HAKEN = {
    onObjectInteraction: { soort: "object", doel: [0] },
    onObjectClick: { soort: "object", doel: [0] },
    onObjectFirstClick: { soort: "object", doel: [0] },
    onObjectSecondClick: { soort: "object", doel: [0] },
    onObjectThirdClick: { soort: "object", doel: [0] },
    onObjectFourthClick: { soort: "object", doel: [0] },
    onObjectFifthClick: { soort: "object", doel: [0] },
    onSpellOnObject: { soort: "object", doel: [] },
    onNpcInteraction: { soort: "npc", doel: [0] },
    onNpcsInteraction: { soort: "npc", doel: [0], lijst: true },
    onAnyNpcInteraction: { soort: "npc", doel: [] },
    onNpcAttackOption: { soort: "npc", doel: [] },
    onNpcClick: { soort: "npc", doel: [0] },
    onNpcFirstClick: { soort: "npc", doel: [0] },
    onNpcSecondClick: { soort: "npc", doel: [0] },
    onNpcThirdClick: { soort: "npc", doel: [0] },
    onNpcFourthClick: { soort: "npc", doel: [0] },
    registerNpcInteraction: { soort: "npc", doel: [0] },
    onItemOnNpc: { soort: "npc", doel: [] },
    onSpellOnNpc: { soort: "npc", doel: [] },
    onItemAction: { soort: "item", doel: [0] },
    onItemFirstAction: { soort: "item", doel: [] },
    onItemOnObject: { soort: "item", doel: [0] },
    onItemOnItem: { soort: "item", doel: [0, 1], eenVan: true },
    onItemOnPlayer: { soort: "item", doel: [] },
    onItemOnGroundItem: { soort: "item", doel: [] },
    onGroundItemClick: { soort: "item", doel: [0] },
    onGroundItemPickup: { soort: "item", doel: [] },
    onSpellOnItem: { soort: "item", doel: [] },
    registerCommand: { soort: "command", doel: [0] },
    onCommand: { soort: "command", doel: [] },
    onButton: { soort: "screen", doel: [0] },
    onInterfaceActionButton: { soort: "screen", doel: [0] },
    onButtonClick: { soort: "screen", doel: [] },
    onInterfaceActionClick: { soort: "screen", doel: [] },
    onSpellCast: { soort: null, doel: [] },
    onPlayerOption: { soort: null, doel: [] },
    onWorldEntityInteraction: { soort: null, doel: [] },
};
const HAAK = new RegExp(`\\.\\s*(${Object.keys(HAKEN).join("|")})\\s*\\(`, "g");
/** Het veld van een ingang dat haar doel noemt (Guards.Ascendia.js). */
const VELD = { object: "name", npc: "name", item: "name", command: "command", screen: "group" };

const JS_WOORDEN = new Set(
    ("true false null undefined this new typeof instanceof void in of return const let var function async " +
        "await class extends super if else for while do switch case break continue default try catch " +
        "finally throw delete yield import export from").split(" "),
);
const WOORDEN_VOOR_REGEX = new Set("return typeof case do else in of void yield await delete throw new instanceof".split(" "));
const GEEN_FUNCTIE = new Set(["if", "for", "while", "switch", "catch", "function", "return", "with"]);

// ---------------------------------------------------------------- de code lezen

function* bestanden(basis, p, ext) {
    const abs = path.join(basis, p);
    if (!fs.existsSync(abs)) return;
    if (fs.statSync(abs).isFile()) {
        if (ext.test(p)) yield p;
        return;
    }
    const lijst = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of lijst) {
        if (e.name === "node_modules" || e.name.startsWith(".")) continue;
        const rel = `${p}/${e.name}`;
        if (e.isDirectory()) yield* bestanden(basis, rel, ext);
        else if (ext.test(e.name)) yield rel;
    }
}

/**
 * De code met commentaar en de inhoud van teksten en regexen vervangen door spaties, even lang en met
 * dezelfde regeleinden. Haakjes en aanhalingstekens blijven staan, zodat haakjes te tellen zijn; de
 * tekst zelf lees je op dezelfde plek in het origineel.
 */
function masker(src) {
    const uit = src.split("");
    const n = src.length;
    const wis = (a, b) => {
        for (let k = a; k < b && k < n; k++) if (uit[k] !== "\n" && uit[k] !== "\r") uit[k] = " ";
    };
    /** Per open `${`: hoeveel { er binnen nog open staan. */
    const sjablonen = [];
    let vorige = "";
    let i = 0;
    function sjabloon(j) {
        const begin = j;
        while (j < n) {
            if (src[j] === "\\") j += 2;
            else if (src[j] === "`") {
                wis(begin, j);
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
            wis(i + 1, j);
            i = j + 1;
            vorige = c;
        } else if (c === "`") {
            i = sjabloon(i + 1);
            vorige = c;
        } else if (c === "}" && sjablonen.length && sjablonen[sjablonen.length - 1] === 0) {
            sjablonen.pop();
            i = sjabloon(i + 1);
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
    return uit.join("");
}

/** De plek van het haakje dat sluit wat op i opent. */
function sluit(m, i) {
    let diepte = 0;
    for (let j = i; j < m.length; j++) {
        if ("([{".includes(m[j])) diepte++;
        else if (")]}".includes(m[j]) && --diepte === 0) return j;
    }
    return m.length;
}

/** Het haakje { waarbinnen i staat, of -1. */
function omhullend(m, i) {
    let diepte = 0;
    for (let j = i - 1; j >= 0; j--) {
        if (")]}".includes(m[j])) diepte++;
        else if ("([{".includes(m[j])) {
            if (diepte === 0) return m[j] === "{" ? j : -1;
            diepte--;
        }
    }
    return -1;
}

function volgende(m, j) {
    while (j < m.length && /\s/.test(m[j])) j++;
    return j;
}

function trim(m, a, b) {
    while (a < b && /\s/.test(m[a])) a++;
    while (b > a && /\s/.test(m[b - 1])) b--;
    return [a, b];
}

/** Het einde van de uitdrukking vanaf s: een komma, puntkomma of sluitend haakje buiten haakjes. */
function eindVanUitdrukking(m, s) {
    let diepte = 0;
    let iets = false;
    for (let j = s; j < m.length; j++) {
        const c = m[j];
        if ("([{".includes(c)) diepte++;
        else if (")]}".includes(c)) {
            if (diepte === 0) return j;
            diepte--;
        } else if (diepte === 0 && (c === ";" || c === ",")) return j;
        else if (diepte === 0 && c === "\n" && iets) {
            const k = volgende(m, j);
            if (k >= m.length || !".?:+-*/|&^%=<>".includes(m[k])) return j;
        }
        if (!/\s/.test(c)) iets = true;
    }
    return m.length;
}

/** De delen tussen a en b, gescheiden door komma's buiten haakjes. */
function delen(m, a, b) {
    const uit = [];
    let diepte = 0;
    let s = a;
    for (let j = a; j < b; j++) {
        if ("([{".includes(m[j])) diepte++;
        else if (")]}".includes(m[j])) diepte--;
        else if (m[j] === "," && diepte === 0) {
            uit.push(trim(m, s, j));
            s = j + 1;
        }
    }
    uit.push(trim(m, s, b));
    return uit.filter(([x, y]) => y > x);
}

/** De eerste dubbele punt tussen a en b buiten haakjes, of -1. */
function dubbelePunt(m, a, b) {
    let diepte = 0;
    for (let j = a; j < b; j++) {
        if ("([{".includes(m[j])) diepte++;
        else if (")]}".includes(m[j])) diepte--;
        else if (m[j] === ":" && diepte === 0) return j;
    }
    return -1;
}

function leesCode(basis, rel, inPlugin) {
    const src = fs.readFileSync(path.join(basis, rel), "utf8");
    const m = masker(src);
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
    const deel = rel.slice(PLUGINS.length + 1);
    const groep = !inPlugin ? null : deel.includes("/") ? deel.split("/")[0] : "";
    const f = { rel, src, m, lijn, groep, regels: src.split("\n"), constanten: new Map(), functies: [] };
    zoekConstanten(f);
    zoekFuncties(f);
    return f;
}

function zoekConstanten(f) {
    for (const hit of f.m.matchAll(/(?<![\w$.])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=(?![=>])/g)) {
        const s = hit.index + hit[0].length;
        const [a, b] = trim(f.m, s, eindVanUitdrukking(f.m, s));
        if (!f.constanten.has(hit[1])) f.constanten.set(hit[1], []);
        f.constanten.get(hit[1]).push({ f, s: a, e: b });
    }
}

/** Elke benoemde functie met haar lichaam: function x() {}, const x = () => ..., en x() {} in een object. */
function zoekFuncties(f) {
    const { m } = f;
    const lichaam = (vanaf) => {
        const b = volgende(m, vanaf);
        return m[b] === "{" ? [b, sluit(m, b)] : [b, eindVanUitdrukking(m, b)];
    };
    for (const hit of m.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
        if (GEEN_FUNCTIE.has(hit[1]) || JS_WOORDEN.has(hit[1])) continue;
        const p = hit.index + hit[0].length - 1;
        const b = volgende(m, sluit(m, p) + 1);
        if (m[b] === "{") f.functies.push({ naam: hit[1], f, s: b, e: sluit(m, b) });
    }
    const pijl = /(?<![\w$.])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(function\b[^(]*\(|\(|[A-Za-z_$][\w$]*\s*=>)/g;
    for (const hit of m.matchAll(pijl)) {
        const na = hit.index + hit[0].length;
        if (hit[2].endsWith("=>")) {
            const [s, e] = lichaam(na);
            f.functies.push({ naam: hit[1], f, s, e });
            continue;
        }
        let r = volgende(m, sluit(m, na - 1) + 1);
        if (m.startsWith("=>", r)) r += 2;
        else if (!hit[2].startsWith("function")) continue;
        const [s, e] = lichaam(r);
        f.functies.push({ naam: hit[1], f, s, e });
    }
}

// ---------------------------------------------------------------- uitdrukkingen en hun waarden

/** Wat er tussen s en e staat: een tekst, een getal, een naam, een lijst, een functie, of iets anders. */
function uitdrukking(f, s, e) {
    [s, e] = trim(f.m, s, e);
    const m = f.m.slice(s, e);
    const basis = { f, s, e };
    const q = m[0];
    if ((q === '"' || q === "'" || q === "`") && m.length >= 2 && m.indexOf(q, 1) === m.length - 1 && !m.includes("${")) {
        return { ...basis, soort: "tekst", waarde: f.src.slice(s + 1, e - 1), idx: s };
    }
    if (/^-?(0x[\da-f]+|\d[\d_]*(\.\d+)?)$/i.test(m)) return { ...basis, soort: "getal", waarde: Number(m.replace(/_/g, "")), idx: s };
    if (m.startsWith("...")) return { ...basis, soort: "spreid", binnen: uitdrukking(f, s + 3, e) };
    if (q === "[" && sluit(f.m, s) === e - 1) {
        return { ...basis, soort: "lijst", items: delen(f.m, s + 1, e - 1).map(([a, b]) => uitdrukking(f, a, b)) };
    }
    if (/^(async\b|function\b)/.test(m) || /^[A-Za-z_$][\w$]*\s*=>/.test(m)) return { ...basis, soort: "functie" };
    if (q === "(" && f.m.startsWith("=>", volgende(f.m, sluit(f.m, s) + 1))) return { ...basis, soort: "functie" };
    if (/^[A-Za-z_$][\w$]*(\s*\.\s*[A-Za-z_$][\w$]*)*$/.test(m)) return { ...basis, soort: "naam", naam: m.split(".").pop().trim() };
    return { ...basis, soort: "anders" };
}

/** De constanten met deze naam: eerst in het eigen bestand, anders in de andere bestanden van de plugin. */
function definities(f, naam, ctx) {
    const eigen = f.constanten.get(naam);
    if (eigen) return eigen;
    if (f.groep === null) return [];
    return (ctx.groepen.get(f.groep) ?? []).flatMap((g) => g.constanten.get(naam) ?? []);
}

/** De teksten en getallen waar een uitdrukking op uitkomt, elk met de plek waar ze staan. */
function waarden(node, ctx, gezien = new Set()) {
    if (node.soort === "tekst" || node.soort === "getal") return [node];
    if (node.soort === "lijst") return node.items.flatMap((n) => waarden(n, ctx, gezien));
    if (node.soort === "spreid") return waarden(node.binnen, ctx, gezien);
    if (node.soort !== "naam") return [];
    return definities(node.f, node.naam, ctx).flatMap((d) => {
        const plek = `${d.f.rel}:${d.s}`;
        if (gezien.has(plek)) return [];
        gezien.add(plek);
        return waarden(uitdrukking(d.f, d.s, d.e), ctx, gezien);
    });
}

/** De namen in een stuk code (gemaskeerd), ook die van methodes en aanroepen. */
const namenIn = (m) => (m.match(/[A-Za-z_$][\w$]*/g) ?? []).filter((n) => !JS_WOORDEN.has(n));

/**
 * Waaraan een doel te herkennen is: de namen erin (zonder objecten en aanroepen) en de waarden waar
 * het op uitkomt. `diep` volgt ook de constanten erin, voor knoppen: SCREEN << 16 hoort bij SCREEN.
 */
function kenmerken(f, s, e, ctx, diep, gezien = new Set()) {
    const uit = new Set();
    const node = uitdrukking(f, s, e);
    if (node.soort === "functie") return uit;
    for (const w of waarden(node, ctx)) uit.add(`waarde:${w.waarde}`);
    const m = f.m.slice(node.s, node.e);
    for (const hit of m.matchAll(/(?<![\w$])([A-Za-z_$][\w$]*)(?!\s*[.(\w$])/g)) {
        if (JS_WOORDEN.has(hit[1])) continue;
        uit.add(`naam:${hit[1]}`);
        if (!diep) continue;
        for (const d of definities(f, hit[1], ctx)) {
            const plek = `${d.f.rel}:${d.s}`;
            if (gezien.has(plek)) continue;
            gezien.add(plek);
            for (const k of kenmerken(d.f, d.s, d.e, ctx, true, gezien)) uit.add(k);
        }
    }
    if (diep) for (const hit of m.matchAll(/(?<![\w$.])(\d+)(?![\w$.])/g)) uit.add(`waarde:${Number(hit[1])}`);
    return uit;
}

// ---------------------------------------------------------------- regel 1: de teksten in de ontwerpdata

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const opsom = (lijst) => (lijst.length === 1 ? lijst[0] : `${lijst.slice(0, -1).join(", ")} en ${lijst[lijst.length - 1]}`);

function regel1(basis, fouten) {
    let ruw;
    let data;
    try {
        ruw = fs.readFileSync(path.join(basis, ONTWERP), "utf8");
        data = JSON.parse(ruw);
    } catch {
        fouten.push({ regel: 1, plek: `${ONTWERP}:1`, wat: "ontbreekt of is geen geldige JSON. Herstel het bestand; alleen de eigenaar wijzigt het." });
        return null;
    }
    const lijnVan = (id) => {
        const hit = new RegExp(`"id"\\s*:\\s*"${esc(id)}"`).exec(ruw);
        return hit ? ruw.slice(0, hit.index).split("\n").length : 1;
    };
    const ids = new Set();
    let aantal = 0;
    for (const [soort, lijst] of [
        ["sleutel", data.sleutels],
        ["klein slot", data.kleine_sloten],
    ]) {
        if (!Array.isArray(lijst)) {
            fouten.push({ regel: 1, plek: `${ONTWERP}:1`, wat: `heeft geen lijst ${soort === "sleutel" ? "sleutels" : "kleine_sloten"}. Herstel het bestand; alleen de eigenaar wijzigt het.` });
            continue;
        }
        lijst.forEach((item, nr) => {
            aantal++;
            const id = typeof item?.id === "string" ? item.id : null;
            if (id) ids.add(id);
            const mist = TEKSTEN[soort].filter((veld) => typeof item?.[veld] !== "string" || !item[veld].trim());
            if (!mist.length) return;
            fouten.push({
                regel: 1,
                plek: `${ONTWERP}:${id ? lijnVan(id) : 1}`,
                wat:
                    `${soort} ${id ? `"${id}"` : `nummer ${nr + 1}`} heeft geen ${opsom(mist)}. ` +
                    `Vul ${mist.length === 1 ? "dat veld" : "die velden"} in; alleen de eigenaar wijzigt dit bestand, op een branch eigenaar/... .`,
            });
        });
    }
    return { ids, aantal };
}

// ---------------------------------------------------------------- regel 2: geen interactie zonder guard

/** De namen van de functies en constanten van een plugin die de guard of het register vragen. */
function guardNamen(code, ctx) {
    const namen = new Set();
    for (const f of code) {
        for (const [naam, defs] of f.constanten) {
            if (defs.some((d) => GUARD_VRAGEN.includes(waarden(uitdrukking(d.f, d.s, d.e), ctx)[0]?.waarde))) namen.add(naam);
        }
    }
    const functies = code.flatMap((f) => f.functies);
    let groei = true;
    while (groei) {
        groei = false;
        for (const fn of functies) {
            if (namen.has(fn.naam) || !vraagtGuard(fn.f, fn.s, fn.e, namen)) continue;
            namen.add(fn.naam);
            groei = true;
        }
    }
    return namen;
}

/** Vraagt de code tussen s en e de guard of het register, direct of via een van namen? */
function vraagtGuard(f, s, e, namen) {
    const stuk = f.src.slice(s, e);
    for (const vraag of GUARD_VRAGEN) {
        for (let k = stuk.indexOf(vraag); k >= 1; k = stuk.indexOf(vraag, k + 1)) {
            // Alleen een echte tekst telt: in commentaar is ook het aanhalingsteken weggemaskeerd.
            if (`"'\``.includes(f.m[s + k - 1])) return true;
        }
    }
    return namenIn(f.m.slice(s, e)).some((naam) => namen.has(naam));
}

/** Per soort ingang: de kenmerken van de doelen die de plugin in ascendia:entrances noemt. */
function ingangen(code, ctx) {
    const uit = Object.fromEntries(Object.keys(VELD).map((soort) => [soort, new Set()]));
    for (const f of code) {
        for (const hit of f.m.matchAll(/(?<![\w$.])kind\s*:/g)) {
            const s = hit.index + hit[0].length;
            const soort = uitdrukking(f, s, eindVanUitdrukking(f.m, s));
            if (soort.soort !== "tekst" || !VELD[soort.waarde]) continue;
            const open = omhullend(f.m, hit.index);
            if (open < 0) continue;
            for (const [a, b] of delen(f.m, open + 1, sluit(f.m, open))) {
                const dp = dubbelePunt(f.m, a, b);
                if (f.m.slice(a, dp < 0 ? b : dp).trim() !== VELD[soort.waarde]) continue;
                for (const k of kenmerken(f, dp < 0 ? a : dp + 1, b, ctx, soort.waarde === "screen")) uit[soort.waarde].add(k);
            }
        }
    }
    return uit;
}

function heeftMarkering(f, lijn) {
    if (MARKERING.test(f.regels[lijn - 1])) return true;
    for (let j = lijn - 2; j >= 0 && f.regels[j].trim().startsWith("//"); j--) {
        if (MARKERING.test(f.regels[j])) return true;
    }
    return false;
}

function gedekt(f, def, args, ctx, ing) {
    if (!def.soort || !def.doel.length) return false;
    const bekend = ing[def.soort];
    const raakt = (k) => [...k].some((x) => bekend.has(x));
    const doelen = def.doel.map((i) => args[i]).filter(Boolean);
    if (!doelen.length) return false;
    if (def.lijst) {
        const node = uitdrukking(f, ...doelen[0]);
        if (node.soort === "lijst") return node.items.length > 0 && node.items.every((it) => raakt(kenmerken(f, it.s, it.e, ctx, false)));
        const w = waarden(node, ctx);
        return w.length > 0 && w.every((x) => bekend.has(`waarde:${x.waarde}`));
    }
    const ok = doelen.map(([a, b]) => raakt(kenmerken(f, a, b, ctx, def.soort === "screen")));
    return def.eenVan ? ok.some(Boolean) : ok.every(Boolean);
}

function regel2(f, ctx, namen, ing, fouten, tel) {
    for (const hit of f.m.matchAll(HAAK)) {
        const haak = hit[1];
        const def = HAKEN[haak];
        const open = hit.index + hit[0].length - 1;
        const dicht = sluit(f.m, open);
        const lijn = f.lijn(hit.index + hit[0].indexOf(haak));
        tel.haken++;
        if (heeftMarkering(f, lijn) || vraagtGuard(f, open, dicht, namen)) continue;
        const args = delen(f.m, open + 1, dicht);
        if (gedekt(f, def, args, ctx, ing)) continue;
        const eerste = args[0] && uitdrukking(f, ...args[0]);
        const doel = eerste && eerste.soort !== "functie" ? f.src.slice(eerste.s, eerste.e).replace(/\s+/g, " ").slice(0, 60) : "...";
        const ingang = def.soort && def.doel.length ? `Noem het doel als ingang (kind "${def.soort}") in ascendia:entrances, vraag ` : "Vraag ";
        fouten.push({
            regel: 2,
            plek: `${f.rel}:${lijn}`,
            wat:
                `${haak}(${doel}) sluit een interactie aan zonder guard. ${ingang}ascendia:guard in de afhandeling, ` +
                "of zet direct erboven // ascendia-open: <reden> als ze bewust voor iedereen open is.",
        });
    }
}

// ---------------------------------------------------------------- regel 3 en 4: sleutels in code

/** Elke tekst in de vorm van een sleutel op een sleutelplek, met de plek waar hij staat. */
function sleutelplekken(f, ctx) {
    const uit = [];
    const neem = (node) => {
        for (const w of waarden(node, ctx)) if (typeof w.waarde === "string" && SLEUTELVORM.test(w.waarde)) uit.push(w);
    };
    const na = (re) => {
        for (const hit of f.m.matchAll(re)) {
            const s = hit.index + hit[0].length;
            neem(uitdrukking(f, s, eindVanUitdrukking(f.m, s)));
        }
    };
    na(/(?<![\w$.])key\s*:(?!:)/g);
    na(/\.\s*key\s*=(?![=>])/g);
    for (const hit of f.m.matchAll(/\.\s*keys\s*\.\s*push\s*\(/g)) {
        const open = hit.index + hit[0].length - 1;
        for (const [a, b] of delen(f.m, open + 1, sluit(f.m, open))) neem(uitdrukking(f, a, b));
    }
    for (const [naam, defs] of f.constanten) {
        if (SLEUTELCONSTANTE.test(naam)) for (const d of defs) neem(uitdrukking(d.f, d.s, d.e));
    }
    return uit;
}

/** De teksten in een stuk code, uit de aanhalingstekens die het masker liet staan. */
function tekstenIn(f, s, e) {
    const uit = [];
    for (let j = s; j < e; j++) {
        const q = f.m[j];
        if (q !== '"' && q !== "'" && q !== "`") continue;
        const k = f.m.indexOf(q, j + 1);
        if (k < 0 || k > e) break;
        uit.push(f.src.slice(j + 1, k));
        j = k;
    }
    return uit;
}

/** Elke sleutel die een test noemt waarvan de titel zegt dat er geweigerd wordt. */
function getestSleutels(basis, ctx) {
    const uit = new Set();
    for (const rel of bestanden(basis, TESTS, TEST_NAAM)) {
        const f = leesCode(basis, rel, false);
        for (const hit of f.m.matchAll(/(?<![\w$.])(?:test|it)\s*\(/g)) {
            const open = hit.index + hit[0].length - 1;
            const dicht = sluit(f.m, open);
            const args = delen(f.m, open + 1, dicht);
            if (!args.length || !WEIGERT.test(f.src.slice(...args[0]))) continue;
            const s = args[0][1];
            for (const t of tekstenIn(f, s, dicht)) uit.add(t);
            for (const naam of namenIn(f.m.slice(s, dicht))) {
                for (const d of f.constanten.get(naam) ?? []) for (const w of waarden(uitdrukking(d.f, d.s, d.e), ctx)) uit.add(w.waarde);
            }
        }
    }
    return uit;
}

/** De sleutels uit de dev-data: elk JSON-bestand onder dev/ met een lijst "sleutels". */
function devSleutels(basis) {
    const uit = new Set();
    for (const rel of bestanden(basis, `${PLUGINS}/${DEV}`, JSON_BESTAND)) {
        const data = readJson(path.join(basis, rel), null);
        if (!Array.isArray(data?.sleutels)) continue;
        for (const s of data.sleutels) if (typeof s?.id === "string") uit.add(s.id);
    }
    return uit;
}

// ---------------------------------------------------------------- de controle

function scan(basis) {
    const fouten = [];
    const tel = { haken: 0, sleutels: 0 };
    const ontwerp = regel1(basis, fouten);
    const code = [...bestanden(basis, PLUGINS, CODE)].map((rel) => leesCode(basis, rel, true));
    const groepen = new Map();
    for (const f of code) groepen.set(f.groep, [...(groepen.get(f.groep) ?? []), f]);
    const ctx = { groepen };

    for (const [groep, deel] of groepen) {
        if (groep === KERN) continue;
        const namen = guardNamen(deel, ctx);
        const ing = ingangen(deel, ctx);
        for (const f of deel) regel2(f, ctx, namen, ing, fouten, tel);
    }

    if (ontwerp) {
        const dev = devSleutels(basis);
        const getest = getestSleutels(basis, ctx);
        const gezien = new Set();
        const plekken = code
            .flatMap((f) => sleutelplekken(f, ctx))
            .filter((w) => !gezien.has(`${w.f.rel}:${w.idx}`) && gezien.add(`${w.f.rel}:${w.idx}`))
            .sort((a, b) => a.f.rel.localeCompare(b.f.rel) || a.idx - b.idx);
        const gemeld = new Set();
        for (const w of plekken) {
            tel.sleutels++;
            const plek = `${w.f.rel}:${w.f.lijn(w.idx)}`;
            if (!ontwerp.ids.has(w.waarde) && !(w.f.groep === DEV && dev.has(w.waarde))) {
                const uitDev = dev.has(w.waarde)
                    ? `komt uit de dev-data en mag alleen in ${PLUGINS}/${DEV}/. `
                    : "staat niet in unlocks.json (sleutels en kleine sloten). ";
                fouten.push({
                    regel: 4,
                    plek,
                    wat: `sleutel "${w.waarde}" ${uitDev}Gebruik een sleutel uit de ontwerpdata, of stel een nieuwe voor in de speckaart.`,
                });
                continue;
            }
            if (getest.has(w.waarde) || gemeld.has(w.waarde)) continue;
            gemeld.add(w.waarde);
            fouten.push({
                regel: 3,
                plek,
                wat:
                    `sleutel "${w.waarde}" heeft geen test die bewijst dat de ingang zonder sleutel weigert. ` +
                    `Schrijf in ${TESTS}/ascendia-<onderdeel>.test.cjs een test met refuse, sealed, closed of locked in de titel die deze sleutel noemt.`,
            });
        }
    }

    const volgorde = (p) => p.plek.replace(/:(\d+)$/, (_, n) => `:${n.padStart(6, "0")}`);
    fouten.sort((a, b) => volgorde(a).localeCompare(volgorde(b)));
    return { fouten, tel, ontwerp };
}

const tekst = (f) => `${f.plek}: ${f.wat}`;

if (process.argv.includes("--zelftest")) {
    const fx = path.join(here, "fixtures", "check-unlocks");
    const goed = scan(path.join(fx, "goed")).fouten;
    const fout = scan(path.join(fx, "fout")).fouten;
    const verwacht = readJson(path.join(fx, "verwacht.json"), { fout: [] }).fout;
    const problemen = [];
    if (goed.length) problemen.push("het goede voorbeeld geeft een fout:\n" + goed.map(tekst).join("\n"));
    for (const regel of [1, 2, 3, 4]) {
        if (!fout.some((f) => f.regel === regel)) problemen.push(`regel ${regel} gaat niet af op het foute voorbeeld`);
    }
    const sleutel = (f) => `${f.regel} ${f.plek}`;
    const gevonden = new Set(fout.map(sleutel));
    const gewenst = new Set(verwacht.map(sleutel));
    for (const v of verwacht) if (!gevonden.has(sleutel(v))) problemen.push(`gemist: regel ${v.regel} op ${v.plek}`);
    for (const f of fout) if (!gewenst.has(sleutel(f))) problemen.push(`onverwacht: regel ${f.regel}: ${tekst(f)}`);
    if (fout.some((f) => !/^[^:]+:\d+: \S/.test(tekst(f)))) problemen.push("een melding noemt geen bestand en regel");
    if (problemen.length) {
        console.error("check-unlocks --zelftest:\n" + problemen.join("\n"));
        process.exit(1);
    }
    console.log(`check-unlocks --zelftest: groen (${fout.length} fout(en) gevonden in het foute voorbeeld, elk van de vier regels)`);
    process.exit(0);
}

const { fouten, tel, ontwerp } = scan(root);
if (fouten.length) {
    console.error(`check-unlocks: ${fouten.length} probleem/problemen.\n` + fouten.map(tekst).join("\n"));
    process.exit(1);
}
console.log(
    `check-unlocks: groen (${ontwerp.aantal} sleutels en kleine sloten met hun teksten; ` +
        `${tel.haken} aansluiting(en) buiten ${KERN}/ bekeken; ${tel.sleutels} sleutelplek(ken) in code)`,
);
