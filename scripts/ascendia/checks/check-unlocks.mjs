#!/usr/bin/env node
// check-unlocks: elk slot loopt via het register (roadmap.md › De harde regels, 9).
// Vier regels; elke melding noemt bestand, regel en wat er moet gebeuren.
//   1. Elke sleutel in de ontwerpdata heeft naam, naam_en en beschrijving; elk klein slot naam,
//      naam_en, tekst en tekst_en.
//   2. Elke interactie die code onder server/plugins/ascendia/ aansluit (een haak uit HAKEN), heeft een
//      guard: een ingang met een sleutel noemt haar doel, met elke optie die ze afhandelt; of de
//      afhandeling vraagt ascendia:guard of ascendia:has-unlock (zelf, of via een functie die dat doet).
//      Anders staat er op de regel zelf of in het commentaar direct erboven `// ascendia-open: <reden>`.
//      De map core/ slaat deze regel over: dat is het slot zelf (de guards hangen aan dezelfde haken), en
//      ::asc is alleen voor eigenaren en nooit op productie.
//   3. Elke sleutel die code gebruikt, heeft een test in server/tests/ascendia-*.test.cjs met refuse,
//      sealed, closed of locked in de titel, die de sleutel noemt (letterlijk, of via een constante of
//      een import van de test zelf) en die een bestand uit de map van die code laadt: zelf, of via een
//      require van een bestand dat de test laadt.
//   4. Code noemt geen sleutel die niet in de ontwerpdata staat (sleutels en kleine sloten). Code in
//      dev/ mag ook een sleutel noemen uit een JSON-bestand onder dev/ met een lijst "sleutels".
// Hoe de controle code leest, zonder haar uit te voeren:
//   - Een naam volgt ze zoals JavaScript: naar een constante van het bestand zelf, of naar wat het
//     bestand importeert (require of import). Een parameter, of een andere naam die ze niet kan volgen,
//     wijst niets aan. `a.b` volgt ze alleen via een object-literal of een geïmporteerde module.
//   - Een doel herkent ze aan zijn waarde ("Vexa's lair", ook uit een sjabloon als `${BOSS} lair`), niet
//     aan de naam van een constante. Zo zijn twee bosses met elk een eigen GATE twee doelen.
//   - Een bestand ziet de ingangen van zijn eigen map, van de mappen erboven (behalve de bovenste), van
//     de mappen eronder en van de bestanden die die via require laden; niet die van een map ernaast.
//   - Een sleutel 'gebruiken' is een tekst in de vorm van een sleutel (zoals raid.skyhold) op een
//     sleutelplek: na `key:` (ook `{ key }`), in `.key = ...`, in `.keys.push(...)`, of in een constante
//     waarvan de naam op KEY of KEYS eindigt, ook in een object, een lijst of een keuze (a ? b : c). Zo is
//     een teller als boss.vexa geen sleutel, en een `key:` van TSPS zonder punt ook niet.
//   Wat ze niet kan herleiden, telt niet als bewaakt: een haak op een object- of NPC-id (gebruik de vorm
//   met de naam) en ingangen die met .map(...) uit een lijst gebouwd worden (schrijf ze los uit).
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
const WEIGERT = /\b(refus\w*|sealed|closed|locked)\b/i;
const SLEUTELVORM = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const SLEUTELCONSTANTE = /(^|_)KEYS?$/;
const GUARD_VRAGEN = ["ascendia:guard", "ascendia:has-unlock"];
const MARKERING = /\/\/\s*ascendia-open:\s*\S/;
const TEKSTEN = {
    sleutel: ["naam", "naam_en", "beschrijving"],
    "klein slot": ["naam", "naam_en", "tekst", "tekst_en"],
};
/** Een optie die de controle niet kan lezen: alleen een ingang zonder optie dekt haar. */
const ONLEESBAAR = "?";

/**
 * De haken van TSPS waarmee een onderdeel reageert op wat een speler doet (PluginTypes.ts). Per haak: de
 * soort ingang die haar kan dekken, welke argumenten haar doel zijn, en welk argument de opties noemt.
 * Een haak zonder doel dekt alleen een guard-vraag of de markering: zo ook de haken die de guards niet
 * zien (een klik op een item op de grond; core/README.md › Guards) en de haken op een id, want een
 * ingang noemt een naam (`naamVorm` is dan de haak die een naam neemt). Alleen de haken onCan... staan
 * er niet in: die zeggen ja of nee, ze hangen geen inhoud aan een klik.
 * `eenVan`: één bewaakt doel volstaat. Een doel dat een lijst is, is bewaakt als elk element het is.
 */
const HAKEN = {
    onObjectInteraction: { soort: "object", doel: [0], acties: 1 },
    onBeforeObjectInteraction: { soort: "object", doel: [] },
    onObjectClick: { soort: "object", doel: [], naamVorm: "onObjectInteraction" },
    onObjectFirstClick: { soort: "object", doel: [], naamVorm: "onObjectInteraction" },
    onObjectSecondClick: { soort: "object", doel: [], naamVorm: "onObjectInteraction" },
    onObjectThirdClick: { soort: "object", doel: [], naamVorm: "onObjectInteraction" },
    onObjectFourthClick: { soort: "object", doel: [], naamVorm: "onObjectInteraction" },
    onObjectFifthClick: { soort: "object", doel: [], naamVorm: "onObjectInteraction" },
    onSpellOnObject: { soort: "object", doel: [] },
    onNpcInteraction: { soort: "npc", doel: [0], acties: 1 },
    onNpcsInteraction: { soort: "npc", doel: [0], acties: 1 },
    onBeforeNpcInteraction: { soort: "npc", doel: [] },
    onAnyNpcInteraction: { soort: "npc", doel: [] },
    onNpcAttackOption: { soort: "npc", doel: [] },
    onNpcClick: { soort: "npc", doel: [], naamVorm: "onNpcInteraction" },
    onNpcFirstClick: { soort: "npc", doel: [], naamVorm: "onNpcInteraction" },
    onNpcSecondClick: { soort: "npc", doel: [], naamVorm: "onNpcInteraction" },
    onNpcThirdClick: { soort: "npc", doel: [], naamVorm: "onNpcInteraction" },
    onNpcFourthClick: { soort: "npc", doel: [], naamVorm: "onNpcInteraction" },
    registerNpcInteraction: { soort: "npc", doel: [], naamVorm: "onNpcInteraction" },
    onItemOnNpc: { soort: "npc", doel: [] },
    onSpellOnNpc: { soort: "npc", doel: [] },
    onItemAction: { soort: "item", doel: [0], acties: 1 },
    onItemFirstAction: { soort: "item", doel: [] },
    onItemOnObject: { soort: "item", doel: [0] },
    onItemOnItem: { soort: "item", doel: [0, 1], eenVan: true },
    onItemOnPlayer: { soort: "item", doel: [] },
    onItemOnGroundItem: { soort: "item", doel: [] },
    onGroundItemClick: { soort: "item", doel: [] },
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
/** Een naam of een ketting a.b.c die geen aanroep is en niet na een punt staat. */
const KETTING = /(?<![\w$])(?<!\.\s*)([A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*)(?![\w$])(?!\s*[(.])/g;
/** Een naam die niet na een punt staat, met het lid erachter als er een is (a of a.b). */
const NAAM_OF_LID = /(?<![\w$])(?<!\.\s*)([A-Za-z_$][\w$]*)(?:\s*\.\s*([A-Za-z_$][\w$]*))?/g;

const inMap = (groep, map) => groep === map || groep.startsWith(`${map}/`);
const mapVan = (groep) => (groep ? `${PLUGINS}/${groep}/` : `${PLUGINS}/`);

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

/** Het bestand dat pad (zonder of met extensie, of als map met index.js) is, of null. */
function vindPad(perRel, pad) {
    for (const k of [pad, `${pad}.js`, `${pad}.cjs`, `${pad}.mjs`, `${pad}/index.js`]) if (perRel.has(k)) return k;
    return null;
}

/** Zoekt het bestand op dat een relatieve require of import van f noemt; null voor iets anders. */
function maakVind(perRel) {
    const cache = new Map();
    return (f, spec) => {
        if (typeof spec !== "string" || !/^\.\.?(\/|$)/.test(spec)) return null;
        const sleutel = `${path.posix.dirname(f.rel)}|${spec}`;
        if (!cache.has(sleutel)) cache.set(sleutel, vindPad(perRel, path.posix.normalize(path.posix.join(path.posix.dirname(f.rel), spec))));
        return cache.get(sleutel);
    };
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
    const map = path.posix.dirname(rel.slice(PLUGINS.length + 1));
    const groep = !inPlugin ? null : map === "." ? "" : map;
    const f = {
        rel, src, m, lijn, groep,
        regels: src.split("\n"),
        constanten: new Map(),
        functies: [],
        /** naam -> wat require of import erachter noemt: de module als geheel. */
        aliassen: new Map(),
        /** naam -> { spec, naam }: één ding uit een module. */
        imports: new Map(),
        /** Alles wat het bestand via require of import laadt. */
        specs: [],
        exportWaarde: null,
        exportToewijzingen: new Map(),
        cache: new Map(),
    };
    zoekConstanten(f);
    zoekFuncties(f);
    zoekImports(f);
    zoekExports(f);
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

/** De tekst tussen het aanhalingsteken op q en het volgende, of null. */
function tekstOp(f, q) {
    const k = f.m.indexOf(f.m[q], q + 1);
    return k < 0 ? null : f.src.slice(q + 1, k);
}

/**
 * Wat het bestand importeert: `const X = require(...)` en `import X from` (de module als geheel),
 * `const { A, B: C } = require(...)`, `const Y = require(...).A` en `import { A as C } from` (één ding),
 * en `const { A } = X` als X zelf een module is.
 */
function zoekImports(f) {
    const { m } = f;
    for (const hit of m.matchAll(/(?<![\w$.])(?:require\s*\(|import\s*\(|from|import)\s*(["'`])/g)) {
        const spec = tekstOp(f, hit.index + hit[0].length - 1);
        if (spec !== null) f.specs.push(spec);
    }
    for (const hit of m.matchAll(/(?<![\w$.])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\s*\(\s*(["'`])/g)) {
        const q = hit.index + hit[0].length - 1;
        const spec = tekstOp(f, q);
        if (spec === null) continue;
        const na = volgende(m, sluit(m, m.lastIndexOf("(", q)) + 1);
        const lid = /^\.\s*([A-Za-z_$][\w$]*)/.exec(m.slice(na, na + 80));
        if (lid) f.imports.set(hit[1], { spec, naam: lid[1] });
        else f.aliassen.set(hit[1], spec);
    }
    for (const hit of m.matchAll(/(?<![\w$.])(?:const|let|var)\s*\{/g)) {
        const open = hit.index + hit[0].length - 1;
        const dicht = sluit(m, open);
        const is = volgende(m, dicht + 1);
        if (m[is] !== "=" || "=>".includes(m[is + 1])) continue;
        const r = volgende(m, is + 1);
        let spec = null;
        const req = /^require\s*\(\s*(["'`])/.exec(m.slice(r, r + 40));
        if (req) spec = tekstOp(f, r + req[0].length - 1);
        else {
            const alias = /^([A-Za-z_$][\w$]*)\s*(?:;|,|\n|$)/.exec(m.slice(r, r + 80));
            if (alias && f.aliassen.has(alias[1])) spec = f.aliassen.get(alias[1]);
        }
        if (spec === null) continue;
        for (const [a, b] of delen(m, open + 1, dicht)) {
            const h = /^([A-Za-z_$][\w$]*)\s*(?::\s*([A-Za-z_$][\w$]*))?\s*(?:=[^]*)?$/.exec(m.slice(a, b));
            if (h) f.imports.set(h[2] ?? h[1], { spec, naam: h[1] });
        }
    }
    for (const hit of m.matchAll(/(?<![\w$.])import\s+([^;"'`]*?)\s*from\s*(["'`])/g)) {
        const spec = tekstOp(f, hit.index + hit[0].length - 1);
        if (spec === null) continue;
        const zin = hit[1];
        const geheel = /\*\s*as\s+([A-Za-z_$][\w$]*)/.exec(zin) ?? /^([A-Za-z_$][\w$]*)/.exec(zin);
        if (geheel) f.aliassen.set(geheel[1], spec);
        const los = /\{([^}]*)\}/.exec(zin);
        if (!los) continue;
        for (const deel of los[1].split(",")) {
            const h = /^\s*([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*$/.exec(deel);
            if (h) f.imports.set(h[2] ?? h[1], { spec, naam: h[1] });
        }
    }
}

/** Wat het bestand uitvoert: `module.exports = ...` en `exports.X = ...`. */
function zoekExports(f) {
    const { m } = f;
    for (const hit of m.matchAll(/(?<![\w$.])module\s*\.\s*exports\s*=(?![=>])/g)) {
        const s = hit.index + hit[0].length;
        f.exportWaarde = trim(m, s, eindVanUitdrukking(m, s));
    }
    for (const hit of m.matchAll(/(?<![\w$.])(?:module\s*\.\s*)?exports\s*\.\s*([A-Za-z_$][\w$]*)\s*=(?![=>])/g)) {
        const s = hit.index + hit[0].length;
        f.exportToewijzingen.set(hit[1], trim(m, s, eindVanUitdrukking(m, s)));
    }
}

// ---------------------------------------------------------------- uitdrukkingen en hun waarden

/** De delen van een sjabloon `...${x}...` tussen s en e: teksten en [begin, einde] van elke ${}, of null. */
function sjabloonDelen(f, s, e) {
    const uit = [];
    const tekst = (a, b) => f.src.slice(a, b).replace(/\\(.)/g, "$1");
    let begin = s + 1;
    for (let j = s + 1; j < e; j++) {
        if (f.m[j] === "`") {
            uit.push(tekst(begin, j));
            return j === e - 1 ? uit : null;
        }
        if (f.m[j] === "$" && f.m[j + 1] === "{") {
            uit.push(tekst(begin, j));
            const k = sluit(f.m, j + 1);
            uit.push([j + 2, k]);
            j = k;
            begin = k + 1;
        }
    }
    return null;
}

/** Wat er tussen s en e staat: een tekst, sjabloon, getal, naam, lijst, object, functie, of iets anders. */
function uitdrukking(f, s, e) {
    [s, e] = trim(f.m, s, e);
    const m = f.m.slice(s, e);
    const basis = { f, s, e };
    const q = m[0];
    if ((q === '"' || q === "'") && m.length >= 2 && m.indexOf(q, 1) === m.length - 1) {
        return { ...basis, soort: "tekst", waarde: f.src.slice(s + 1, e - 1), idx: s };
    }
    if (q === "`") {
        const stukken = sjabloonDelen(f, s, e);
        if (stukken?.length === 1) return { ...basis, soort: "tekst", waarde: stukken[0], idx: s };
        if (stukken) return { ...basis, soort: "sjabloon", stukken };
    }
    if (/^-?(0x[\da-f]+|\d[\d_]*(\.\d+)?)$/i.test(m)) return { ...basis, soort: "getal", waarde: Number(m.replace(/_/g, "")), idx: s };
    if (m.startsWith("...")) return { ...basis, soort: "spreid", binnen: uitdrukking(f, s + 3, e) };
    if (q === "[" && sluit(f.m, s) === e - 1) {
        return { ...basis, soort: "lijst", items: delen(f.m, s + 1, e - 1).map(([a, b]) => uitdrukking(f, a, b)) };
    }
    if (q === "{" && sluit(f.m, s) === e - 1) return { ...basis, soort: "object" };
    if (/^(async\b|function\b)/.test(m) || /^[A-Za-z_$][\w$]*\s*=>/.test(m)) return { ...basis, soort: "functie" };
    if (q === "(" && f.m.startsWith("=>", volgende(f.m, sluit(f.m, s) + 1))) return { ...basis, soort: "functie" };
    if (q === "(" && sluit(f.m, s) === e - 1) return uitdrukking(f, s + 1, e - 1);
    const bevries = /^Object\s*\.\s*freeze\s*\(/.exec(m);
    if (bevries && sluit(f.m, s + bevries[0].length - 1) === e - 1) return uitdrukking(f, s + bevries[0].length, e - 1);
    if (/^[A-Za-z_$][\w$]*(\s*\.\s*[A-Za-z_$][\w$]*)*$/.test(m)) {
        const ketting = m.split(".").map((deel) => deel.trim());
        if (!JS_WOORDEN.has(ketting[0])) return { ...basis, soort: "naam", ketting };
    }
    return { ...basis, soort: "anders" };
}

/**
 * De eigenschappen van het object-literal dat op `open` begint, in volgorde: { naam, waarde: [begin,
 * einde], vorm }. Vorm is waarde (a: x), kort ({ a }), methode (a() {}), spreid (...x) of onbekend; een
 * berekende naam ([X]: ...) wordt gevolgd, anders is de naam ONLEESBAAR.
 */
function eigenschappen(f, open, ctx) {
    const sleutel = `eigenschappen:${open}`;
    if (f.cache.has(sleutel)) return f.cache.get(sleutel);
    const uit = [];
    f.cache.set(sleutel, uit);
    for (const [a, b] of delen(f.m, open + 1, sluit(f.m, open))) {
        if (f.m.startsWith("...", a)) {
            uit.push({ naam: ONLEESBAAR, waarde: [a + 3, b], vorm: "spreid" });
            continue;
        }
        const c = f.m[a];
        let naam;
        let eind;
        if (c === '"' || c === "'" || c === "`") {
            eind = f.m.indexOf(c, a + 1) + 1;
            if (eind <= 0) continue;
            naam = f.src.slice(a + 1, eind - 1);
        } else if (c === "[") {
            eind = sluit(f.m, a) + 1;
            const w = waarden(uitdrukking(f, a + 1, eind - 1), ctx);
            naam = w.length === 1 ? String(w[0].waarde) : ONLEESBAAR;
        } else {
            const hit = /^(?:(?:async|get|set|static)\s+(?=[\w$*]))?\*?\s*([A-Za-z_$][\w$]*|\d+)/.exec(f.m.slice(a, b));
            if (!hit) {
                uit.push({ naam: ONLEESBAAR, waarde: [a, b], vorm: "onbekend" });
                continue;
            }
            naam = hit[1];
            eind = a + hit[0].length;
        }
        const na = volgende(f.m, eind);
        if (f.m[na] === ":") uit.push({ naam, waarde: trim(f.m, na + 1, b), vorm: "waarde" });
        else if (f.m[na] === "(") uit.push({ naam, waarde: [a, b], vorm: "methode" });
        else uit.push({ naam, waarde: [a, eind], vorm: "kort" });
    }
    return uit;
}

/** De laatste eigenschap met deze naam (zoals in JavaScript), of undefined. */
const eigenschap = (f, open, naam, ctx) => eigenschappen(f, open, ctx).filter((p) => p.naam === naam).pop();

/**
 * De uitdrukkingen waar een naam of ketting op uitkomt, gevolgd zoals JavaScript dat doet: een constante
 * van het bestand, een import, een eigenschap van een object-literal of van een module. Wat niet te volgen
 * is (een parameter, een aanroep), geeft niets.
 */
function ontleed(node, ctx, gezien = new Set()) {
    if (node.soort !== "naam") return [node];
    const [kop, ...rest] = node.ketting;
    let nu = beginVan(node.f, kop, ctx, gezien);
    for (const naam of rest) nu = nu.flatMap((n) => lidVan(n, naam, ctx, gezien));
    return nu;
}

function beginVan(f, naam, ctx, gezien) {
    if (f.aliassen.has(naam)) {
        const doel = ctx.vind(f, f.aliassen.get(naam));
        return doel ? [{ f, s: 0, e: 0, soort: "module", doel }] : [];
    }
    const defs = f.constanten.get(naam);
    if (defs) {
        return defs.flatMap((d) => {
            const plek = `${d.f.rel}:${d.s}`;
            if (gezien.has(plek)) return [];
            gezien.add(plek);
            return ontleed(uitdrukking(d.f, d.s, d.e), ctx, gezien);
        });
    }
    const imp = f.imports.get(naam);
    const doel = imp && ctx.vind(f, imp.spec);
    return doel ? exportVan(ctx, doel, imp.naam, gezien) : [];
}

function lidVan(n, naam, ctx, gezien) {
    if (n.soort === "module") return exportVan(ctx, n.doel, naam, gezien);
    if (n.soort !== "object") return [];
    const p = eigenschap(n.f, n.s, naam, ctx);
    if (!p) return [];
    if (p.vorm === "methode") return [{ f: n.f, s: p.waarde[0], e: p.waarde[1], soort: "functie" }];
    return ontleed(uitdrukking(n.f, ...p.waarde), ctx, gezien);
}

/** Wat module doel uitvoert onder naam. */
function exportVan(ctx, doel, naam, gezien) {
    const plek = `export:${doel}#${naam}`;
    if (gezien.has(plek)) return [];
    gezien.add(plek);
    const t = ctx.perRel.get(doel);
    if (!t) return [];
    const toewijzing = t.exportToewijzingen.get(naam);
    if (toewijzing) return ontleed(uitdrukking(t, ...toewijzing), ctx, gezien);
    if (t.exportWaarde) {
        const uit = ontleed(uitdrukking(t, ...t.exportWaarde), ctx, gezien).flatMap((n) => lidVan(n, naam, ctx, gezien));
        if (uit.length) return uit;
    }
    return beginVan(t, naam, ctx, gezien);
}

/** De naam waaronder module t zelf kent wat ze onder naam uitvoert ({ a: b } voert b uit als a). */
function lokaleNaam(t, naam, ctx) {
    if (!t.exportWaarde) return naam;
    const node = uitdrukking(t, ...t.exportWaarde);
    if (node.soort !== "object") return naam;
    const p = eigenschap(t, node.s, naam, ctx);
    if (p?.vorm !== "waarde") return naam;
    const w = uitdrukking(t, ...p.waarde);
    return w.soort === "naam" && w.ketting.length === 1 ? w.ketting[0] : naam;
}

/** Waar een naam van f gedeclareerd is (dezelfde plek voor elk bestand dat haar importeert), of null. */
function herkomst(f, naam, ctx, diep = 0) {
    if (diep > 8) return null;
    if (f.aliassen.has(naam)) return `module:${ctx.vind(f, f.aliassen.get(naam)) ?? f.aliassen.get(naam)}`;
    const defs = f.constanten.get(naam);
    if (defs) return `${f.rel}:${defs[0].s}`;
    const fn = f.functies.find((x) => x.naam === naam);
    if (fn) return `${f.rel}:${fn.s}`;
    const imp = f.imports.get(naam);
    if (!imp) return null;
    const doel = ctx.vind(f, imp.spec);
    const t = doel && ctx.perRel.get(doel);
    return (t && herkomst(t, lokaleNaam(t, imp.naam, ctx), ctx, diep + 1)) ?? `import:${doel ?? imp.spec}#${imp.naam}`;
}

/**
 * De teksten en getallen waar een uitdrukking op uitkomt, elk met de plek waar ze staan. Een sjabloon
 * wordt ingevuld als elk ${} één waarde heeft. `ruim` (voor sleutelplekken en de lichamen van tests)
 * kijkt ook in objecten, aanroepen en keuzes: elke tekst erin en elke naam of ketting die te volgen is.
 */
function waarden(node, ctx, gezien = new Set(), ruim = false) {
    switch (node.soort) {
        case "tekst":
        case "getal":
            return [node];
        case "lijst":
            return node.items.flatMap((n) => waarden(n, ctx, gezien, ruim));
        case "spreid":
            return waarden(node.binnen, ctx, gezien, ruim);
        case "naam":
            return ontleed(node, ctx, gezien).flatMap((n) => waarden(n, ctx, gezien, ruim));
        case "functie":
        case "module":
            return [];
        case "sjabloon": {
            let tekst = "";
            for (const stuk of node.stukken) {
                if (typeof stuk === "string") {
                    tekst += stuk;
                    continue;
                }
                const w = waarden(uitdrukking(node.f, ...stuk), ctx, new Set(gezien));
                if (w.length !== 1) {
                    tekst = null;
                    break;
                }
                tekst += String(w[0].waarde);
            }
            if (tekst !== null) return [{ f: node.f, s: node.s, e: node.e, soort: "tekst", waarde: tekst, idx: node.s }];
            break;
        }
    }
    if (!ruim) return [];
    const { f, s, e } = node;
    const uit = tekstenIn(f, s, e);
    for (const hit of f.m.slice(s, e).matchAll(KETTING)) {
        const ketting = hit[1].split(".").map((deel) => deel.trim());
        if (JS_WOORDEN.has(ketting[0])) continue;
        const i = s + hit.index;
        if (ketting.length === 1) {
            let j = i - 1;
            while (j >= s && /\s/.test(f.m[j])) j--;
            const voor = j >= s ? f.m[j] : "";
            if ((voor === "{" || voor === ",") && f.m[volgende(f.m, i + hit[1].length)] === ":") continue;
        }
        uit.push(...waarden({ f, s: i, e: i + hit[1].length, soort: "naam", ketting }, ctx, gezien, true));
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
        if (k < 0 || k >= e) break;
        uit.push({ f, s: j, e: k + 1, soort: "tekst", waarde: f.src.slice(j + 1, k), idx: j });
        j = k;
    }
    return uit;
}

/**
 * Waaraan een doel te herkennen is: de waarden waar het op uitkomt (een naam als "Vexa's lair", een
 * getal). Is het niet te herleiden, dan de tekst van de uitdrukking met de plek waar elke naam erin
 * gedeclareerd is (dus niet die van een ander bestand met dezelfde naam). Staat er een naam in die
 * nergens gedeclareerd is (een parameter, ook in een sjabloon), dan wijst het niets aan.
 */
function kenmerken(f, s, e, ctx) {
    const node = uitdrukking(f, s, e);
    if (node.soort === "functie") return new Set();
    const w = waarden(node, ctx);
    if (w.length) return new Set(w.map((x) => `waarde:${x.waarde}`));
    const plekken = [];
    // De $ van ${ in een sjabloon is geen naam.
    for (const [, naam] of f.m.slice(node.s, node.e).replace(/\$\{/g, " {").matchAll(NAAM_OF_LID)) {
        if (JS_WOORDEN.has(naam)) continue;
        const plek = herkomst(f, naam, ctx);
        if (!plek) return new Set();
        plekken.push(plek);
    }
    return new Set([`tekst:${f.src.slice(node.s, node.e).replace(/\s+/g, "")}|${plekken.join(",")}`]);
}

/** Het scherm van een knop: X in `X << 16`, ook via een constante, of een knop-id als getal. */
function schermKenmerken(f, s, e, ctx, gezien = new Set()) {
    const uit = new Set();
    const node = uitdrukking(f, s, e);
    if (node.soort === "functie") return uit;
    if (node.soort === "getal") return new Set([`waarde:${node.waarde >>> 16}`]);
    if (node.soort === "naam") {
        for (const n of ontleed(node, ctx, gezien)) for (const k of schermKenmerken(n.f, n.s, n.e, ctx, gezien)) uit.add(k);
        return uit;
    }
    const m = f.m.slice(node.s, node.e);
    for (const hit of m.matchAll(/([A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*|\d+)\s*<<\s*16(?![\w$])/g)) {
        if (/^\d+$/.test(hit[1])) uit.add(`waarde:${Number(hit[1])}`);
        else for (const k of kenmerken(f, node.s + hit.index, node.s + hit.index + hit[1].length, ctx)) uit.add(k);
    }
    return uit;
}

/** De elementen van een doel: de items als het een lijst is (ook via een constante of een spreiding), anders het doel zelf. */
function elementen(f, a, b, ctx) {
    const node = uitdrukking(f, a, b);
    const lijsten = ontleed(node, ctx).filter((n) => n.soort === "lijst");
    if (!lijsten.length) return [node];
    return lijsten.flatMap((n) => n.items).flatMap((it) => (it.soort === "spreid" ? elementen(it.f, it.binnen.s, it.binnen.e, ctx) : [it]));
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

/**
 * Per bestand: de namen van zijn functies en constanten die de guard of het register vragen, zelf of via
 * een andere zo'n naam die het bestand kent.
 */
function guardNamen(code, ctx) {
    const gs = new Map(code.map((f) => [f.rel, new Set()]));
    for (const f of code) {
        for (const [naam, defs] of f.constanten) {
            if (defs.some((d) => waarden(uitdrukking(d.f, d.s, d.e), ctx).some((w) => GUARD_VRAGEN.includes(w.waarde)))) gs.get(f.rel).add(naam);
        }
    }
    let groei = true;
    while (groei) {
        groei = false;
        for (const f of code) {
            const eigen = gs.get(f.rel);
            for (const fn of f.functies) {
                if (eigen.has(fn.naam) || !vraagtGuard(f, fn.s, fn.e, gs, ctx)) continue;
                eigen.add(fn.naam);
                groei = true;
            }
        }
    }
    return gs;
}

/** Is naam (uit module spec van f) daar een guard-naam? */
function guardIn(f, spec, naam, gs, ctx) {
    const doel = ctx.vind(f, spec);
    const t = doel && ctx.perRel.get(doel);
    return Boolean(t && gs.get(doel)?.has(lokaleNaam(t, naam, ctx)));
}

/**
 * Vraagt de code tussen s en e de guard of het register: met de tekst zelf, met een eigen guard-naam,
 * met een geïmporteerde, of met een lid van een geïmporteerde module (Gate.mayEnter). Een lid van iets
 * anders (bank.open) telt niet, ook niet als het bestand zelf een bewaakte open heeft.
 */
function vraagtGuard(f, s, e, gs, ctx) {
    const stuk = f.src.slice(s, e);
    for (const vraag of GUARD_VRAGEN) {
        for (let k = stuk.indexOf(vraag); k >= 1; k = stuk.indexOf(vraag, k + 1)) {
            // Alleen een echte tekst telt: in commentaar is ook het aanhalingsteken weggemaskeerd.
            if (`"'\``.includes(f.m[s + k - 1])) return true;
        }
    }
    const eigen = gs.get(f.rel) ?? new Set();
    for (const [, naam, lid] of f.m.slice(s, e).matchAll(NAAM_OF_LID)) {
        if (lid !== undefined && f.aliassen.has(naam)) {
            if (guardIn(f, f.aliassen.get(naam), lid, gs, ctx)) return true;
            continue;
        }
        if (eigen.has(naam)) return true;
        const imp = f.imports.get(naam);
        if (imp && guardIn(f, imp.spec, imp.naam, gs, ctx)) return true;
    }
    return false;
}

/**
 * De ingangen die een bestand noemt, elk met haar soort, de kenmerken van haar doel en haar optie (klein
 * geschreven; null: elke optie). Alleen een object met kind, een doel en een key telt.
 */
function ingangenVan(f, ctx) {
    const uit = [];
    for (const hit of f.m.matchAll(/(?<![\w$.])kind\s*:/g)) {
        const s = hit.index + hit[0].length;
        const w = waarden(uitdrukking(f, s, eindVanUitdrukking(f.m, s)), ctx);
        const soort = w.length === 1 ? w[0].waarde : null;
        if (!VELD[soort]) continue;
        const open = omhullend(f.m, hit.index);
        if (open < 0) continue;
        const velden = new Map(eigenschappen(f, open, ctx).filter((p) => p.naam !== ONLEESBAAR).map((p) => [p.naam, p.waarde]));
        const doel = velden.get(VELD[soort]);
        if (!doel || !velden.has("key")) continue;
        let optie = null;
        if (velden.has("option")) {
            const o = waarden(uitdrukking(f, ...velden.get("option")), ctx);
            optie = o.length === 1 && typeof o[0].waarde === "string" ? o[0].waarde.toLowerCase() : ONLEESBAAR;
        }
        uit.push({ soort, kenmerken: kenmerken(f, ...doel, ctx), optie });
    }
    return uit;
}

/** Alle bestanden die start laden via relatieve requires en imports, start zelf inbegrepen. */
function sluiting(start, ctx) {
    const gezien = new Map(start.map((f) => [f.rel, f]));
    const rij = [...start];
    while (rij.length) {
        const f = rij.pop();
        for (const spec of f.specs) {
            const doel = ctx.vind(f, spec);
            if (!doel || gezien.has(doel)) continue;
            gezien.set(doel, ctx.perRel.get(doel));
            rij.push(ctx.perRel.get(doel));
        }
    }
    return [...gezien.values()];
}

/**
 * De bestanden waarvan de ingangen een map dekken: de map zelf, de mappen erboven (behalve de bovenste),
 * de mappen eronder, en wat die bestanden via require laden. Niet een map ernaast.
 */
function zicht(groep, ctx) {
    const start = ctx.code.filter(
        (f) => f.groep === groep || (groep !== "" && inMap(f.groep, groep)) || (f.groep !== "" && inMap(groep, f.groep)),
    );
    return sluiting(start, ctx);
}

/** De opties van een object met afhandelingen, klein geschreven; een spreiding wordt gevolgd. */
function optieNamen(n, ctx, gezien) {
    const uit = [];
    for (const p of eigenschappen(n.f, n.s, ctx)) {
        if (p.vorm === "spreid") {
            const bron = ontleed(uitdrukking(n.f, ...p.waarde), ctx, gezien).filter((x) => x.soort === "object");
            if (!bron.length) uit.push(ONLEESBAAR);
            for (const b of bron) uit.push(...optieNamen(b, ctx, gezien));
        } else uit.push(p.naam === ONLEESBAAR ? ONLEESBAAR : p.naam.toLowerCase());
    }
    return uit;
}

/** De opties die een haak afhandelt, of [null] als ze niet te lezen zijn: dan moet een ingang elke optie dekken. */
function opties(f, def, args, ctx) {
    if (def.acties === undefined || !args[def.acties]) return [null];
    const objecten = ontleed(uitdrukking(f, ...args[def.acties]), ctx).filter((n) => n.soort === "object");
    const namen = objecten.flatMap((n) => optieNamen(n, ctx, new Set()));
    return namen.length ? [...new Set(namen)] : [null];
}

function heeftMarkering(f, lijn) {
    if (MARKERING.test(f.regels[lijn - 1])) return true;
    for (let j = lijn - 2; j >= 0 && f.regels[j].trim().startsWith("//"); j--) {
        if (MARKERING.test(f.regels[j])) return true;
    }
    return false;
}

const beschrijfOptie = (o) => (o === null ? "elke optie" : o === ONLEESBAAR ? "een optie die de controle niet kan lezen" : `de optie '${o}'`);

/** Dekken de ingangen die het bestand ziet deze haak? Geeft ook de opties die geen ingang hebben. */
function gedekt(f, def, args, ctx, ing) {
    if (!def.soort || !def.doel.length) return { ok: false, missen: [] };
    const lijst = ing[def.soort];
    const nodig = opties(f, def, args, ctx);
    const kenmerk = def.soort === "screen" ? schermKenmerken : kenmerken;
    const missen = new Set();
    const dekt = (en, o) => en.optie === null || (o !== null && o !== ONLEESBAAR && en.optie === o);
    const doelGedekt = ([a, b]) =>
        elementen(f, a, b, ctx).every((el) => {
            const k = kenmerk(el.f, el.s, el.e, ctx);
            const passend = lijst.filter((en) => [...en.kenmerken].some((x) => k.has(x)));
            if (!passend.length) return false;
            const open = nodig.filter((o) => !passend.some((en) => dekt(en, o)));
            open.forEach((o) => missen.add(beschrijfOptie(o)));
            return !open.length;
        });
    const doelen = def.doel.map((i) => args[i]).filter(Boolean);
    if (!doelen.length) return { ok: false, missen: [] };
    const ok = def.eenVan ? doelen.some(doelGedekt) : doelen.every(doelGedekt);
    return { ok, missen: [...missen] };
}

function regel2(f, ctx, gs, ing, fouten, tel) {
    for (const hit of f.m.matchAll(HAAK)) {
        const haak = hit[1];
        const def = HAKEN[haak];
        const open = hit.index + hit[0].length - 1;
        const dicht = sluit(f.m, open);
        const lijn = f.lijn(hit.index + hit[0].indexOf(haak));
        tel.haken++;
        if (heeftMarkering(f, lijn) || vraagtGuard(f, open, dicht, gs, ctx)) continue;
        const args = delen(f.m, open + 1, dicht);
        const { ok, missen } = gedekt(f, def, args, ctx, ing);
        if (ok) continue;
        const eerste = args[0] && uitdrukking(f, ...args[0]);
        const doel = eerste && eerste.soort !== "functie" ? f.src.slice(eerste.s, eerste.e).replace(/\s+/g, " ").slice(0, 60) : "...";
        const zonder = missen.length ? ` (geen ingang voor ${opsom(missen)})` : "";
        const ingang = def.naamVorm
            ? `Een ingang noemt een naam, geen id: gebruik ${def.naamVorm}(name, ...) en noem die naam als ingang (kind "${def.soort}", met key) in ascendia:entrances, vraag `
            : def.soort && def.doel.length
              ? `Noem het doel met elke optie als ingang (kind "${def.soort}", met key) in ascendia:entrances, vraag `
              : "Vraag ";
        fouten.push({
            regel: 2,
            plek: `${f.rel}:${lijn}`,
            wat:
                `${haak}(${doel}) sluit een interactie aan zonder guard${zonder}. ${ingang}ascendia:guard in de afhandeling, ` +
                "of zet direct erboven // ascendia-open: <reden> als ze bewust voor iedereen open is.",
        });
    }
}

// ---------------------------------------------------------------- regel 3 en 4: sleutels in code

/** Elke tekst in de vorm van een sleutel op een sleutelplek, met de plek waar hij staat. */
function sleutelplekken(f, ctx) {
    const uit = [];
    const neem = (node) => {
        for (const w of waarden(node, ctx, new Set(), true)) if (typeof w.waarde === "string" && SLEUTELVORM.test(w.waarde)) uit.push(w);
    };
    const na = (re) => {
        for (const hit of f.m.matchAll(re)) {
            const s = hit.index + hit[0].length;
            neem(uitdrukking(f, s, eindVanUitdrukking(f.m, s)));
        }
    };
    na(/(?<![\w$.])key\s*:(?!:)/g);
    na(/\.\s*key\s*=(?![=>])/g);
    for (const hit of f.m.matchAll(/(?<=[{,]\s*)key(?=\s*[,}])/g)) neem({ f, s: hit.index, e: hit.index + 3, soort: "naam", ketting: ["key"] });
    for (const hit of f.m.matchAll(/\.\s*keys\s*\.\s*push\s*\(/g)) {
        const open = hit.index + hit[0].length - 1;
        for (const [a, b] of delen(f.m, open + 1, sluit(f.m, open))) neem(uitdrukking(f, a, b));
    }
    for (const [naam, defs] of f.constanten) {
        if (SLEUTELCONSTANTE.test(naam)) for (const d of defs) neem(uitdrukking(d.f, d.s, d.e));
    }
    return uit;
}

/**
 * De mappen (onder plugins/ascendia/) waaruit een test code laadt: van elk bestand dat een tekst met
 * plugins/ascendia/<pad> noemt (een map: elk bestand eronder), en van wat die bestanden via require laden.
 */
function geladenMappen(f, basis, ctx) {
    const mappen = new Set();
    const geladen = [];
    for (const t of tekstenIn(f, 0, f.m.length)) {
        for (const hit of t.waarde.matchAll(/plugins\/ascendia\/([\w.-]+(?:\/[\w.-]+)*)/g)) {
            const rest = path.posix.normalize(hit[1]);
            const pad = `${PLUGINS}/${rest}`;
            const bestand = vindPad(ctx.perRel, pad);
            if (bestand) {
                geladen.push(ctx.perRel.get(bestand));
                continue;
            }
            const abs = path.join(basis, pad);
            if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
                geladen.push(...ctx.code.filter((c) => c.rel.startsWith(`${pad}/`)));
                continue;
            }
            const map = /\.[^/]*$/.test(rest) ? path.posix.dirname(rest) : rest;
            mappen.add(map === "." ? "" : map);
        }
    }
    for (const g of sluiting(geladen, ctx)) mappen.add(g.groep);
    return mappen;
}

/**
 * Per sleutel: de mappen waarvan een test code laadt, met een titel die zegt dat er geweigerd wordt, en
 * die de sleutel noemt. De test noemt een sleutel letterlijk, of via een naam die hij zelf declareert of
 * importeert.
 */
function getestSleutels(basis, ctx) {
    const uit = new Map();
    for (const rel of bestanden(basis, TESTS, TEST_NAAM)) {
        const f = leesCode(basis, rel, false);
        const mappen = geladenMappen(f, basis, ctx);
        if (!mappen.size) continue;
        for (const hit of f.m.matchAll(/(?<![\w$.])(?:test|it)\s*\(/g)) {
            const open = hit.index + hit[0].length - 1;
            const dicht = sluit(f.m, open);
            const args = delen(f.m, open + 1, dicht);
            if (!args.length || !WEIGERT.test(f.src.slice(...args[0]))) continue;
            const lichaam = { f, s: args[0][1], e: dicht, soort: "anders" };
            for (const w of waarden(lichaam, ctx, new Set(), true)) {
                if (!uit.has(w.waarde)) uit.set(w.waarde, new Set());
                for (const map of mappen) uit.get(w.waarde).add(map);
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
    const perRel = new Map(code.map((f) => [f.rel, f]));
    const ctx = { code, perRel, vind: maakVind(perRel) };
    const gs = guardNamen(code, ctx);
    const ingangenPer = new Map(code.map((f) => [f.rel, ingangenVan(f, ctx)]));
    const groepen = new Map();
    for (const f of code) groepen.set(f.groep, [...(groepen.get(f.groep) ?? []), f]);

    for (const [groep, deel] of groepen) {
        if (inMap(groep, KERN)) continue;
        const ing = Object.fromEntries(Object.keys(VELD).map((soort) => [soort, []]));
        for (const z of zicht(groep, ctx)) for (const i of ingangenPer.get(z.rel)) ing[i.soort].push(i);
        for (const f of deel) regel2(f, ctx, gs, ing, fouten, tel);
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
            if (!ontwerp.ids.has(w.waarde) && !(inMap(w.f.groep, DEV) && dev.has(w.waarde))) {
                const waarom = dev.has(w.waarde)
                    ? `komt uit de dev-data en mag alleen in ${PLUGINS}/${DEV}/. `
                    : "staat niet in unlocks.json (sleutels en kleine sloten). ";
                fouten.push({
                    regel: 4,
                    plek,
                    wat: `sleutel "${w.waarde}" ${waarom}Gebruik een sleutel uit de ontwerpdata, of stel een nieuwe voor in de speckaart.`,
                });
                continue;
            }
            const bewezen = getest.get(w.waarde)?.has(w.f.groep) ?? false;
            if (bewezen || gemeld.has(`${w.waarde} ${w.f.groep}`)) continue;
            gemeld.add(`${w.waarde} ${w.f.groep}`);
            fouten.push({
                regel: 3,
                plek,
                wat:
                    `sleutel "${w.waarde}" heeft geen test die bewijst dat de ingang van ${mapVan(w.f.groep)} zonder sleutel weigert. ` +
                    `Schrijf in ${TESTS}/ascendia-<onderdeel>.test.cjs een test met refuse, sealed, closed of locked in de titel, ` +
                    `die deze sleutel noemt en een bestand uit ${mapVan(w.f.groep)} laadt (zelf, of via een require van het bestand dat de test laadt).`,
            });
        }
    }

    const volgorde = (p) => p.plek.replace(/:(\d+)$/, (_, n) => `:${n.padStart(6, "0")}`);
    fouten.sort((a, b) => volgorde(a).localeCompare(volgorde(b)) || a.regel - b.regel);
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
    const gevonden = new Map(fout.map((f) => [sleutel(f), f]));
    const gewenst = new Set(verwacht.map(sleutel));
    for (const v of verwacht) {
        const f = gevonden.get(sleutel(v));
        if (!f) problemen.push(`gemist: regel ${v.regel} op ${v.plek}`);
        else if (v.bevat && !f.wat.includes(v.bevat)) problemen.push(`de melding op ${v.plek} zegt niet "${v.bevat}": ${f.wat}`);
    }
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
