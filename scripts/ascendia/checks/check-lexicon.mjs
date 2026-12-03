#!/usr/bin/env node
// check-lexicon: geen naam van de voorbeeldserver in onze code, data of spelerstekst.
// Leest de verboden namen uit server/plugins/ascendia/data/design/lexicon.json.
//   node scripts/ascendia/checks/check-lexicon.mjs              controleer de repository
//   node scripts/ascendia/checks/check-lexicon.mjs --waarschuw  toon ook de afgeraden woorden (geen fout)
//   node scripts/ascendia/checks/check-lexicon.mjs --zelftest   bewijs dat de controle werkt op fixtures/check-lexicon
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJson, repoRoot } from "../../../.claude/hooks/policy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot(here);
const lexFile = "server/plugins/ascendia/data/design/lexicon.json";
const lex = readJson(path.join(root, lexFile), null);
if (!lex) {
    console.error(`check-lexicon: ${lexFile} ontbreekt of is geen geldige JSON`);
    process.exit(1);
}
const SCAN = ["server/plugins/ascendia", "server/tests", "server/data/definitions/custom-items.json", "specs/ascendia"];
const EXT = /\.(js|cjs|mjs|ts|json|md|txt)$/;

function* bestanden(basis, p) {
    const abs = path.join(basis, p);
    if (!fs.existsSync(abs)) return;
    if (fs.statSync(abs).isFile()) return yield p;
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name.startsWith(".")) continue;
        const rel = p ? `${p}/${e.name}` : e.name;
        if (e.isDirectory()) yield* bestanden(basis, rel);
        else if (EXT.test(e.name)) yield rel;
    }
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const maak = (lijst) =>
    lijst.map((w) => [w, new RegExp(`(?<![A-Za-z])${esc(w).replace(/['’]/g, "['’]?").replace(/ /g, "[ _-]?")}(?![a-z])`, "i")]);
const verboden = maak(lex.verboden || []);
const afgeraden = maak(lex.afgeraden || []);

function scan(basis, wortels, filter) {
    const fouten = [];
    const tips = [];
    for (const top of wortels) {
        for (const rel of bestanden(basis, top)) {
            if (rel === lexFile || (filter && !filter(top, rel))) continue;
            fs.readFileSync(path.join(basis, rel), "utf8")
                .split("\n")
                .forEach((regel, i) => {
                    for (const [woord, re] of verboden) if (re.test(regel)) fouten.push(`${rel}:${i + 1}: verboden naam '${woord}'`);
                    for (const [woord, re] of afgeraden) if (re.test(regel)) tips.push(`${rel}:${i + 1}: afgeraden woord '${woord}'`);
                });
        }
    }
    return { fouten, tips };
}

if (process.argv.includes("--zelftest")) {
    const fx = path.join(here, "fixtures", "check-lexicon");
    const goed = scan(path.join(fx, "goed"), [""]);
    const fout = scan(path.join(fx, "fout"), [""]);
    const problemen = [];
    if (goed.fouten.length) problemen.push("het goede voorbeeld geeft een fout:\n" + goed.fouten.join("\n"));
    if (!fout.fouten.length) problemen.push("het foute voorbeeld geeft geen fout");
    if (fout.fouten.some((f) => !/^[^:]+:\d+: /.test(f))) problemen.push("een melding noemt geen bestand en regel");
    if (problemen.length) {
        console.error("check-lexicon --zelftest:\n" + problemen.join("\n"));
        process.exit(1);
    }
    console.log(`check-lexicon --zelftest: groen (${fout.fouten.length} fout(en) gevonden in het foute voorbeeld)`);
    process.exit(0);
}

const { fouten, tips } = scan(root, SCAN, (top, rel) => top !== "server/tests" || /\/ascendia-[^/]*$/.test(rel));
if (process.argv.includes("--waarschuw")) tips.forEach((t) => console.log(t));
if (fouten.length) {
    console.error(`check-lexicon: ${fouten.length} verboden naam/namen. Gebruik de naam uit het lexicon.\n` + fouten.join("\n"));
    process.exit(1);
}
console.log("check-lexicon: groen");
