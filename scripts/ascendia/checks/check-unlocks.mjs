#!/usr/bin/env node
// check-unlocks: elk slot loopt via het register (roadmap.md › De harde regels, 9).
// Vier regels; elke melding noemt bestand, regel en wat er moet gebeuren.
//   1. Elke sleutel in de ontwerpdata heeft naam, naam_en en beschrijving; elk klein slot naam,
//      naam_en, tekst en tekst_en.
//   2. Elke interactie die code onder server/plugins/ascendia/ aansluit (een haak uit HAKEN), heeft voor
//      elke optie die ze afhandelt een guard: de afhandeling van die optie vraagt ascendia:guard of
//      ascendia:has-unlock (zelf, of via een functie die dat doet), of een ingang met een sleutel noemt
//      het doel met die optie. Een ingang telt alleen als dezelfde plugin haar noemt in een luisteraar
//      op ascendia:entrances: de .plugin.js die het bestand laadt, met alles wat die via require laadt.
//      Anders staat er op de regel zelf of in het commentaar direct erboven `// ascendia-open: <reden>`.
//      De map core/ slaat deze regel over: dat is het slot zelf (de guards hangen aan dezelfde haken), en
//      ::asc is alleen voor eigenaren en nooit op productie.
//   3. Elke sleutel die code gebruikt, heeft een test in server/tests/ascendia-*.test.cjs die niet
//      overgeslagen wordt (skip, todo), met refuse, sealed, closed of locked in de titel (niet ontkend,
//      zoals 'not refused'), die de sleutel noemt (letterlijk, of via een naam die op die plek in de test
//      geldt) en die een bestand laadt uit de map van de plek waar de code de sleutel gebruikt: zelf, of
//      via een require van een bestand dat de test laadt.
//   4. Code noemt geen sleutel die niet in de ontwerpdata staat (sleutels en kleine sloten). Code in
//      dev/ mag ook een sleutel noemen uit een JSON-bestand onder dev/ met een lijst "sleutels".
// Hoe de controle code leest, zonder haar uit te voeren:
//   - Een naam volgt ze zoals JavaScript: naar de declaratie die op die plek geldt, de binnenste (een
//     constante, een functie, een import). Een parameter, of een andere naam die ze niet kan volgen, wijst
//     niets aan. `a.b` volgt ze alleen via een object-literal of een geïmporteerde module.
//   - Een doel herkent ze aan zijn waarden ("Vexa's lair", ook uit een sjabloon als `${BOSS} lair` of een
//     keuze a ? b : c), niet aan de naam van een constante. Elke waarde van een doel heeft een ingang
//     nodig; een ingang met meer dan één mogelijke waarde dekt niets.
//   - Een sleutel 'gebruiken' is een tekst in de vorm van een sleutel (zoals raid.skyhold) op een
//     sleutelplek: na `key:` (ook `{ key }`), in `.key = ...`, in `.keys.push(...)`, in een constante
//     waarvan de naam op KEY of KEYS eindigt, of als argument voor een parameter key (of ...Key, ...KEY)
//     van een functie die ze kan volgen; ook in een object, een lijst of een keuze. Zo is een teller als
//     boss.vexa geen sleutel, en een `key:` van TSPS zonder punt ook niet.
//   Wat ze niet kan herleiden, telt niet als bewaakt: een haak op een object- of NPC-id (gebruik de vorm
//   met de naam), onButton (gebruik onInterfaceActionButton) en ingangen die met .map(...) uit een lijst
//   gebouwd worden (schrijf ze los uit). Of de afhandeling het antwoord van de guard ook gebruikt, ziet ze
//   niet.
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
const CODE = /\.(js|cjs|mjs)$/i;
/** Wat TSPS als plugin laadt (PluginManager.discoverPluginFiles; hoofdletters tellen niet). */
const PLUGIN = /\.plugin\.js$/i;
const JSON_BESTAND = /\.json$/i;
/** De map onder server/plugins/ascendia/ die regel 2 overslaat: het slot zelf. */
const KERN = "core";
/** De map waarvan de code ook sleutels uit haar eigen dev-data mag noemen. */
const DEV = "dev";
const WEIGERT = /\b(refus\w*|sealed|closed|locked)\b/gi;
/**
 * Wat vóór een woord als 'refused' staat en het ontkent: not, never, cannot of ...n't (tot twee woorden
 * ervoor: 'should not have been refused'), without (tot één woord: 'without being refused'), of direct no
 * of no longer ('no refusal').
 */
const ONTKEND = /(?:(?:\bnot|\bnever|\bcannot|n't)\s+(?:[\w-]+\s+){0,2}|\bwithout\s+(?:[\w-]+\s+)?|\bno(?:\s+longer)?\s+)$/i;
const SLEUTELVORM = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const SLEUTELCONSTANTE = /(^|_)KEYS?$/;
const SLEUTELPARAMETER = /^key$|Key$|KEY$/;
const GUARD_VRAGEN = ["ascendia:guard", "ascendia:has-unlock"];
const INGANGEN = "ascendia:entrances";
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
 * zien (een klik op een item op de grond; core/README.md › Guards), de haken op een id, want een ingang
 * noemt een naam (`naamVorm` is dan de haak die een naam neemt), en onButton, want die krijgt alleen het
 * knopnummer en niet het scherm (NetworkBuilder.ts: buttonId is de childId; `advies`). Alleen de haken
 * onCan... staan er niet in: die zeggen ja of nee, ze hangen geen inhoud aan een klik.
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
    onAnyNpcInteraction: { soort: "npc", doel: [], acties: 0 },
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
    onButton: {
        soort: "screen",
        doel: [],
        advies:
            "onButton krijgt alleen het knopnummer en niet het scherm, dus geen ingang dekt haar: gebruik " +
            'onInterfaceActionButton((SCHERM << 16) | knop, ...) en noem het scherm als ingang (kind "screen", met key) ' +
            "in ascendia:entrances van elke plugin die dit bestand laadt",
    },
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
/** Een naam of een ketting a.b.c die niet na een punt staat, ook als ze aangeroepen wordt. */
const KETTING_ALLE = /(?<![\w$])(?<!\.\s*)([A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*)(?![\w$])/g;
/** Een aanroep van een naam of een ketting: a(...) of a.b(...). */
const AANROEP = /(?<![\w$])(?<!\.\s*)([A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*)\s*\(/g;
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

const PAREN = new Map();

/**
 * De haakjes van een gemaskeerde tekst, één keer geteld: per openend haakje waar het sluit, en per plek
 * het binnenste haakje waarbinnen ze staat (op een sluitend haakje: het haakje dat het sluit).
 */
function paren(m) {
    let p = PAREN.get(m);
    if (p) return p;
    p = { sluit: new Int32Array(m.length).fill(m.length), binnen: new Int32Array(m.length + 1).fill(-1) };
    const stapel = [];
    for (let i = 0; i < m.length; i++) {
        const c = m[i];
        p.binnen[i] = stapel.length ? stapel[stapel.length - 1] : -1;
        if (c === "(" || c === "[" || c === "{") stapel.push(i);
        else if (c === ")" || c === "]" || c === "}") {
            const o = stapel.pop();
            if (o !== undefined) p.sluit[o] = i;
        }
    }
    PAREN.set(m, p);
    return p;
}

/** De plek van het haakje dat sluit wat op i opent. */
function sluit(m, i) {
    if ("([{".includes(m[i] ?? "x")) return paren(m).sluit[i];
    let diepte = 0;
    for (let j = i; j < m.length; j++) {
        if ("([{".includes(m[j])) diepte++;
        else if (")]}".includes(m[j]) && --diepte === 0) return j;
    }
    return m.length;
}

/** Het haakje { waarbinnen i direct staat, of -1. */
function omhullend(m, i) {
    const o = paren(m).binnen[i];
    return o >= 0 && m[o] === "{" ? o : -1;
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
        /** naam -> de declaraties met die naam, elk met haar soort en het bereik waarin ze geldt. */
        decls: new Map(),
        /** Alles wat het bestand via require of import laadt. */
        specs: [],
        exportWaarde: null,
        exportToewijzingen: new Map(),
        cache: new Map(),
    };
    zoekDecls(f);
    zoekSpecs(f);
    zoekExports(f);
    return f;
}

/** Het bereik waarin een declaratie op i geldt: het blok eromheen, of de for-lus waarvan ze de kop is. */
function bereikVan(f, i) {
    const { m } = f;
    const p = paren(m);
    const o = p.binnen[i];
    if (o >= 0 && m[o] === "(" && /\bfor(?:\s+await)?\s*$/.test(m.slice(Math.max(0, o - 14), o))) {
        const b = volgende(m, p.sluit[o] + 1);
        return [o, m[b] === "{" ? p.sluit[b] + 1 : eindVanUitdrukking(m, b)];
    }
    let b = o;
    while (b >= 0 && m[b] !== "{") b = p.binnen[b];
    return b < 0 ? [0, m.length] : [b, p.sluit[b] + 1];
}

/** Is de { op b het lichaam van een functie (niet van if, for, while, switch, catch of een klasse)? */
function isFunctieLichaam(m, b) {
    let j = b - 1;
    while (j >= 0 && /\s/.test(m[j])) j--;
    if (m[j] === ">" && m[j - 1] === "=") return true;
    if (m[j] !== ")") return false;
    let k = paren(m).binnen[j] - 1;
    while (k >= 0 && /\s/.test(m[k])) k--;
    const woord = /([A-Za-z_$][\w$]*)$/.exec(m.slice(Math.max(0, k - 40), k + 1));
    return !woord || !["if", "for", "while", "switch", "catch", "with"].includes(woord[1]);
}

/** Het bereik van een var op i: de functie eromheen, of het hele bestand. */
function functieBereik(f, i) {
    const { m } = f;
    const p = paren(m);
    for (let b = p.binnen[i]; b >= 0; b = p.binnen[b]) if (m[b] === "{" && isFunctieLichaam(m, b)) return [b, p.sluit[b] + 1];
    return [0, m.length];
}

/** De namen die een parameterlijst of een patroon ({ a, b: c }, [d]) bindt, zonder standaardwaarden. */
function bindingNamen(m, a, b) {
    return bindingPlekken(m, a, b).map((x) => x.naam);
}

/** Als bindingNamen, met de plek van elke naam: { naam, pos }. */
function bindingPlekken(m, a, b) {
    let schoon = "";
    let diepte = 0;
    let overslaan = -1;
    for (let j = a; j < b; j++) {
        const c = m[j];
        if ("([{".includes(c)) diepte++;
        else if (")]}".includes(c)) {
            diepte--;
            if (overslaan > diepte) overslaan = -1;
        } else if (c === "," && diepte === overslaan) overslaan = -1;
        else if (c === "=" && overslaan < 0 && !"=>".includes(m[j + 1]) && !"=!<>".includes(m[j - 1])) overslaan = diepte;
        schoon += overslaan >= 0 ? " " : c;
    }
    const uit = [];
    for (const hit of schoon.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$])(?!\s*:)/g)) if (!JS_WOORDEN.has(hit[1])) uit.push({ naam: hit[1], pos: a + hit.index });
    return uit;
}

/** Is de functie op i een declaratie (function x() {} als opdracht), geen uitdrukking? */
function isVerklaring(m, i) {
    let j = i - 1;
    while (j >= 0 && /\s/.test(m[j])) j--;
    if (j < 0) return true;
    if ("=(,:?[!&|+-*/%<>~^".includes(m[j])) return false;
    const woord = /([A-Za-z_$][\w$]*)$/.exec(m.slice(Math.max(0, j - 12), j + 1));
    return !(woord && ["return", "typeof", "void", "new", "await", "yield", "delete", "in", "of", "case"].includes(woord[1]));
}

/**
 * De declaraties van het bestand: const/let/var (een waarde, een module via require, één ding uit een
 * module, of een lid van een andere waarde), function, import, en de parameters van elke functie en
 * elke catch. Elke declaratie geldt in haar bereik (een var in de hele functie); een parameter en wat de
 * controle niet kan lezen (onbekend) wijzen niets aan, maar verbergen wel een naam van buiten. Een let
 * of var zonder waarde, of die later een andere waarde krijgt, is onbekend.
 */
function zoekDecls(f) {
    const { m } = f;
    const p = paren(m);
    const heel = [0, m.length];
    const zet = (naam, d) => {
        if (!f.decls.has(naam)) f.decls.set(naam, []);
        f.decls.get(naam).push({ naam, ...d });
    };
    const requireOp = (r) => {
        const req = /^require\s*\(\s*(["'`])/.exec(m.slice(r, r + 40));
        if (!req) return null;
        const spec = tekstOp(f, r + req[0].length - 1);
        return spec === null ? null : { spec, na: volgende(m, sluit(m, r + req[0].indexOf("(")) + 1) };
    };
    /**
     * naam -> de plekken waar ze een waarde krijgt: a = ..., a += ..., a++, ++a, [a] = ..., ({ a } = ...)
     * en for (a of ...). Bij a = ... ook de nieuwe waarde. De naam in een declaratie (let a = 1, let [a] =
     * ...) staat er ook in, op dezelfde plek als de declaratie; veranderd en latere slaan die over.
     */
    const toewijzingen = new Map();
    const wijs = (naam, pos, waarde = null) => {
        if (!toewijzingen.has(naam)) toewijzingen.set(naam, []);
        toewijzingen.get(naam).push({ pos, waarde });
    };
    for (const hit of m.matchAll(
        /(?<![\w$.])([A-Za-z_$][\w$]*)\s*(\*\*|<<|>>>?|&&|\|\||\?\?|[-+*/%&|^])?=(?![=>])|(?<![\w$.])([A-Za-z_$][\w$]*)\s*(?:\+\+|--)|(?:\+\+|--)\s*([A-Za-z_$][\w$]*)/g,
    )) {
        const naam = hit[1] ?? hit[3] ?? hit[4];
        let waarde = null;
        if (hit[1] !== undefined && hit[2] === undefined) {
            const s = hit.index + hit[0].length;
            waarde = trim(m, s, eindVanUitdrukking(m, s));
        }
        wijs(naam, hit.index + hit[0].indexOf(naam), waarde);
    }
    // Een patroon dat een waarde krijgt: [a, b] = ... of ({ a } = ...). Niet x[i] = ... (een lid).
    for (const hit of m.matchAll(/[[{]/g)) {
        const dicht = p.sluit[hit.index];
        if (!(dicht > hit.index)) continue;
        const na = volgende(m, dicht + 1);
        if (m[na] !== "=" || "=>".includes(m[na + 1])) continue;
        if (hit[0] === "[") {
            let j = hit.index - 1;
            while (j >= 0 && /\s/.test(m[j])) j--;
            if (j >= 0 && /[\w$)\]]/.test(m[j])) continue;
        }
        for (const b of bindingPlekken(m, hit.index + 1, dicht)) wijs(b.naam, b.pos);
    }
    // for (a of ...) en for ([a, b] in ...) zonder const, let of var.
    for (const hit of m.matchAll(/(?<![\w$.])for\s*(?:await\s*)?\(\s*(?=[A-Za-z_$[{])/g)) {
        const s = hit.index + hit[0].length;
        if (/^(?:const|let|var)(?![\w$])/.test(m.slice(s, s + 6))) continue;
        const eind = m[s] === "[" || m[s] === "{" ? p.sluit[s] + 1 : s + /^[A-Za-z_$][\w$]*/.exec(m.slice(s, s + 100))[0].length;
        if (!/^\s*(?:of|in)(?![\w$])/.test(m.slice(eind, eind + 8))) continue;
        for (const b of bindingPlekken(m, s, eind)) wijs(b.naam, b.pos);
    }
    const anders = (naam, pos, [a, b]) => (toewijzingen.get(naam) ?? []).filter((t) => t.pos !== pos && t.pos >= a && t.pos < b);
    const veranderd = (naam, pos, scope) => anders(naam, pos, scope).length > 0;
    /** De waarden die naam later krijgt met naam = ..., in haar bereik. */
    const latere = (naam, pos, scope) => anders(naam, pos, scope).flatMap((t) => (t.waarde ? [t.waarde] : []));

    // Elke declaratie van const, let of var, met alle namen erin: const a = 1, b = 2; let c; for (const d of x).
    for (const hit of m.matchAll(/(?<![\w$.])(const|let|var)(?![\w$])\s*(?=[A-Za-z_$[{])/g)) {
        const scope = hit[1] === "var" ? functieBereik(f, hit.index) : bereikVan(f, hit.index);
        for (let i = hit.index + hit[0].length; ; ) {
            i = volgende(m, i);
            let patroon = null;
            let naam = null;
            let naamEind;
            if (m[i] === "{" || m[i] === "[") {
                patroon = [i, sluit(m, i)];
                naamEind = patroon[1] + 1;
            } else {
                naam = /^[A-Za-z_$][\w$]*/.exec(m.slice(i, i + 100))?.[0];
                if (!naam || JS_WOORDEN.has(naam)) break;
                naamEind = i + naam.length;
            }
            const is = volgende(m, naamEind);
            let eind = is;
            let waarde = null;
            if (m[is] === "=" && !"=>".includes(m[is + 1])) {
                eind = eindVanUitdrukking(m, is + 1);
                waarde = trim(m, is + 1, eind);
            }
            if (naam !== null) {
                const req = waarde && requireOp(waarde[0]);
                // Onbekend, maar met elke waarde die ze krijgt erbij: voor een sleutelplek telt elk daarvan.
                if (!waarde || (hit[1] !== "const" && veranderd(naam, i, scope))) zet(naam, { soort: "onbekend", pos: i, scope, waarden: [...(waarde ? [waarde] : []), ...latere(naam, i, scope)] });
                else if (req) {
                    const lid = /^\.\s*([A-Za-z_$][\w$]*)/.exec(m.slice(req.na, req.na + 80));
                    zet(naam, lid ? { soort: "import", spec: req.spec, lid: lid[1], pos: i, scope } : { soort: "alias", spec: req.spec, pos: i, scope });
                } else zet(naam, { soort: "waarde", s: waarde[0], e: waarde[1], pos: i, scope });
            } else if (m[i] !== "{" || !waarde) {
                for (const n of bindingNamen(m, i, naamEind)) zet(n, { soort: "onbekend", pos: i, scope });
            } else {
                const req = requireOp(waarde[0]);
                const spec = req && req.na >= waarde[1] ? req.spec : null;
                for (const [a, b] of delen(m, patroon[0] + 1, patroon[1])) {
                    const h = /^([A-Za-z_$][\w$]*)\s*(?::\s*([A-Za-z_$][\w$]*))?\s*(?:=[^]*)?$/.exec(m.slice(a, b));
                    if (!h) {
                        for (const n of bindingNamen(m, a, b)) zet(n, { soort: "onbekend", pos: a, scope });
                        continue;
                    }
                    const n = h[2] ?? h[1];
                    // De plek van de naam zelf, zoals toewijzingen haar kent ({ a: n }).
                    const npos = h[2] ? a + h[0].indexOf(h[2], h[1].length) : a;
                    if (hit[1] !== "const" && veranderd(n, npos, scope)) zet(n, { soort: "onbekend", pos: a, scope, waarden: latere(n, npos, scope) });
                    else if (spec !== null) zet(n, { soort: "import", spec, lid: h[1], pos: a, scope });
                    else zet(n, { soort: "lid", bron: waarde, lid: h[1], pos: a, scope });
                }
            }
            if (m[eind] !== ",") break;
            i = eind + 1;
        }
    }
    for (const hit of m.matchAll(/(?<![\w$.])import\s+([^;"'`]*?)\s*from\s*(["'`])/g)) {
        const spec = tekstOp(f, hit.index + hit[0].length - 1);
        if (spec === null) continue;
        const zin = hit[1];
        const geheel = /\*\s*as\s+([A-Za-z_$][\w$]*)/.exec(zin) ?? /^([A-Za-z_$][\w$]*)/.exec(zin);
        if (geheel) zet(geheel[1], { soort: "alias", spec, pos: hit.index, scope: heel });
        const los = /\{([^}]*)\}/.exec(zin);
        if (!los) continue;
        for (const deel of los[1].split(",")) {
            const h = /^\s*([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*$/.exec(deel);
            if (h) zet(h[2] ?? h[1], { soort: "import", spec, lid: h[1], pos: hit.index, scope: heel });
        }
    }

    const parameters = (open, eind) => {
        for (const naam of bindingNamen(m, open + 1, sluit(m, open))) zet(naam, { soort: "param", pos: open, scope: [open, eind] });
    };
    for (const hit of m.matchAll(/(?<![\w$.])(?:async\s+)?function\b\s*\*?\s*([A-Za-z_$][\w$]*)?\s*\(/g)) {
        const open = hit.index + hit[0].length - 1;
        const b = volgende(m, sluit(m, open) + 1);
        if (m[b] !== "{") continue;
        const eind = sluit(m, b) + 1;
        parameters(open, eind);
        if (hit[1] && isVerklaring(m, hit.index)) zet(hit[1], { soort: "functie", s: hit.index, e: eind, pos: hit.index, scope: bereikVan(f, hit.index) });
    }
    // Een methode: naam(...) { ... } in een object of een klasse.
    for (const hit of m.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
        if (GEEN_FUNCTIE.has(hit[1]) || JS_WOORDEN.has(hit[1])) continue;
        if (/\bfunction\s*\*?\s*$/.test(m.slice(Math.max(0, hit.index - 12), hit.index))) continue;
        const open = hit.index + hit[0].length - 1;
        const b = volgende(m, sluit(m, open) + 1);
        if (m[b] === "{") parameters(open, sluit(m, b) + 1);
    }
    for (const hit of m.matchAll(/=>/g)) {
        let k = hit.index - 1;
        while (k >= 0 && /\s/.test(m[k])) k--;
        let start;
        let lijst;
        if (m[k] === ")") {
            start = p.binnen[k];
            if (start < 0) continue;
            lijst = [start + 1, k];
        } else {
            const w = /([A-Za-z_$][\w$]*)$/.exec(m.slice(Math.max(0, k - 80), k + 1));
            if (!w) continue;
            start = k + 1 - w[1].length;
            lijst = [start, k + 1];
        }
        const b = volgende(m, hit.index + 2);
        const eind = m[b] === "{" ? sluit(m, b) + 1 : eindVanUitdrukking(m, b);
        for (const naam of bindingNamen(m, ...lijst)) zet(naam, { soort: "param", pos: start, scope: [start, eind] });
    }
    for (const hit of m.matchAll(/(?<![\w$.])catch\s*\(/g)) {
        const open = hit.index + hit[0].length - 1;
        const b = volgende(m, sluit(m, open) + 1);
        const eind = m[b] === "{" ? sluit(m, b) + 1 : sluit(m, open) + 1;
        for (const naam of bindingNamen(m, open + 1, sluit(m, open))) zet(naam, { soort: "onbekend", pos: open, scope: [open, eind] });
    }
}

/** De declaraties die voor naam gelden op plek pos: de binnenste. Met pos null: die van het hele bestand. */
function kies(f, naam, pos) {
    const ds = f.decls.get(naam);
    if (!ds) return [];
    let beste = null;
    for (const d of ds) {
        const [a, b] = d.scope;
        const geldt = pos === null ? a === 0 && b === f.m.length : a <= pos && pos < b;
        if (geldt && (!beste || b - a < beste[1] - beste[0])) beste = d.scope;
    }
    return beste ? ds.filter((d) => d.scope[0] === beste[0] && d.scope[1] === beste[1]) : [];
}

/** De tekst tussen het aanhalingsteken op q en het volgende, of null. */
function tekstOp(f, q) {
    const k = f.m.indexOf(f.m[q], q + 1);
    return k < 0 ? null : f.src.slice(q + 1, k);
}

/** Alles wat het bestand laadt: require(...), import(...) en import ... from. */
function zoekSpecs(f) {
    for (const hit of f.m.matchAll(/(?<![\w$.])(?:require\s*\(|import\s*\(|from|import)\s*(["'`])/g)) {
        const spec = tekstOp(f, hit.index + hit[0].length - 1);
        if (spec !== null) f.specs.push(spec);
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

/** De twee takken van een keuze a ? b : c tussen s en e, of null. ?. en ?? zijn geen keuze. */
function keuzeIn(f, s, e) {
    const { m } = f;
    let diepte = 0;
    let vraag = -1;
    let open = 0;
    for (let j = s; j < e; j++) {
        const c = m[j];
        if ("([{".includes(c)) diepte++;
        else if (")]}".includes(c)) diepte--;
        else if (diepte === 0 && c === "?") {
            if (m[j + 1] === "." || m[j + 1] === "?" || m[j - 1] === "?") continue;
            if (vraag < 0) vraag = j;
            else open++;
        } else if (diepte === 0 && c === ":" && vraag >= 0) {
            if (open === 0) return [[vraag + 1, j], [j + 1, e]];
            open--;
        }
    }
    return null;
}

/** Wat er tussen s en e staat: een tekst, sjabloon, getal, naam, lijst, object, functie, keuze, of iets anders. */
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
    const keuze = keuzeIn(f, s, e);
    if (keuze) return { ...basis, soort: "keuze", ja: uitdrukking(f, ...keuze[0]), nee: uitdrukking(f, ...keuze[1]) };
    return { ...basis, soort: "anders" };
}

/** De parameters van de functie die op s begint, op hun plek: hun naam, of null voor een patroon. */
function paramsVan(f, s) {
    const { m } = f;
    let i = volgende(m, s);
    const woord = () => /^[A-Za-z_$][\w$]*/.exec(m.slice(i, i + 80))?.[0] ?? null;
    for (let w = woord(); w && ["async", "get", "set", "static", "function"].includes(w); w = woord()) {
        const na = volgende(m, i + w.length);
        if (m[na] === "(" || m.startsWith("=>", na)) break;
        i = na;
    }
    if (m[i] === "*") i = volgende(m, i + 1);
    if (m[i] !== "(") {
        const w = woord();
        if (!w) return [];
        const na = volgende(m, i + w.length);
        if (m.startsWith("=>", na)) return [w];
        if (m[na] !== "(") return [];
        i = na;
    }
    return delen(m, i + 1, sluit(m, i)).map(([a, b]) => /^(?:\.\.\.\s*)?([A-Za-z_$][\w$]*)\s*(?:=[^]*)?$/.exec(m.slice(a, b))?.[1] ?? null);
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
 * De uitdrukkingen waar een naam of ketting op uitkomt, gevolgd zoals JavaScript dat doet: de declaratie
 * die op die plek geldt, een import, een eigenschap van een object-literal of van een module. Wat niet te
 * volgen is (een parameter, een aanroep), geeft niets.
 */
function ontleed(node, ctx, gezien = new Set(), ruim = false) {
    if (node.soort !== "naam") return [node];
    const [kop, ...rest] = node.ketting;
    let nu = beginVan(node.f, kop, node.s, ctx, gezien, ruim);
    for (const naam of rest) nu = nu.flatMap((n) => lidVan(n, naam, ctx, gezien));
    return nu;
}

/** Waar naam op plek pos op uitkomt. Ruim (zie waarden): ook elke waarde die een let of var krijgt. */
function beginVan(f, naam, pos, ctx, gezien, ruim = false) {
    return kies(f, naam, pos).flatMap((d) => {
        if (d.soort === "alias") {
            const doel = ctx.vind(f, d.spec);
            return doel ? [{ f, s: 0, e: 0, soort: "module", doel }] : [];
        }
        if (d.soort === "import") {
            const doel = ctx.vind(f, d.spec);
            return doel ? exportVan(ctx, doel, d.lid, gezien) : [];
        }
        if (d.soort === "functie") return [{ f, s: d.s, e: d.e, soort: "functie" }];
        const opties = ruim && d.soort === "onbekend" ? (d.waarden ?? []) : null;
        if (d.soort !== "waarde" && d.soort !== "lid" && !opties?.length) return [];
        const plek = `${f.rel}:${d.pos}:${naam}`;
        if (gezien.has(plek)) return [];
        gezien.add(plek);
        if (opties) return opties.flatMap(([s, e]) => ontleed(uitdrukking(f, s, e), ctx, gezien, ruim));
        if (d.soort === "waarde") return ontleed(uitdrukking(f, d.s, d.e), ctx, gezien);
        return ontleed(uitdrukking(f, ...d.bron), ctx, gezien).flatMap((n) => lidVan(n, d.lid, ctx, gezien));
    });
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
    return beginVan(t, naam, null, ctx, gezien);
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

/**
 * Waar de naam die op plek pos van f staat gedeclareerd is (dezelfde plek voor elk bestand dat haar
 * importeert), of null voor een parameter en wat de controle niet kan volgen.
 */
function herkomst(f, naam, pos, ctx, diep = 0) {
    if (diep > 8) return null;
    const d = kies(f, naam, pos)[0];
    if (!d) return null;
    const volg = (doel, lid, anders) => {
        const t = doel && ctx.perRel.get(doel);
        return (t && herkomst(t, lokaleNaam(t, lid, ctx), null, ctx, diep + 1)) ?? anders;
    };
    switch (d.soort) {
        case "alias":
            return `module:${ctx.vind(f, d.spec) ?? d.spec}`;
        case "import": {
            const doel = ctx.vind(f, d.spec);
            return volg(doel, d.lid, `import:${doel ?? d.spec}#${d.lid}`);
        }
        case "lid": {
            const bron = ontleed(uitdrukking(f, ...d.bron), ctx);
            if (bron.length === 1 && bron[0].soort === "module") return volg(bron[0].doel, d.lid, `import:${bron[0].doel}#${d.lid}`);
            return `${f.rel}:${d.pos}`;
        }
        case "waarde":
        case "functie":
            return `${f.rel}:${d.pos}`;
        default:
            return null;
    }
}

/**
 * De teksten en getallen waar een uitdrukking op uitkomt, elk met de plek waar ze staan. Een sjabloon
 * wordt ingevuld als elk ${} één waarde heeft; een keuze geeft de waarden van beide takken, als die er
 * allebei zijn. `ruim` (voor sleutelplekken en de lichamen van tests) kijkt ook in objecten, aanroepen
 * en keuzes: elke tekst erin en elke naam of ketting die te volgen is.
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
            return ontleed(node, ctx, gezien, ruim).flatMap((n) => waarden(n, ctx, gezien, ruim));
        case "functie":
        case "module":
            return [];
        case "keuze": {
            const ja = waarden(node.ja, ctx, new Set(gezien), ruim);
            const nee = waarden(node.nee, ctx, new Set(gezien), ruim);
            if (ja.length && nee.length) return [...ja, ...nee];
            break;
        }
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
        if (ketting.length === 1 && isSleutelInObject(f, i, hit[1].length)) continue;
        uit.push(...waarden({ f, s: i, e: i + hit[1].length, soort: "naam", ketting }, ctx, gezien, true));
    }
    return uit;
}

/** Staat de naam op i als sleutel in een object ({ a: ... }), en is ze dus geen verwijzing? */
function isSleutelInObject(f, i, lengte) {
    let j = i - 1;
    while (j >= 0 && /\s/.test(f.m[j])) j--;
    return (f.m[j] === "{" || f.m[j] === ",") && f.m[volgende(f.m, i + lengte)] === ":";
}

/**
 * De namen en kettingen tussen s en e die naar iets verwijzen, ook als ze aangeroepen worden. Niet: de
 * sleutel van een eigenschap (a: ...) en de naam van een methode die hier gemaakt wordt (a() {}).
 */
function kettingen(f, s, e) {
    const uit = [];
    // De $ van ${ in een sjabloon is geen naam.
    for (const hit of f.m.slice(s, e).replace(/\$\{/g, " {").matchAll(KETTING_ALLE)) {
        const ketting = hit[1].split(".").map((deel) => deel.trim());
        if (JS_WOORDEN.has(ketting[0])) continue;
        const i = s + hit.index;
        if (ketting.length === 1) {
            if (isSleutelInObject(f, i, hit[1].length)) continue;
            const na = volgende(f.m, i + hit[1].length);
            if (f.m[na] === "(" && f.m[volgende(f.m, sluit(f.m, na) + 1)] === "{") continue;
        }
        uit.push({ f, s: i, e: i + hit[1].length, soort: "naam", ketting });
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
 * gedeclareerd is (dus niet die van een ander bestand of een andere functie met dezelfde naam). Staat er
 * een naam in die niets aanwijst (een parameter, ook in een sjabloon), dan wijst het doel niets aan.
 */
function kenmerken(f, s, e, ctx) {
    const node = uitdrukking(f, s, e);
    if (node.soort === "functie") return new Set();
    const w = waarden(node, ctx);
    if (w.length) return new Set(w.map((x) => `waarde:${x.waarde}`));
    const plekken = [];
    // De $ van ${ in een sjabloon is geen naam.
    for (const hit of f.m.slice(node.s, node.e).replace(/\$\{/g, " {").matchAll(NAAM_OF_LID)) {
        if (JS_WOORDEN.has(hit[1])) continue;
        const plek = herkomst(f, hit[1], node.s + hit.index, ctx);
        if (!plek) return new Set();
        plekken.push(plek);
    }
    const tekst =
        node.soort === "sjabloon"
            ? node.stukken.map((st) => (typeof st === "string" ? st : `\${${f.src.slice(...st).replace(/\s+/g, "")}}`)).join("")
            : f.src.slice(node.s, node.e).replace(/\s+/g, " ").trim();
    return new Set([`tekst:${tekst}|${plekken.join(",")}`]);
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
 * Vraagt de code tussen s en e de guard of het register? Met de tekst zelf, of met een naam of ketting die
 * uitkomt op die tekst of op een functie die hem vraagt (zelf, of via weer een andere). Een naam volgt ze
 * naar de declaratie die op die plek geldt: bank.open is de open van bank, niet een open van het bestand.
 */
function vraagtGuard(f, s, e, ctx) {
    const stuk = f.src.slice(s, e);
    for (const vraag of GUARD_VRAGEN) {
        for (let k = stuk.indexOf(vraag); k >= 1; k = stuk.indexOf(vraag, k + 1)) {
            // Alleen een echte tekst telt: in commentaar is ook het aanhalingsteken weggemaskeerd.
            if (`"'\``.includes(f.m[s + k - 1])) return true;
        }
    }
    for (const n of kettingen(f, s, e)) {
        for (const x of ontleed(n, ctx)) {
            if (x.soort === "tekst" && GUARD_VRAGEN.includes(x.waarde)) return true;
            if (x.soort === "functie" && isGuard(x, ctx)) return true;
        }
    }
    return false;
}

/** Vraagt deze functie de guard of het register? Eén keer per functie; een kring telt als nee. */
function isGuard(node, ctx) {
    const sleutel = `guard:${node.s}:${node.e}`;
    if (node.f.cache.has(sleutel)) return node.f.cache.get(sleutel);
    node.f.cache.set(sleutel, false);
    const ja = vraagtGuard(node.f, node.s, node.e, ctx);
    node.f.cache.set(sleutel, ja);
    return ja;
}

/**
 * De ingangen die een bestand noemt, elk met haar plek, soort, de kenmerken van haar doel en haar optie
 * (klein geschreven; null: elke optie). Alleen een object met kind, een doel en een key telt.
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
        uit.push({ f, idx: hit.index, soort, kenmerken: kenmerken(f, ...doel, ctx), optie });
    }
    return uit;
}

/**
 * De stukken code die een afhandeling bereikt: zijzelf (een functie, object of lijst), en wat de namen
 * erin aanwijzen, steeds verder. Een ingang telt als ze in zo'n stuk staat.
 */
function bereikt(start, ctx) {
    const rij = [start];
    const gezien = new Set();
    const uit = [];
    while (rij.length && gezien.size < 2000) {
        const n = rij.shift();
        if (n.soort === "naam") {
            rij.push(...ontleed(n, ctx));
            continue;
        }
        if (["module", "tekst", "getal"].includes(n.soort)) continue;
        const sleutel = `${n.f.rel}:${n.s}:${n.e}`;
        if (gezien.has(sleutel)) continue;
        gezien.add(sleutel);
        uit.push(n);
        rij.push(...kettingen(n.f, n.s, n.e));
    }
    return uit;
}

/**
 * Per bestand met een luisteraar op ascendia:entrances: de ingangen die die luisteraar noemt. Een ingang
 * die niemand in ascendia:entrances noemt, kent het register niet en dekt dus niets.
 */
function registraties(ctx, ingangen) {
    const perBestand = new Map();
    for (const en of ingangen) perBestand.set(en.f.rel, [...(perBestand.get(en.f.rel) ?? []), en]);
    const perBron = new Map();
    for (const f of ctx.code) {
        for (const hit of f.m.matchAll(/\.\s*onCustomEvent\s*\(/g)) {
            const open = hit.index + hit[0].length - 1;
            const args = delen(f.m, open + 1, sluit(f.m, open));
            if (args.length < 2) continue;
            // Alleen een luisteraar die zeker op ascendia:entrances luistert; een keuze (a ? b : c) niet.
            const vraag = waarden(uitdrukking(f, ...args[0]), ctx);
            if (vraag.length !== 1 || vraag[0].waarde !== INGANGEN) continue;
            if (!perBron.has(f.rel)) perBron.set(f.rel, new Set());
            for (const r of bereikt(uitdrukking(f, ...args[1]), ctx)) {
                for (const en of perBestand.get(r.f.rel) ?? []) if (en.idx >= r.s && en.idx < r.e) perBron.get(f.rel).add(en);
            }
        }
    }
    return perBron;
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
 * Per bestand: de plugins waarin het draait, elk als de bestanden van die plugin. Een plugin is een
 * .plugin.js met alles wat die (via require) laadt; een bestand dat geen plugin laadt, is met wat het zelf
 * laadt een plugin op zich. Alleen ingangen uit de eigen plugin dekken een haak, en laden twee plugins
 * hetzelfde bestand, dan moet elk van beide de ingang noemen: elke plugin kan in de wereld-configuratie
 * uitstaan.
 */
function eenheden(ctx) {
    const plugins = ctx.code.filter((f) => PLUGIN.test(f.rel)).map((p) => new Set(sluiting([p], ctx).map((x) => x.rel)));
    return (f) => {
        const uit = plugins.filter((s) => s.has(f.rel));
        return uit.length ? uit : [new Set(sluiting([f], ctx).map((x) => x.rel))];
    };
}

/**
 * De opties die een haak afhandelt, elk met het stuk code dat haar afhandelt, of null als ze niet te
 * lezen zijn. Een spreiding wordt gevolgd; een die niet te volgen is (`...acties(api)`), kan elke optie
 * zijn, en een guard erin zegt dus niet dat elke optie hem vraagt.
 */
function optieDelen(f, def, args, ctx) {
    if (def.acties === undefined || !args[def.acties]) return null;
    const objecten = ontleed(uitdrukking(f, ...args[def.acties]), ctx).filter((n) => n.soort === "object");
    const uit = objecten.flatMap((n) => optiesVan(n, ctx, new Set()));
    return uit.length ? uit : null;
}

function optiesVan(n, ctx, gezien) {
    const uit = [];
    for (const p of eigenschappen(n.f, n.s, ctx)) {
        if (p.vorm === "spreid") {
            const bron = ontleed(uitdrukking(n.f, ...p.waarde), ctx, gezien).filter((x) => x.soort === "object");
            if (!bron.length) uit.push({ naam: ONLEESBAAR, spreid: true, f: n.f, bereik: p.waarde });
            for (const b of bron) uit.push(...optiesVan(b, ctx, gezien));
        } else uit.push({ naam: p.naam === ONLEESBAAR ? ONLEESBAAR : p.naam.toLowerCase(), f: n.f, bereik: p.waarde });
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

const beschrijfOptie = (o) => (o === ONLEESBAAR ? "een optie die de controle niet kan lezen" : `de optie '${o}'`);

/**
 * Dekken de ingangen van de plugin deze haak, voor de opties in nodig (null: elke optie)? Elke waarde van
 * elk element van het doel heeft een ingang nodig; een ingang met meer dan één mogelijke waarde dekt
 * niets. Geeft ook de opties die geen ingang hebben.
 */
function gedekt(f, def, args, nodig, ctx, ing) {
    const missen = new Set();
    const doelen = def.soort ? def.doel.map((i) => args[i]).filter(Boolean) : [];
    if (!doelen.length) return { ok: false, missen: new Set(nodig) };
    const lijst = ing.filter((en) => en.soort === def.soort && en.kenmerken.size === 1);
    const kenmerk = def.soort === "screen" ? schermKenmerken : kenmerken;
    const dekt = (en, o) => en.optie === null || (o !== null && o !== ONLEESBAAR && en.optie === o);
    const doelGedekt = ([a, b]) => {
        let ok = true;
        for (const el of elementen(f, a, b, ctx)) {
            const k = kenmerk(el.f, el.s, el.e, ctx);
            if (!k.size) {
                nodig.forEach((o) => missen.add(o));
                ok = false;
            }
            for (const x of k) {
                const passend = lijst.filter((en) => en.kenmerken.has(x));
                for (const o of nodig) {
                    if (passend.some((en) => dekt(en, o))) continue;
                    missen.add(o);
                    ok = false;
                }
            }
        }
        return ok;
    };
    const ok = def.eenVan ? doelen.some(doelGedekt) : doelen.every(doelGedekt);
    return { ok, missen };
}

/**
 * Regel 2 voor elke haak in f. `ingangen` heeft per plugin die f laadt de ingangen van die plugin: elke
 * plugin moet de haak dekken, want elke kan alleen aan staan.
 */
function regel2(f, ctx, ingangen, fouten, tel) {
    for (const hit of f.m.matchAll(HAAK)) {
        const haak = hit[1];
        const def = HAKEN[haak];
        const open = hit.index + hit[0].length - 1;
        const dicht = sluit(f.m, open);
        const lijn = f.lijn(hit.index + hit[0].indexOf(haak));
        tel.haken++;
        if (heeftMarkering(f, lijn)) continue;
        const args = delen(f.m, open + 1, dicht);
        // Elke optie die de guard niet zelf vraagt, heeft een ingang nodig. Staan de opties er maar zijn
        // ze niet te lezen (een aanroep, een parameter), dan zegt een guard erin niet dat elke optie hem
        // vraagt: dan moet een ingang elke optie dekken. Een haak met één afhandeling vraagt hem zelf.
        let nodig;
        const lijst = optieDelen(f, def, args, ctx);
        if (lijst) {
            nodig = [...new Set(lijst.filter((o) => o.spreid || !vraagtGuard(o.f, ...o.bereik, ctx)).map((o) => o.naam))];
            if (!nodig.length) continue;
        } else if (def.acties !== undefined && args[def.acties]) {
            nodig = [ONLEESBAAR];
        } else {
            if (vraagtGuard(f, open, dicht, ctx)) continue;
            nodig = [null];
        }
        const uitslagen = ingangen.map((ing) => gedekt(f, def, args, nodig, ctx, ing));
        if (uitslagen.every((u) => u.ok)) continue;
        const missen = new Set(uitslagen.flatMap((u) => (u.ok ? [] : [...u.missen])));
        const eerste = args[0] && uitdrukking(f, ...args[0]);
        const doel = eerste && eerste.soort !== "functie" ? f.src.slice(eerste.s, eerste.e).replace(/\s+/g, " ").slice(0, 60) : "...";
        const genoemd = [...missen].filter((o) => o !== null);
        const zonder = genoemd.length ? ` (geen ingang en geen guard voor ${opsom(genoemd.map(beschrijfOptie))})` : "";
        const raad = def.naamVorm
            ? `Een ingang noemt een naam, geen id: gebruik ${def.naamVorm}(name, ...) en noem die naam als ingang (kind "${def.soort}", met key) in ascendia:entrances van elke plugin die dit bestand laadt, vraag `
            : def.advies
              ? `${def.advies}, vraag `
              : def.soort && def.doel.length
                ? `Noem het doel met elke optie als ingang (kind "${def.soort}", met key) in ascendia:entrances van elke plugin die dit bestand laadt, vraag `
                : "Vraag ";
        fouten.push({
            regel: 2,
            plek: `${f.rel}:${lijn}`,
            wat:
                `${haak}(${doel}) sluit een interactie aan zonder guard${zonder}. ${raad}ascendia:guard in de afhandeling, ` +
                "of zet direct erboven // ascendia-open: <reden> als ze bewust voor iedereen open is.",
        });
    }
}

// ---------------------------------------------------------------- regel 3 en 4: sleutels in code

/**
 * Elke tekst in de vorm van een sleutel op een sleutelplek: { w: de tekst, met de plek waar hij staat,
 * p: de sleutelplek }. Een tekst uit een ander bestand (een import) hoort bij de plek die hem gebruikt.
 */
function sleutelplekken(f, ctx) {
    const uit = [];
    const neem = (node, idx) => {
        for (const w of waarden(node, ctx, new Set(), true)) if (typeof w.waarde === "string" && SLEUTELVORM.test(w.waarde)) uit.push({ w, p: { f, idx } });
    };
    const na = (re) => {
        for (const hit of f.m.matchAll(re)) {
            const s = volgende(f.m, hit.index + hit[0].length);
            neem(uitdrukking(f, s, eindVanUitdrukking(f.m, s)), s);
        }
    };
    na(/(?<![\w$.])key\s*:(?!:)/g);
    na(/\.\s*key\s*=(?![=>])/g);
    for (const hit of f.m.matchAll(/(?<=[{,]\s*)key(?=\s*[,}])/g)) neem({ f, s: hit.index, e: hit.index + 3, soort: "naam", ketting: ["key"] }, hit.index);
    for (const hit of f.m.matchAll(/\.\s*keys\s*\.\s*push\s*\(/g)) {
        const open = hit.index + hit[0].length - 1;
        for (const [a, b] of delen(f.m, open + 1, sluit(f.m, open))) neem(uitdrukking(f, a, b), a);
    }
    for (const [naam, ds] of f.decls) {
        if (!SLEUTELCONSTANTE.test(naam)) continue;
        for (const d of ds) {
            if (d.soort === "waarde") neem(uitdrukking(f, d.s, d.e), d.s);
            // Een let of var: elke waarde die ze krijgt, ook later.
            else if (d.soort === "onbekend") for (const [s, e] of d.waarden ?? []) neem(uitdrukking(f, s, e), s);
        }
    }
    // Een argument voor een parameter key (of ...Key, ...KEY) van een functie die de controle kan volgen.
    for (const hit of f.m.matchAll(AANROEP)) {
        const ketting = hit[1].split(".").map((deel) => deel.trim());
        if (JS_WOORDEN.has(ketting[0]) || GEEN_FUNCTIE.has(ketting[0])) continue;
        const open = hit.index + hit[0].length - 1;
        const dicht = sluit(f.m, open);
        // De naam van een functie of methode die hier gemaakt wordt, is geen aanroep.
        if (f.m[volgende(f.m, dicht + 1)] === "{") continue;
        const functies = ontleed({ f, s: hit.index, e: hit.index + hit[1].length, soort: "naam", ketting }, ctx).filter((n) => n.soort === "functie");
        if (!functies.length) continue;
        const args = delen(f.m, open + 1, dicht);
        for (const fn of functies) {
            paramsVan(fn.f, fn.s).forEach((p, i) => {
                if (p && SLEUTELPARAMETER.test(p) && args[i]) neem(uitdrukking(f, ...args[i]), args[i][0]);
            });
        }
    }
    return uit;
}

/**
 * De mappen (onder plugins/ascendia/) waaruit een test code laadt: van elk codebestand dat een tekst met
 * plugins/ascendia/<pad> noemt (zoals require het vindt: met of zonder extensie, of index.js van een map),
 * en van wat die bestanden via require laden. Een tekst die een map of iets anders noemt, laadt niets.
 */
function geladenMappen(f, ctx) {
    const geladen = [];
    for (const t of tekstenIn(f, 0, f.m.length)) {
        for (const hit of t.waarde.matchAll(/plugins\/ascendia\/([\w.-]+(?:\/[\w.-]+)*)/g)) {
            const bestand = vindPad(ctx.perRel, `${PLUGINS}/${path.posix.normalize(hit[1])}`);
            if (bestand) geladen.push(ctx.perRel.get(bestand));
        }
    }
    return new Set(sluiting(geladen, ctx).map((g) => g.groep));
}

/** Zegt de titel dat er geweigerd wordt, en niet dat het niet zo is ('is not refused')? */
function zegtWeigering(titel) {
    for (const hit of titel.matchAll(WEIGERT)) if (!ONTKEND.test(titel.slice(0, hit.index))) return true;
    return false;
}

/**
 * Slaat dit argument van een test of suite haar over? Ja als het (ook via een naam) een object met skip
 * of todo is dat niet letterlijk false is, of als het opties zijn die de controle niet kan lezen. Het
 * laatste argument is de functie van de test; alleen een object daar telt.
 */
function slaatOver(f, [a, b], laatste, ctx) {
    const n = uitdrukking(f, a, b);
    if (n.soort === "functie") return false;
    const bron = ontleed(n, ctx);
    const uit = (x) =>
        x.soort === "object" &&
        eigenschappen(x.f, x.s, ctx).some((p) => (p.naam === "skip" || p.naam === "todo") && !(p.vorm === "waarde" && x.f.m.slice(...p.waarde).trim() === "false"));
    if (bron.some(uit)) return true;
    return !laatste && !bron.some((x) => x.soort === "object" || x.soort === "functie");
}

/** De stukken van een test die niet draaien: test.skip, describe.todo en dergelijke, en wat slaatOver zegt. */
function overgeslagen(f, ctx) {
    const uit = [];
    for (const hit of f.m.matchAll(/(?<![\w$.])(describe|suite|test|it)\s*(?:\.\s*([A-Za-z_$][\w$]*)\s*)?\(/g)) {
        const open = hit.index + hit[0].length - 1;
        const dicht = sluit(f.m, open);
        const args = delen(f.m, open + 1, dicht);
        const weg = hit[2] === "skip" || hit[2] === "todo" || args.slice(1).some((arg, i) => slaatOver(f, arg, i === args.length - 2, ctx));
        if (weg) uit.push([open, dicht]);
    }
    return uit;
}

/**
 * Per sleutel: de mappen waarvan een test code laadt, met een titel die zegt dat er geweigerd wordt, en
 * die de sleutel noemt. De test noemt een sleutel letterlijk, of via een naam die op die plek geldt.
 */
function getestSleutels(basis, ctx) {
    const uit = new Map();
    for (const rel of bestanden(basis, TESTS, TEST_NAAM)) {
        const f = leesCode(basis, rel, false);
        const mappen = geladenMappen(f, ctx);
        if (!mappen.size) continue;
        const uitgezet = overgeslagen(f, ctx);
        for (const hit of f.m.matchAll(/(?<![\w$.])(?:test|it)\s*\(/g)) {
            const open = hit.index + hit[0].length - 1;
            if (uitgezet.some(([a, b]) => a <= open && open <= b)) continue;
            const dicht = sluit(f.m, open);
            const args = delen(f.m, open + 1, dicht);
            if (!args.length || !zegtWeigering(f.src.slice(...args[0]))) continue;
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
    const perBron = registraties(ctx, code.flatMap((f) => ingangenVan(f, ctx)));
    const eenheid = eenheden(ctx);

    for (const f of code) {
        if (inMap(f.groep, KERN)) continue;
        // Per plugin die f laadt haar ingangen; plugins met dezelfde ingangen één keer.
        const perPlugin = new Map();
        for (const u of eenheid(f)) {
            const ing = new Set();
            for (const r of u) for (const en of perBron.get(r) ?? []) ing.add(en);
            const lijst = [...ing];
            perPlugin.set(lijst.map((en) => `${en.f.rel}:${en.idx}`).sort().join("|"), lijst);
        }
        regel2(f, ctx, [...perPlugin.values()], fouten, tel);
    }

    if (ontwerp) {
        const dev = devSleutels(basis);
        const getest = getestSleutels(basis, ctx);
        const plekken = code.flatMap((f) => sleutelplekken(f, ctx)).sort((a, b) => a.p.f.rel.localeCompare(b.p.f.rel) || a.p.idx - b.p.idx);
        const gemeld = new Set();
        const eerst = (k) => !gemeld.has(k) && Boolean(gemeld.add(k));
        tel.sleutels = new Set(plekken.map(({ p }) => `${p.f.rel}:${p.idx}`)).size;
        for (const { w, p } of plekken) {
            const plek = `${p.f.rel}:${p.f.lijn(p.idx)}`;
            if (!ontwerp.ids.has(w.waarde) && !(dev.has(w.waarde) && inMap(p.f.groep, DEV))) {
                if (dev.has(w.waarde)) {
                    if (!eerst(`dev ${plek} ${w.waarde}`)) continue;
                    fouten.push({
                        regel: 4,
                        plek,
                        wat: `sleutel "${w.waarde}" komt uit de dev-data en mag alleen in ${PLUGINS}/${DEV}/. Gebruik een sleutel uit de ontwerpdata, of stel een nieuwe voor in de speckaart.`,
                    });
                } else if (eerst(`tekst ${w.f.rel}:${w.idx}`)) {
                    fouten.push({
                        regel: 4,
                        plek: `${w.f.rel}:${w.f.lijn(w.idx)}`,
                        wat: `sleutel "${w.waarde}" staat niet in unlocks.json (sleutels en kleine sloten). Gebruik een sleutel uit de ontwerpdata, of stel een nieuwe voor in de speckaart.`,
                    });
                }
                continue;
            }
            const bewezen = getest.get(w.waarde)?.has(p.f.groep) ?? false;
            if (bewezen || !eerst(`${w.waarde} ${p.f.groep}`)) continue;
            fouten.push({
                regel: 3,
                plek,
                wat:
                    `sleutel "${w.waarde}" heeft geen test die bewijst dat de ingang van ${mapVan(p.f.groep)} zonder sleutel weigert. ` +
                    `Schrijf in ${TESTS}/ascendia-<onderdeel>.test.cjs een test met refuse, sealed, closed of locked in de titel, ` +
                    `die deze sleutel noemt en een bestand uit ${mapVan(p.f.groep)} laadt (zelf, of via een require van het bestand dat de test laadt).`,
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
