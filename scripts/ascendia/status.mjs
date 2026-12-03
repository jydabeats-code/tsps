#!/usr/bin/env node
// Voortgang van de roadmap, afgeleid uit git. Niemand houdt een status met de hand bij.
//   node scripts/ascendia/status.mjs                 overzicht en wat nu kan starten
//   node scripts/ascendia/status.mjs --taak R1-027   de stand van één taak, met de volledige taakkaart
//   node scripts/ascendia/status.mjs --json          het overzicht als JSON, voor scripts
//   node scripts/ascendia/status.mjs --offline       zonder eerst 'git fetch' te doen
//   node scripts/ascendia/status.mjs klaar R0-002    een eigenaar-taak of poort afvinken (alleen de eigenaar)
//
// Een taak met een pull request is klaar zodra op de hoofdbranch een commit staat met een regel die
// begint met [<id><fase>] (de titel van de pull request), of een merge van de branch asc/<id><fase>-...
// Afgevinkte eigenaar-taken staan in de git-map van deze clone (.git/ascendia-afgevinkt.json).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { git, hoofdRef, readJson, repoRoot } from "../../.claude/hooks/policy.mjs";

const root = repoRoot(path.dirname(fileURLToPath(import.meta.url)));
const index = readJson(path.join(root, "docs/ascendia/tasks/index.json"), null);
if (!index) {
    console.error("status: docs/ascendia/tasks/index.json ontbreekt. Is het bouwpakket geïnstalleerd?");
    process.exit(1);
}
const taken = index.taken;
const perId = new Map(taken.map((t) => [t.id, t]));
const argv = process.argv.slice(2);
let afFile;
try {
    afFile = path.join(path.resolve(root, git(root, ["rev-parse", "--git-common-dir"])), "ascendia-afgevinkt.json");
} catch {
    afFile = path.join(root, ".git", "ascendia-afgevinkt.json");
}
// Bestanden buiten de eigen map van Ascendia die meerdere taken delen.
const GEDEELD = (p) => !p.startsWith("server/plugins/ascendia/") && !p.startsWith("server/tests/ascendia-") && !p.startsWith("notes/");

export function haalOp() {
    if (argv.includes("--offline")) return;
    spawnSync("git", ["fetch", "--quiet", "origin"], { cwd: root, stdio: "ignore", timeout: 20000 });
}

export function stand() {
    const gezien = new Set();
    const ref = hoofdRef(root) || "HEAD";
    let log = "";
    try {
        log = git(root, ["log", "--format=%B%x00", ref]);
    } catch {}
    for (const bericht of log.split("\0")) {
        for (const regel of bericht.split("\n")) {
            const r = regel.trim();
            const a = /^\[(R\d-\d{3})([ab])?\]/.exec(r);
            if (a) gezien.add(a[1] + (a[2] || ""));
            const b = /^Merge (?:pull request|branch)\b.*\basc\/(R\d-\d{3})([ab])?-/.exec(r);
            if (b) gezien.add(b[1] + (b[2] || ""));
        }
    }
    const afgevinkt = new Set(readJson(afFile, { klaar: [] }).klaar || []);
    const info = new Map();
    for (const t of taken) {
        let klaarFasen = [];
        let klaar;
        if (t.eigenaar) klaar = afgevinkt.has(t.id);
        else {
            klaarFasen = t.fasen.filter((f) => gezien.has(t.id + f));
            klaar = klaarFasen.length === t.fasen.length;
        }
        info.set(t.id, { klaar, klaarFasen });
    }
    for (const t of taken) {
        const i = info.get(t.id);
        i.open = t.deps.filter((d) => !info.get(d)?.klaar);
        i.volgendeFase = t.eigenaar ? null : (t.fasen.find((f) => !i.klaarFasen.includes(f)) ?? null);
        i.kanStarten = !i.klaar && i.open.length === 0;
        i.branch = i.klaar ? null : t.eigenaar ? `eigenaar/${t.slug} (alleen als de taak iets in de repository wijzigt)` : t.soort === "SYNC" ? "sync/<datum>" : `asc/${t.id}${i.volgendeFase}-${t.slug}`;
        i.gedeeld = (t.paden || []).filter(GEDEELD);
    }
    return info;
}

export function kaart(id) {
    const t = perId.get(id);
    if (!t) return null;
    const file = path.join(root, `docs/ascendia/tasks/R${t.release}.md`);
    const regels = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n") : [];
    const begin = regels.findIndex((r) => r.startsWith(`## ${id} `));
    if (begin < 0) return null;
    let eind = regels.findIndex((r, i) => i > begin && r.startsWith("## "));
    if (eind < 0) eind = regels.length;
    return regels.slice(begin, eind).join("\n").trim();
}

function schrijfAf(id) {
    const t = perId.get(id);
    if (!t) return console.error(`status: onbekende taak ${id}`), process.exit(1);
    if (!t.eigenaar) {
        console.error(`status: ${id} is geen eigenaar-taak of poort. Die is klaar zodra haar pull request op de hoofdbranch staat.`);
        process.exit(1);
    }
    haalOp();
    const open = stand().get(id).open;
    if (open.length) console.error(`let op: ${id} hangt af van taken die nog niet klaar zijn: ${open.join(", ")}`);
    const af = readJson(afFile, { klaar: [] });
    if (!af.klaar.includes(id)) af.klaar.push(id);
    af.klaar.sort();
    fs.writeFileSync(afFile, JSON.stringify(af, null, 2) + "\n");
    console.log(`${id} afgevinkt (geldt voor deze clone).`);
}

function toonTaak(id) {
    const t = perId.get(id);
    if (!t) return console.error(`status: onbekende taak ${id}`), process.exit(1);
    haalOp();
    const i = stand().get(id);
    console.log(`${t.id} · ${t.titel}`);
    console.log(`status: ${i.klaar ? "klaar" : i.klaarFasen.length ? `fase ${i.klaarFasen.join(", ")} klaar` : "open"}`);
    if (!i.klaar) console.log(`volgende branch: ${i.branch}${t.kern ? "   (bewerkingen van controles, CI of kern vragen akkoord)" : ""}`);
    if (!i.klaar && i.open.length) console.log(`KAN NOG NIET STARTEN: eerst ${i.open.join(", ")}`);
    if (i.gedeeld.length) console.log(`gedeelde bestanden: ${i.gedeeld.join(", ")}`);
    const k = kaart(id);
    console.log("\n" + (k || `(kaart niet gevonden in docs/ascendia/tasks/R${t.release}.md)`));
}

function overzicht() {
    haalOp();
    const info = stand();
    if (argv.includes("--json")) {
        return console.log(JSON.stringify(taken.map((t) => ({ id: t.id, titel: t.titel, soort: t.soort, ...info.get(t.id) })), null, 2));
    }
    console.log("Ascendia — voortgang\n");
    for (const r of [...new Set(taken.map((t) => t.release))]) {
        const ts = taken.filter((t) => t.release === r);
        const klaar = ts.filter((t) => info.get(t.id).klaar).length;
        const balk = "#".repeat(Math.round((klaar / ts.length) * 20)).padEnd(20, ".");
        console.log(`  release ${r}  [${balk}]  ${String(klaar).padStart(3)} / ${ts.length}`);
    }
    const nu = taken.filter((t) => info.get(t.id).kanStarten);
    console.log(`\nNu te starten (${nu.length}):`);
    for (const t of nu.slice(0, 30)) {
        const i = info.get(t.id);
        const wie = t.eigenaar ? "akkoord" : i.volgendeFase === "a" ? "speckaart" : i.volgendeFase === "b" ? "bouw" : "taak";
        const extra = [t.kern ? "raakt controles" : "", i.gedeeld.length ? "gedeeld bestand" : ""].filter(Boolean).join(", ");
        console.log(`  ${t.id}  ${wie.padEnd(9)}  ${t.titel}${extra ? `  [${extra}]` : ""}`);
    }
    if (nu.length > 30) console.log(`  ... en nog ${nu.length - 30}`);
    console.log("\nEén taak tegelijk is het veiligst. Werk je parallel, kies dan geen twee taken met hetzelfde gedeelde bestand.");
    console.log("Typ in Claude Code: /ascendia-task");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    if (argv[0] === "klaar" && argv[1]) schrijfAf(argv[1]);
    else if (argv.includes("--taak")) toonTaak(argv[argv.indexOf("--taak") + 1]);
    else overzicht();
}
