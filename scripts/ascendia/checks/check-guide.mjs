#!/usr/bin/env node
// check-guide: de gidsdata klopt (roadmap.md › De harde regels, 11): vaste ids, vier tot zes stappen,
// geen geluk op een Climb. Vier regels; elke melding noemt bestand, regel en wat er moet gebeuren.
//   1. Vaste ids. Geen id twee keer: een Ascension-nummer, een stap-id (de stappen van de Climbs, de
//      kleine sloten en de stappen in code delen één rij ids, zoals in de stap-motor), een sleutel-id (de
//      sleutels en de kleine sloten samen), een tegel-id, een Trail-id. Elke stap van een Climb heeft een
//      id. En geen stap-id (ook van een klein slot) of tegel-id die op main stond, is verdwenen: spelers
//      bewaren een gehaalde stap onder zijn id (ascendia-steps:met).
//   2. Een Climb heeft vier tot zes stappen (design.md › De tien Ascensions; dat getal staat niet in de
//      ontwerpdata) en geen staptype met geluk: de types onder verboden_op_climb in ascensions.json.
//   3. Een tegel heeft een description (wat het is) en een reward (wat het oplevert) als tekst die niet
//      leeg is, en een destination (waar de gids de speler heen brengt) als plek met x en y. Een getal,
//      ja/nee of lijst is geen tekst; een tekst, getal, ja/nee of lijst is geen plek. Een naam of
//      berekening als waarde kan de controle niet nagaan; die telt als aanwezig.
//   4. Elke sleutel in unlocks.json hoort bij precies één Ascension: de Ascension die hem in opent noemt
//      en het nummer bij ascension zijn dezelfde. opent noemt alleen sleutels, één keer. Een klein slot
//      hoort bij geen Ascension zelf: het heeft een ouder, en die keten van ouders komt uit bij een sleutel.
// Wat de controle leest, zonder iets uit te voeren:
//   - server/plugins/ascendia/data/design/ascensions.json en unlocks.json;
//   - alle andere .js, .cjs, .mjs en .json onder server/plugins/ascendia/. Tegels, Trails en stappen staan
//     in code (guide/README.md). Ze herkent ze aan hun vorm, als object met een vaste tekst als id:
//       tegel  een object met id en key of alwaysOpen;
//       Trail  een object met id, ascension en steps;
//       stap   een object met id en een type uit de staptypes van ascensions.json.
//   - dezelfde bestanden op main, via git: op het punt waar deze branch van main afsplitste (git
//     merge-base), zodat een branch die achterloopt geen vals alarm geeft. In CI is dat main zelf.
// Wat ze niet ziet: een tegel, Trail of stap waarvan de id geen vaste tekst is, of die een functie of
// .map(...) bouwt (de gids stopt de start dan nog wel). Wordt een id die op main letterlijk stond zo'n
// berekende id, dan meldt ze hem als verdwenen. Een tegel die velden samenvoegt met ... ziet ze, maar de
// velden uit dat stuk niet: schrijf description, reward en destination letterlijk uit. Ze ziet wel elk
// object met een vaste id en een key als tegel, en met een type als flag of counter als stap, ook als
// het iets anders is. Of een Trail-id of een sleutel verdwijnt, valt buiten deze controle.
// De zelftest leest de voorbeelden uit de mappen en ook via echte git, in een tijdelijke repository.
//   node scripts/ascendia/checks/check-guide.mjs             controleer de repository
//   node scripts/ascendia/checks/check-guide.mjs --zelftest  bewijs dat de controle werkt op fixtures/check-guide
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { git, hoofdRef, readJson, repoRoot } from "../../../.claude/hooks/policy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot(here);

const PLUGINS = "server/plugins/ascendia";
const DESIGN = `${PLUGINS}/data/design`;
const ASCENSIONS = `${DESIGN}/ascensions.json`;
const UNLOCKS = `${DESIGN}/unlocks.json`;
const CODE = /\.(js|cjs|mjs)$/i;
const DATA = /\.json$/i;
// design.md › De tien Ascensions: "Elke Ascension heeft een Climb van vier tot zes stappen."
const MIN_STAPPEN = 4;
const MAX_STAPPEN = 6;
const TEGEL_VELDEN = ["description", "reward", "destination"];
/** Waarden die zeker geen tekst of geen plek zijn; een naam of een berekening kan de controle niet weten. */
const GEEN_TEKST = new Set(["getal", "ja-nee", "lijst", "object"]);
const GEEN_PLEK = new Set(["tekst", "getal", "ja-nee", "lijst"]);
const WAT_VELD = {
    description: "een description (wat het is, voor de speler)",
    reward: "een reward (wat het oplevert)",
    destination: "een destination ({ x, y, level }: waar de gids de speler heen brengt)",
};
const WOORDEN_VOOR_REGEX = new Set("return typeof case do else in of void yield await delete throw new instanceof".split(" "));

const isTekst = (v) => typeof v === "string" && v.trim().length > 0;
const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const opsomming = (lijst) => (lijst.length < 2 ? lijst.join("") : `${lijst.slice(0, -1).join(", ")} en ${lijst[lijst.length - 1]}`);

// ---------------------------------------------------------------------------------------------------
// JSON met regelnummers: elk object en elke lijst onthoudt op welke regel het begint, en een object ook
// de regel van elke naam, een lijst die van elk element.

function leesJson(tekst) {
    let i = 0;
    let regel = 1;
    const plekken = new WeakMap();
    const fout = (wat) => {
        throw Object.assign(new Error(`regel ${regel}: ${wat}`), { regel, wat });
    };
    function wit() {
        while (i < tekst.length) {
            const c = tekst[i];
            if (c === "\n") regel++;
            else if (c !== " " && c !== "\t" && c !== "\r" && c !== "﻿") return;
            i++;
        }
    }
    function tekstWaarde() {
        const begin = i++;
        while (i < tekst.length && tekst[i] !== '"') {
            if (tekst[i] === "\n") fout("een tekst loopt door over het einde van de regel");
            i += tekst[i] === "\\" ? 2 : 1;
        }
        if (i >= tekst.length) fout("een tekst sluit niet");
        try {
            return JSON.parse(tekst.slice(begin, ++i));
        } catch {
            return fout("een tekst is ongeldig: een \\ met een verkeerd teken erna, of een tab in de tekst");
        }
    }
    function object() {
        const obj = {};
        const plek = { regel, sleutels: new Map() };
        plekken.set(obj, plek);
        i++;
        wit();
        if (tekst[i] === "}") return i++, obj;
        for (;;) {
            wit();
            if (tekst[i] !== '"') fout("verwacht een naam tussen aanhalingstekens");
            const r = regel;
            const naam = tekstWaarde();
            wit();
            if (tekst[i++] !== ":") fout("verwacht ':'");
            Object.defineProperty(obj, naam, { value: waarde(), enumerable: true, writable: true, configurable: true });
            plek.sleutels.set(naam, r);
            wit();
            const c = tekst[i++];
            if (c === "}") return obj;
            if (c !== ",") fout("verwacht ',' of '}'");
        }
    }
    function lijst() {
        const arr = [];
        const plek = { regel, items: [] };
        plekken.set(arr, plek);
        i++;
        wit();
        if (tekst[i] === "]") return i++, arr;
        for (;;) {
            wit();
            plek.items.push(regel);
            arr.push(waarde());
            wit();
            const c = tekst[i++];
            if (c === "]") return arr;
            if (c !== ",") fout("verwacht ',' of ']'");
        }
    }
    function waarde() {
        wit();
        const c = tekst[i];
        if (c === "{") return object();
        if (c === "[") return lijst();
        if (c === '"') return tekstWaarde();
        const m = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(tekst.slice(i, i + 64));
        if (!m) fout(`onverwacht ${c === undefined ? "einde" : `teken '${c}'`}`);
        i += m[0].length;
        return JSON.parse(m[0]);
    }
    const v = waarde();
    wit();
    if (i < tekst.length) fout("er staat iets na het einde");
    return { waarde: v, plekken };
}

/** De regel van obj, of van zijn naam sleutel als die er is. */
function regelVan(plekken, obj, sleutel) {
    const p = plekken.get(obj);
    if (!p) return 1;
    return (sleutel && p.sleutels?.get(sleutel)) || p.regel;
}

// ---------------------------------------------------------------------------------------------------
// Code lezen zonder haar uit te voeren: een rij tokens (tekst, sjabloon, regex, getal, naam, teken), dan
// elk { ... } dat een object-literal is, met zijn velden.

function tekstEinde(src, j) {
    const q = src[j++];
    while (j < src.length && src[j] !== q && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
    return j + 1;
}

function commentaarEinde(src, j) {
    if (src[j + 1] === "/") {
        const e = src.indexOf("\n", j);
        return e < 0 ? src.length : e;
    }
    const e = src.indexOf("*/", j + 2);
    return e < 0 ? src.length : e + 2;
}

const ONTSNAPT = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0", "\n": "", "\r": "" };

/** De tekst van een sjabloon vanaf j (na "`", of na de "}" van een ${...}): tot "`" of tot "${". */
function sjabloonDeel(src, j) {
    let tekst = "";
    while (j < src.length) {
        const c = src[j];
        if (c === "\\") {
            tekst += ONTSNAPT[src[j + 1]] ?? src[j + 1] ?? "";
            j += 2;
        } else if (c === "`") {
            return { einde: j + 1, tekst, expressie: false };
        } else if (c === "$" && src[j + 1] === "{") {
            return { einde: j + 2, tekst, expressie: true };
        } else {
            tekst += c;
            j++;
        }
    }
    return { einde: j, tekst, expressie: false };
}

// Code in een ${...} leest de lezer als gewone code, met haar teksten, regexen en objecten. `open` houdt
// per ${...} waarin hij staat bij hoeveel { er nog open zijn: de } bij 0 sluit de expressie, en daarna
// gaat het sjabloon verder.
function tokens(src) {
    const uit = [];
    const open = [];
    const regexMag = () => {
        const t = uit[uit.length - 1];
        if (!t) return true;
        if (t.soort === "naam") return WOORDEN_VOOR_REGEX.has(t.waarde);
        if (t.soort === "sjabloon") return t.opent === true;
        if (t.soort !== "teken") return false;
        return t.waarde !== ")" && t.waarde !== "]" && t.waarde !== "}";
    };
    const sjabloon = (i, begin) => {
        const deel = sjabloonDeel(src, i);
        if (deel.expressie) open.push(0);
        // Een sjabloon zonder ${...} is één token met zijn tekst; anders markeert een token elk stuk.
        uit.push({ soort: "sjabloon", waarde: begin && !deel.expressie ? deel.tekst : null, opent: deel.expressie, begin: i - 1 });
        return deel.einde;
    };
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (c === " " || c === "\t" || c === "\n" || c === "\r") {
            i++;
        } else if (c === "/" && (src[i + 1] === "/" || src[i + 1] === "*")) {
            i = commentaarEinde(src, i);
        } else if (c === '"' || c === "'") {
            const e = tekstEinde(src, i);
            const ruw = src.slice(i + 1, e - 1);
            uit.push({ soort: "tekst", waarde: ruw.replace(/\\([\s\S])/g, (_, x) => ONTSNAPT[x] ?? x), begin: i });
            i = e;
        } else if (c === "`") {
            i = sjabloon(i + 1, true);
        } else if (c === "}" && open.length && open[open.length - 1] === 0) {
            open.pop();
            i = sjabloon(i + 1, false);
        } else if (c === "/" && regexMag()) {
            let j = i + 1;
            let klasse = false;
            while (j < src.length && src[j] !== "\n" && (klasse || src[j] !== "/")) {
                if (src[j] === "\\") j++;
                else if (src[j] === "[") klasse = true;
                else if (src[j] === "]") klasse = false;
                j++;
            }
            j++;
            while (j < src.length && /[a-z]/i.test(src[j])) j++;
            uit.push({ soort: "regex", waarde: null, begin: i });
            i = j;
        } else if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
            const m = /^[0-9.]*[\w.]*/.exec(src.slice(i));
            uit.push({ soort: "getal", waarde: m[0], begin: i });
            i += m[0].length || 1;
        } else if (/[A-Za-z_$]/.test(c)) {
            const m = /^[\w$]+/.exec(src.slice(i));
            uit.push({ soort: "naam", waarde: m[0], begin: i });
            i += m[0].length;
        } else if (c === "." && src[i + 1] === "." && src[i + 2] === ".") {
            uit.push({ soort: "teken", waarde: "...", begin: i });
            i += 3;
        } else {
            if (open.length && c === "{") open[open.length - 1]++;
            if (open.length && c === "}") open[open.length - 1]--;
            uit.push({ soort: "teken", waarde: c, begin: i });
            i++;
        }
    }
    return uit;
}

const isTeken = (t, w) => Boolean(t) && t.soort === "teken" && t.waarde === w;
const OPENERS = new Set(["{", "(", "["]);
const SLUITERS = new Set(["}", ")", "]"]);

/** Bij elk openend haakje de plek van het haakje dat het sluit. */
function paren(toks) {
    const paar = new Map();
    const stapel = [];
    toks.forEach((t, i) => {
        if (t.soort !== "teken") return;
        if (OPENERS.has(t.waarde)) stapel.push(i);
        else if (SLUITERS.has(t.waarde) && stapel.length) paar.set(stapel.pop(), i);
    });
    return paar;
}

/** De waarde van een veld: tokens a tot b. */
function waardeUitCode(toks, paar, a, b) {
    if (b - a === 1) {
        const t = toks[a];
        if (t.soort === "tekst" || (t.soort === "sjabloon" && t.waarde !== null)) return { soort: "tekst", tekst: t.waarde };
        if (t.soort === "naam" && (t.waarde === "null" || t.waarde === "undefined")) return { soort: "leeg" };
        if (t.soort === "naam" && (t.waarde === "true" || t.waarde === "false")) return { soort: "ja-nee" };
        return { soort: t.soort === "getal" ? "getal" : "anders" };
    }
    if (isTeken(toks[a], "{") && paar.get(a) === b - 1) {
        const object = objectUitCode(toks, paar, a);
        if (object) return { soort: "object", object };
    }
    if (isTeken(toks[a], "[") && paar.get(a) === b - 1) return { soort: "lijst" };
    return { soort: "anders" };
}

/** Het object-literal dat bij toks[a] ("{") begint, of null als het een blok is. */
function objectUitCode(toks, paar, a) {
    const e = paar.get(a);
    if (e === undefined) return null;
    const velden = new Map();
    let samengevoegd = false;
    let j = a + 1;
    while (j < e) {
        let k = j;
        while (k < e && !isTeken(toks[k], ",")) {
            if (isTeken(toks[k], ";")) return null;
            k = toks[k].soort === "teken" && OPENERS.has(toks[k].waarde) && paar.has(k) ? paar.get(k) + 1 : k + 1;
        }
        if (k > j) {
            const t = toks[j];
            const naamTeken = t.soort === "naam" || t.soort === "tekst" || t.soort === "getal";
            if (isTeken(t, "...")) samengevoegd = true;
            else if (naamTeken && isTeken(toks[j + 1], ":") && k > j + 2) {
                velden.set(t.waarde, { begin: t.begin, waarde: waardeUitCode(toks, paar, j + 2, k) });
            } else if (t.soort === "naam" && k === j + 1) {
                velden.set(t.waarde, { begin: t.begin, waarde: { soort: "anders" } });
            } else if (isTeken(t, "[") || isTeken(t, "*") || (naamTeken && isTeken(toks[j + 1], "(")) || (t.soort === "naam" && ["get", "set", "async"].includes(t.waarde))) {
                // een berekende naam of een methode: geen veld van een tegel, Trail of stap
            } else return null;
        }
        j = k + 1;
    }
    return { velden, samengevoegd, begin: toks[a].begin };
}

function regelsVan(src) {
    const starts = [0];
    for (let i = 0; i < src.length; i++) if (src[i] === "\n") starts.push(i + 1);
    return (offset) => {
        let lo = 0;
        let hi = starts.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (starts[mid] <= offset) lo = mid;
            else hi = mid - 1;
        }
        return lo + 1;
    };
}

/** Elk object in een stuk code, met de regel van elk veld. */
function objectenUitCode(src) {
    const toks = tokens(src);
    const paar = paren(toks);
    const regel = regelsVan(src);
    const zet = (obj) => {
        obj.regel = regel(obj.begin);
        for (const veld of obj.velden.values()) {
            veld.regel = regel(veld.begin);
            if (veld.waarde.soort === "object") zet(veld.waarde.object);
        }
        return obj;
    };
    const uit = [];
    toks.forEach((t, i) => {
        if (!isTeken(t, "{")) return;
        const obj = objectUitCode(toks, paar, i);
        if (obj) uit.push(zet(obj));
    });
    return uit;
}

/** Elk object in een JSON-bestand, in dezelfde vorm als uit code. */
function objectenUitJson(tekst) {
    const { waarde, plekken } = leesJson(tekst);
    const uit = [];
    const vorm = (obj) => {
        const velden = new Map();
        for (const [naam, v] of Object.entries(obj)) {
            const regel = regelVan(plekken, obj, naam);
            if (typeof v === "string") velden.set(naam, { regel, waarde: { soort: "tekst", tekst: v } });
            else if (v === null) velden.set(naam, { regel, waarde: { soort: "leeg" } });
            else if (typeof v === "number") velden.set(naam, { regel, waarde: { soort: "getal" } });
            else if (typeof v === "boolean") velden.set(naam, { regel, waarde: { soort: "ja-nee" } });
            else if (Array.isArray(v)) velden.set(naam, { regel, waarde: { soort: "lijst" } });
            else if (isObject(v)) velden.set(naam, { regel, waarde: { soort: "object", object: vorm(v) } });
            else velden.set(naam, { regel, waarde: { soort: "anders" } });
        }
        return { velden, samengevoegd: false, regel: regelVan(plekken, obj) };
    };
    const loop = (v) => {
        if (Array.isArray(v)) v.forEach(loop);
        else if (isObject(v)) {
            uit.push(vorm(v));
            Object.values(v).forEach(loop);
        }
    };
    loop(waarde);
    return uit;
}

// ---------------------------------------------------------------------------------------------------
// Bronnen: de bestanden nu (een map) en op main (git).

function mapBron(basis) {
    return {
        lees(rel) {
            try {
                return fs.readFileSync(path.join(basis, rel), "utf8");
            } catch {
                return null;
            }
        },
        bestanden(prefix) {
            const uit = [];
            const loop = (rel) => {
                let items;
                try {
                    items = fs.readdirSync(path.join(basis, rel), { withFileTypes: true });
                } catch {
                    return;
                }
                for (const e of items) {
                    if (e.name === "node_modules") continue;
                    const sub = `${rel}/${e.name}`;
                    if (e.isDirectory()) loop(sub);
                    else if (e.isFile()) uit.push(sub);
                }
            };
            loop(prefix);
            return uit.sort();
        },
    };
}

function gitBron(basis, ref) {
    const lijst = git(basis, ["ls-tree", "-r", "-z", "--name-only", ref, "--", PLUGINS])
        .split("\0")
        .filter(Boolean)
        .sort();
    const nodig = lijst.filter((f) => CODE.test(f) || DATA.test(f));
    const inhoud = new Map();
    if (nodig.length) {
        const r = spawnSync("git", ["cat-file", "--batch"], {
            cwd: basis,
            input: nodig.map((f) => `${ref}:${f}`).join("\n") + "\n",
            maxBuffer: 256 * 1024 * 1024,
        });
        if (r.status !== 0) throw new Error(`git cat-file faalt: ${(r.stderr || "").toString().trim()}`);
        const buf = r.stdout;
        let p = 0;
        for (const f of nodig) {
            const nl = buf.indexOf(10, p);
            if (nl < 0) break;
            const kop = /^\S+ \S+ (\d+)$/.exec(buf.subarray(p, nl).toString());
            p = nl + 1;
            if (!kop) continue;
            const grootte = Number(kop[1]);
            inhoud.set(f, buf.subarray(p, p + grootte).toString("utf8"));
            p += grootte + 1;
        }
    }
    return {
        lees: (rel) => inhoud.get(rel) ?? null,
        bestanden: (prefix) => lijst.filter((f) => f.startsWith(prefix + "/")),
    };
}

// ---------------------------------------------------------------------------------------------------
// Wat een bron bevat: de ontwerpdata en de tegels, Trails en stappen in code.

function leesOntwerp(bron, rel, verplicht) {
    const tekst = bron.lees(rel);
    if (tekst === null) {
        if (verplicht) throw new Error(`${rel}: het bestand ontbreekt → zet het terug; check-guide leest er de Ascensions en sleutels uit`);
        return null;
    }
    try {
        return leesJson(tekst);
    } catch (e) {
        if (verplicht) throw new Error(`${rel}:${e.regel ?? 1}: geen geldige JSON (${e.wat ?? e.message}) → herstel de JSON op die regel`);
        return null;
    }
}

function verzamel(bron, verplicht, staptypesNu) {
    const ascensions = leesOntwerp(bron, ASCENSIONS, verplicht);
    const unlocks = leesOntwerp(bron, UNLOCKS, verplicht);
    for (const [rel, json] of [[ASCENSIONS, ascensions], [UNLOCKS, unlocks]]) {
        if (verplicht && !isObject(json.waarde)) throw new Error(`${rel}:1: het bestand is geen object → zet de vorm terug, met de lijsten die check-guide leest`);
    }
    const staptypes = new Set(staptypesNu ?? (Array.isArray(ascensions?.waarde?.staptypes) ? ascensions.waarde.staptypes : []));
    const defs = [];
    for (const rel of bron.bestanden(PLUGINS)) {
        if (rel.startsWith(DESIGN + "/") || !(CODE.test(rel) || DATA.test(rel))) continue;
        const tekst = bron.lees(rel);
        if (tekst === null) continue;
        let objecten;
        try {
            objecten = CODE.test(rel) ? objectenUitCode(tekst) : objectenUitJson(tekst);
        } catch {
            continue; // JSON die niet te lezen is: de server stopt daar zelf op
        }
        for (const obj of objecten) {
            const id = obj.velden.get("id");
            if (!id || id.waarde.soort !== "tekst" || !isTekst(id.waarde.tekst)) continue;
            const type = obj.velden.get("type");
            let soort = null;
            if (obj.velden.has("key") || obj.velden.has("alwaysOpen")) soort = "tegel";
            else if (obj.velden.has("steps") && obj.velden.has("ascension")) soort = "trail";
            else if (type?.waarde.soort === "tekst" && staptypes.has(type.waarde.tekst)) soort = "stap";
            if (soort) defs.push({ soort, id: id.waarde.tekst, plek: `${rel}:${id.regel}`, obj });
        }
    }
    return { ascensions, unlocks, staptypes, defs };
}

const lijstVan = (json, veld) => (isObject(json?.waarde) && Array.isArray(json.waarde[veld]) ? json.waarde[veld] : []);

/** De stap-ids (Climbs, kleine sloten, code) en tegel-ids van een bron, elk met zijn plek. */
function idsVan(v) {
    const stappen = [];
    const pA = (obj, sleutel) => `${ASCENSIONS}:${regelVan(v.ascensions.plekken, obj, sleutel)}`;
    const pU = (obj, sleutel) => `${UNLOCKS}:${regelVan(v.unlocks.plekken, obj, sleutel)}`;
    for (const a of lijstVan(v.ascensions, "ascensions")) {
        if (!isObject(a) || !Array.isArray(a.climb)) continue;
        for (const s of a.climb) if (isObject(s) && isTekst(s.id)) stappen.push({ id: s.id, plek: pA(s, "id"), soort: "stap-id" });
    }
    for (const l of lijstVan(v.unlocks, "kleine_sloten")) {
        if (isObject(l) && isTekst(l.id)) stappen.push({ id: l.id, plek: pU(l, "id"), soort: "klein slot" });
    }
    for (const d of v.defs) if (d.soort === "stap") stappen.push({ id: d.id, plek: d.plek, soort: "stap-id" });
    const tegels = v.defs.filter((d) => d.soort === "tegel").map((d) => ({ id: d.id, plek: d.plek, soort: "tegel-id" }));
    return { stappen, tegels };
}

// ---------------------------------------------------------------------------------------------------
// De vier regels.

function controleer(nu, main) {
    const fouten = [];
    const meld = (regel, plek, wat, doe) => fouten.push({ regel, plek, wat, doe });
    const A = nu.ascensions;
    const U = nu.unlocks;
    const pA = (obj, sleutel) => `${ASCENSIONS}:${regelVan(A.plekken, obj, sleutel)}`;
    const pU = (obj, sleutel) => `${UNLOCKS}:${regelVan(U.plekken, obj, sleutel)}`;
    const ascensions = lijstVan(A, "ascensions").filter(isObject);
    const sleutelLijst = lijstVan(U, "sleutels").filter(isObject);
    const slotLijst = lijstVan(U, "kleine_sloten").filter(isObject);
    const ids = idsVan(nu);

    // 1. Vaste ids
    const dubbel = (items, wat, doe, overslaan = () => false) => {
        const eerste = new Map();
        for (const item of items) {
            const vorig = eerste.get(item.id);
            if (!vorig) eerste.set(item.id, item);
            else if (!overslaan(vorig, item)) meld(1, item.plek, `${wat(item)} staat ook op ${vorig.plek}`, doe);
        }
    };
    const genoemd = (soort) => (item) => `${soort} "${item.id}"`;
    dubbel(
        ascensions.filter((a) => a.nummer !== undefined).map((a) => ({ id: a.nummer, plek: pA(a, "nummer") })),
        (item) => `Ascension ${item.id}`,
        "geef elke Ascension een eigen nummer",
    );
    for (const a of ascensions) {
        (Array.isArray(a.climb) ? a.climb : []).forEach((s, k) => {
            if (!isObject(s) || !isTekst(s.id)) {
                const regel = A.plekken.get(a.climb)?.items[k] ?? regelVan(A.plekken, a, "climb");
                meld(1, `${ASCENSIONS}:${regel}`, `stap ${k + 1} van de Climb van Ascension ${a.nummer} heeft geen id`, "geef de stap een vaste id: spelers bewaren een gehaalde stap onder zijn id");
            }
        });
    }
    dubbel(
        ids.stappen,
        genoemd("stap-id"),
        "geef elke stap een eigen id: de Climbs, de kleine sloten en de stappen in code delen één rij ids. Staat dezelfde stap op twee plekken in code, zet hem dan in één constante",
        (vorig, item) => vorig.soort === "klein slot" && item.soort === "klein slot", // dat meldt de rij sleutel-ids
    );
    for (const [lijst, wat] of [[sleutelLijst, "sleutel"], [slotLijst, "klein slot"]]) {
        for (const x of lijst) if (!isTekst(x.id)) meld(1, pU(x), `een ${wat} in unlocks.json heeft geen id`, `geef het een vaste id`);
    }
    dubbel(
        [...sleutelLijst, ...slotLijst].filter((x) => isTekst(x.id)).map((x) => ({ id: x.id, plek: pU(x, "id") })),
        genoemd("sleutel-id"),
        "geef elke sleutel en elk klein slot een eigen id",
    );
    dubbel(ids.tegels, genoemd("tegel-id"), "geef elke tegel een eigen id; dezelfde tegel op twee plekken zet je in één constante");
    dubbel(
        nu.defs.filter((d) => d.soort === "trail"),
        genoemd("Trail-id"),
        "geef elke Trail een eigen id; dezelfde Trail op twee plekken zet je in één constante",
    );
    if (main) {
        const DOE_WEG = {
            "stap-id": "zet de stap terug met dezelfde id, als vaste tekst: spelers bewaren een gehaalde stap onder zijn id. Hernoem je een stap, houd dan de oude id",
            "klein slot": "zet het kleine slot terug met dezelfde id: spelers bewaren de gehaalde eis van een klein slot onder zijn id",
            "tegel-id": "zet de tegel terug met dezelfde id, als vaste tekst in een letterlijk object: een tegel-id ligt vast (roadmap.md › De harde regels, 11)",
        };
        const weg = (oud, nieuw) => {
            const er = new Set(nieuw.map((x) => x.id));
            const gemeld = new Set();
            for (const x of oud) {
                if (er.has(x.id) || gemeld.has(x.id)) continue;
                gemeld.add(x.id);
                meld(1, x.plek, `op main stond hier ${x.soort} "${x.id}", en de controle vindt die nu nergens meer (verdwenen, of geen vaste tekst meer)`, DOE_WEG[x.soort]);
            }
        };
        const oud = idsVan(main);
        weg(oud.stappen, ids.stappen);
        weg(oud.tegels, ids.tegels);
    }

    // 2. De Climb: vier tot zes stappen, geen geluk
    const verboden = Array.isArray(A.waarde.verboden_op_climb) ? A.waarde.verboden_op_climb : [];
    if (!verboden.length) {
        meld(2, pA(A.waarde, "verboden_op_climb"), "ascensions.json noemt geen staptypes met geluk (verboden_op_climb)", "zet own_item en log_complete in verboden_op_climb (design.md › Bijlage: staptypes)");
    }
    for (const a of ascensions) {
        const climb = Array.isArray(a.climb) ? a.climb : [];
        if (climb.length < MIN_STAPPEN || climb.length > MAX_STAPPEN) {
            meld(
                2,
                pA(a, "climb"),
                `de Climb van Ascension ${a.nummer} heeft ${climb.length} ${climb.length === 1 ? "stap" : "stappen"}`,
                climb.length < MIN_STAPPEN
                    ? "een Climb heeft vier tot zes stappen (design.md › De tien Ascensions): voeg stappen toe"
                    : "een Climb heeft vier tot zes stappen (design.md › De tien Ascensions): zet wat verder gaat in een Trail",
            );
        }
        for (const s of climb) {
            if (isObject(s) && verboden.includes(s.type)) {
                meld(
                    2,
                    pA(s, "type"),
                    `stap ${isTekst(s.id) ? `"${s.id}"` : "zonder id"} van de Climb van Ascension ${a.nummer} gebruikt staptype "${s.type}", dat van geluk afhangt`,
                    `een Climb vraagt nooit geluk (design.md › De regels van vergrendelen, 2): kies een staptype dat niet onder verboden_op_climb staat (${verboden.join(", ")})`,
                );
            }
        }
    }

    // 3. Een tegel heeft een beschrijving, een beloning-tekst en een bestemming
    for (const d of nu.defs.filter((x) => x.soort === "tegel")) {
        const { velden, samengevoegd } = d.obj;
        const missen = TEGEL_VELDEN.filter((v) => !velden.has(v));
        if (missen.length) {
            meld(
                3,
                d.plek,
                `tegel "${d.id}" heeft geen ${missen.join(" en geen ")}` + (samengevoegd ? " die de controle kan zien: hij voegt velden samen met ..." : ""),
                (samengevoegd ? "schrijf de tegel letterlijk uit, met " : "geef de tegel ") + opsomming(missen.map((v) => WAT_VELD[v])),
            );
        }
        for (const v of TEGEL_VELDEN) {
            const veld = velden.get(v);
            if (!veld) continue;
            const plek = `${d.plek.replace(/:\d+$/, "")}:${veld.regel}`;
            const w = veld.waarde;
            if (w.soort === "leeg" || (w.soort === "tekst" && !isTekst(w.tekst))) {
                meld(3, plek, `tegel "${d.id}" heeft een lege ${v}`, `geef de tegel ${WAT_VELD[v]}`);
            } else if (v !== "destination" && GEEN_TEKST.has(w.soort)) {
                meld(3, plek, `de ${v} van tegel "${d.id}" is geen tekst`, `geef de tegel ${WAT_VELD[v]}`);
            } else if (v === "destination" && GEEN_PLEK.has(w.soort)) {
                meld(3, plek, `de destination van tegel "${d.id}" is geen plek`, `geef de tegel ${WAT_VELD.destination}`);
            } else if (v === "destination" && w.soort === "object" && !w.object.samengevoegd) {
                const zonder = ["x", "y"].filter((c) => !w.object.velden.has(c));
                if (zonder.length) meld(3, plek, `tegel "${d.id}" heeft een destination zonder ${zonder.join(" en ")}`, "geef de bestemming een x en een y: { x, y, level }");
            }
        }
    }

    // 4. Een sleutel hoort bij precies één Ascension; een klein slot via zijn ouder
    const nummers = new Set(ascensions.map((a) => a.nummer));
    const sleutels = new Map();
    for (const k of sleutelLijst) if (isTekst(k.id) && !sleutels.has(k.id)) sleutels.set(k.id, k);
    const sloten = new Map();
    for (const l of slotLijst) if (isTekst(l.id) && !sloten.has(l.id)) sloten.set(l.id, l);
    const openers = new Map();
    const EEN = "een sleutel hoort bij precies één Ascension: noem hem in opent van die ene Ascension (ascensions.json), en zet hetzelfde nummer bij ascension (unlocks.json)";
    for (const a of ascensions) {
        const opent = Array.isArray(a.opent) ? a.opent : [];
        const plekken = A.plekken.get(opent);
        const gezien = new Set();
        opent.forEach((id, k) => {
            const plek = `${ASCENSIONS}:${plekken?.items[k] ?? regelVan(A.plekken, a, "opent")}`;
            if (gezien.has(id)) return meld(4, plek, `sleutel "${id}" staat twee keer in opent van Ascension ${a.nummer}`, "noem elke sleutel één keer");
            gezien.add(id);
            if (sloten.has(id) && !sleutels.has(id)) {
                return meld(4, plek, `Ascension ${a.nummer} opent klein slot "${id}"`, `een klein slot gaat open via zijn ouder ("${sloten.get(id).ouder}") en hoort niet in opent: haal het weg`);
            }
            if (!sleutels.has(id)) return meld(4, plek, `Ascension ${a.nummer} opent "${id}", en dat is geen sleutel in unlocks.json`, "noem in opent alleen sleutels uit unlocks.json");
            if (!openers.has(id)) openers.set(id, new Set());
            openers.get(id).add(a.nummer);
        });
    }
    for (const k of sleutelLijst.filter((x) => isTekst(x.id))) {
        const plek = pU(k, "id");
        const bij = new Set(openers.get(k.id) ?? []);
        if (k.ascension !== undefined && !nummers.has(k.ascension)) {
            meld(4, plek, `sleutel "${k.id}" hoort bij Ascension ${JSON.stringify(k.ascension)}, en die bestaat niet`, EEN);
            continue;
        }
        if (k.ascension !== undefined) bij.add(k.ascension);
        const lijst = [...bij].sort((x, y) => x - y);
        if (lijst.length >= 2) meld(4, plek, `sleutel "${k.id}" hoort bij Ascension ${opsomming(lijst)}`, EEN);
        else if (!lijst.length) meld(4, plek, `sleutel "${k.id}" hoort bij geen Ascension`, EEN);
        else if (k.ascension === undefined) meld(4, plek, `sleutel "${k.id}" noemt geen ascension, maar Ascension ${lijst[0]} opent hem`, `zet "ascension": ${lijst[0]} bij de sleutel in unlocks.json`);
        else if (!openers.has(k.id)) meld(4, plek, `sleutel "${k.id}" hoort bij Ascension ${k.ascension}, maar geen Ascension opent hem`, `noem "${k.id}" in opent van Ascension ${k.ascension} in ascensions.json`);
    }
    for (const l of slotLijst.filter((x) => isTekst(x.id))) {
        const plek = pU(l, "id");
        if (!isTekst(l.ouder)) {
            meld(4, plek, `klein slot "${l.id}" heeft geen ouder en hoort zo bij geen Ascension`, "zet bij ouder de sleutel of het kleine slot waar het onder valt");
            continue;
        }
        if (!sleutels.has(l.ouder) && !sloten.has(l.ouder)) {
            meld(4, plek, `klein slot "${l.id}" heeft ouder "${l.ouder}", en dat is geen sleutel of klein slot`, "zet bij ouder een sleutel of klein slot uit unlocks.json");
            continue;
        }
        const pad = [l.id];
        let huidig = l.ouder;
        while (!sleutels.has(huidig)) {
            if (pad.includes(huidig)) {
                meld(4, plek, `de ouders van klein slot "${l.id}" lopen in een kring (${[...pad, huidig].join(" → ")})`, "laat de keten van ouders eindigen bij een sleutel");
                break;
            }
            pad.push(huidig);
            const volgende = sloten.get(huidig).ouder;
            if (!isTekst(volgende) || (!sleutels.has(volgende) && !sloten.has(volgende))) {
                meld(4, plek, `klein slot "${l.id}" komt via "${huidig}" niet uit bij een sleutel`, `geef "${huidig}" een ouder die bij een sleutel uitkomt`);
                break;
            }
            huidig = volgende;
        }
    }
    return fouten;
}

function scan(nuBron, mainBron) {
    const nu = verzamel(nuBron, true);
    const main = mainBron ? verzamel(mainBron, false, [...nu.staptypes]) : null;
    if (main && (!main.ascensions || !main.unlocks)) {
        // Op main nog geen (leesbare) ontwerpdata: dan is er ook niets dat kan verdwijnen.
        main.ascensions ??= { waarde: {}, plekken: new WeakMap() };
        main.unlocks ??= { waarde: {}, plekken: new WeakMap() };
    }
    const volgorde = (p) => p.replace(/:(\d+)$/, (_, n) => `:${n.padStart(6, "0")}`);
    const fouten = controleer(nu, main).sort((a, b) => volgorde(a.plek).localeCompare(volgorde(b.plek)) || a.regel - b.regel);
    const ascensions = lijstVan(nu.ascensions, "ascensions");
    const tellen = {
        ascensions: ascensions.length,
        climbstappen: ascensions.reduce((n, a) => n + (Array.isArray(a?.climb) ? a.climb.length : 0), 0),
        sleutels: lijstVan(nu.unlocks, "sleutels").length,
        sloten: lijstVan(nu.unlocks, "kleine_sloten").length,
        tegels: nu.defs.filter((d) => d.soort === "tegel").length,
        trails: nu.defs.filter((d) => d.soort === "trail").length,
        stappen: nu.defs.filter((d) => d.soort === "stap").length,
    };
    return { fouten, tellen };
}

const tekst = (f) => `${f.plek}: ${f.wat} → ${f.doe}`;

function stop(bericht) {
    console.error(`check-guide: ${bericht}`);
    process.exit(1);
}

/** Waarmee de repository vergeleken wordt: de hoofdbranch, op het punt waar HEAD ervan afsplitste. */
function hoofdbranchVan(repo) {
    const ref = hoofdRef(repo);
    if (!ref) return null;
    let basis = ref;
    try {
        basis = git(repo, ["merge-base", ref, "HEAD"]) || ref;
    } catch {}
    return { ref, basis };
}

/**
 * De zelftest via echte git: een tijdelijke repository met <voorbeeld>/hoofdbranch als main en het
 * voorbeeld als branch. Daarna gaat main nog verder met een stap die de branch niet heeft: die mag de
 * controle niet 'verdwenen' noemen, want ze vergelijkt met het punt waar de branch afsplitste.
 */
function gitProef(voorbeeld) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "check-guide-"));
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    const g = (...args) => {
        const r = spawnSync("git", ["-c", "user.name=check-guide", "-c", "user.email=check-guide@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...args], { cwd: tmp, encoding: "utf8", env });
        if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${(r.stderr || r.error?.message || "").trim()}`);
    };
    const zet = (bron) => {
        fs.rmSync(path.join(tmp, "server"), { recursive: true, force: true });
        fs.cpSync(path.join(bron, "server"), path.join(tmp, "server"), { recursive: true });
        g("add", "server");
    };
    try {
        g("init", "-q", "-b", "main");
        zet(path.join(voorbeeld, "hoofdbranch"));
        g("commit", "-q", "--no-verify", "-m", "main");
        g("switch", "-q", "-c", "werk");
        zet(voorbeeld);
        g("commit", "-q", "--no-verify", "--allow-empty", "-m", "werk");
        g("switch", "-q", "main");
        const later = path.join(tmp, PLUGINS, "later", "Later.js");
        fs.mkdirSync(path.dirname(later), { recursive: true });
        fs.writeFileSync(later, 'const LATER = { id: "later.on.main", type: "flag", vlag: "later", tekst_en: "Later" };\n');
        g("add", "server");
        g("commit", "-q", "--no-verify", "-m", "main gaat verder");
        g("switch", "-q", "werk");
        const hoofd = hoofdbranchVan(tmp);
        if (!hoofd) throw new Error("de tijdelijke repository heeft geen hoofdbranch");
        return scan(mapBron(tmp), gitBron(tmp, hoofd.basis));
    } finally {
        try {
            fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
        } catch {}
    }
}

/** Een bron uit het geheugen, voor een los geval in de zelftest. */
const geheugenBron = (bestanden) => ({
    lees: (rel) => bestanden[rel] ?? null,
    bestanden: (prefix) => Object.keys(bestanden).filter((f) => f.startsWith(prefix + "/")).sort(),
});

if (process.argv.includes("--zelftest")) {
    const fx = path.join(here, "fixtures", "check-guide");
    let goed;
    let fout;
    try {
        goed = scan(mapBron(path.join(fx, "goed")), mapBron(path.join(fx, "goed", "hoofdbranch")));
        fout = scan(mapBron(path.join(fx, "fout")), mapBron(path.join(fx, "fout", "hoofdbranch")));
    } catch (e) {
        stop(`--zelftest: de voorbeelden in fixtures/check-guide zijn niet te lezen: ${e.message}`);
    }
    const verwacht = readJson(path.join(fx, "verwacht.json"), { goed: {}, fout: [] });
    const problemen = [];
    // Dezelfde voorbeelden via echte git: precies dezelfde meldingen als uit de mappen.
    for (const [naam, viaMap] of [["goed", goed], ["fout", fout]]) {
        try {
            const viaGit = gitProef(path.join(fx, naam)).fouten.map(tekst);
            const verwachtGit = viaMap.fouten.map(tekst);
            for (const f of verwachtGit) if (!viaGit.includes(f)) problemen.push(`via git (${naam}): gemist: ${f}`);
            for (const f of viaGit) if (!verwachtGit.includes(f)) problemen.push(`via git (${naam}): onverwacht: ${f}`);
        } catch (e) {
            problemen.push(`via git (${naam}): de proef in een tijdelijke repository lukt niet: ${e.message}`);
        }
    }
    // Zonder lijst met geluk-types kan regel 2 niets weren: dat is zelf een fout.
    const zonderLijst = scan(
        geheugenBron({
            [ASCENSIONS]: JSON.stringify({
                staptypes: ["flag"],
                ascensions: [{ nummer: 1, climb: ["a", "b", "c", "d"].map((x) => ({ id: `asc1.${x}`, type: "flag", vlag: x })), opent: [] }],
            }),
            [UNLOCKS]: JSON.stringify({ sleutels: [], kleine_sloten: [] }),
        }),
        null,
    ).fouten;
    if (zonderLijst.length !== 1 || zonderLijst[0].regel !== 2 || !tekst(zonderLijst[0]).includes("verboden_op_climb")) {
        problemen.push("zonder verboden_op_climb in ascensions.json geeft de controle niet precies één melding van regel 2:\n" + zonderLijst.map(tekst).join("\n"));
    }
    // Een ongeldige tekst in de ontwerpdata: de melding noemt de regel waar hij staat, en wat te doen.
    let kapot = "";
    try {
        scan(geheugenBron({ [ASCENSIONS]: '{\n  "staptypes": [],\n  "naam": "\\q"\n}\n', [UNLOCKS]: "{}" }), null);
    } catch (e) {
        kapot = e.message;
    }
    if (!kapot.startsWith(`${ASCENSIONS}:3: `) || !kapot.includes(" → ")) {
        problemen.push(`een ongeldige tekst op regel 3 van ascensions.json geeft niet die regel met wat te doen: ${kapot || "geen melding"}`);
    }
    if (goed.fouten.length) problemen.push("het goede voorbeeld geeft een fout:\n" + goed.fouten.map(tekst).join("\n"));
    for (const [soort, aantal] of Object.entries(verwacht.goed ?? {})) {
        if (goed.tellen[soort] !== aantal) problemen.push(`het goede voorbeeld heeft ${aantal} ${soort}, de controle vond er ${goed.tellen[soort]}`);
    }
    for (const regel of [1, 2, 3, 4]) {
        if (!fout.fouten.some((f) => f.regel === regel)) problemen.push(`regel ${regel} gaat niet af op het foute voorbeeld`);
    }
    const sleutel = (f) => `${f.regel} ${f.plek}`;
    const gevonden = new Map(fout.fouten.map((f) => [sleutel(f), f]));
    const gewenst = new Set((verwacht.fout ?? []).map(sleutel));
    for (const v of verwacht.fout ?? []) {
        const f = gevonden.get(sleutel(v));
        if (!f) problemen.push(`gemist: regel ${v.regel} op ${v.plek}`);
        else for (const stuk of [v.bevat ?? []].flat()) if (!tekst(f).includes(stuk)) problemen.push(`de melding op ${v.plek} zegt niet "${stuk}": ${tekst(f)}`);
    }
    for (const f of fout.fouten) if (!gewenst.has(sleutel(f))) problemen.push(`onverwacht: regel ${f.regel}: ${tekst(f)}`);
    if (fout.fouten.length !== gevonden.size) problemen.push("twee meldingen van dezelfde regel op dezelfde plek: maak het voorbeeld eenduidig");
    if (fout.fouten.some((f) => !/^[^:]+:\d+: \S.* → \S/.test(tekst(f)))) problemen.push("een melding noemt geen bestand en regel, of niet wat er moet gebeuren");
    if (problemen.length) {
        console.error("check-guide --zelftest:\n" + problemen.join("\n"));
        process.exit(1);
    }
    const t = goed.tellen;
    console.log(
        `check-guide --zelftest: groen (${fout.fouten.length} fout(en) gevonden in het foute voorbeeld, elk van de vier regels; ` +
            `in het goede ${t.tegels} tegels, ${t.trails} Trail(s) en ${t.stappen} stappen in code herkend; via git dezelfde uitkomst)`,
    );
    process.exit(0);
}

if (!root) stop("geen git-repository gevonden → draai de controle in de repository");
const hoofd = hoofdbranchVan(root);
if (!hoofd) stop("de hoofdbranch (origin/main of main) is niet te vinden, dus er valt niets te vergelijken → haal hem op met: git fetch origin main");
const { ref, basis } = hoofd;
let uitkomst;
try {
    uitkomst = scan(mapBron(root), gitBron(root, basis));
} catch (e) {
    stop(e.message);
}
const { fouten, tellen: t } = uitkomst;
if (fouten.length) {
    console.error(`check-guide: ${fouten.length} probleem/problemen.\n` + fouten.map(tekst).join("\n"));
    process.exit(1);
}
console.log(
    `check-guide: groen (${t.ascensions} Ascensions met ${t.climbstappen} Climb-stappen, ${t.sleutels} sleutels, ${t.sloten} kleine sloten; ` +
        `in code ${t.tegels} tegel(s), ${t.trails} Trail(s) en ${t.stappen} stap(pen); vergeleken met ${ref} waar deze branch afsplitste, ${basis.slice(0, 9)})`,
);
