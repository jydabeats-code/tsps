#!/usr/bin/env node
// Eenmalig, door de eigenaar: maakt een clone van TSPS klaar voor het bouwpakket van Ascendia.
//   node scripts/ascendia/installeer.mjs
//
// Wat het doet:
// 1. Controleert dat dit een clone van TSPS is met het bouwpakket erin.
// 2. TSPS negeert de map .claude in git. Dan gaan de regels, hooks en skills niet mee naar worktrees en CI.
//    Het script voegt daarom onderaan .gitignore een blok toe dat .claude/ weer meeneemt, op
//    .claude/settings.local.json (persoonlijk) en .claude/worktrees/ na.
// 3. Controleert dat git de bestanden van het pakket nu ziet.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fouten = [];
const ok = (t) => console.log(`ok   ${t}`);
const git = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const [maj, min] = process.versions.node.split(".").map(Number);
if (maj < 22 || (maj === 22 && min < 16)) fouten.push(`Node ${process.versions.node} is te oud. TSPS vraagt 22.16 of nieuwer.`);
else ok(`Node ${process.versions.node}`);

try {
    git(["rev-parse", "--show-toplevel"]);
    ok("git-repository gevonden");
} catch {
    fouten.push("Dit is geen git-repository. Pak het pakket uit in de hoofdmap van je clone van TSPS.");
}
for (const p of ["server/plugins", "scripts/wt", "server/AGENTS.md"]) {
    if (!fs.existsSync(path.join(root, p))) fouten.push(`'${p}' ontbreekt. Dit lijkt geen clone van TSPS, of het pakket staat niet in de hoofdmap.`);
}
for (const p of [".claude/settings.json", ".claude/hooks/policy.mjs", "docs/ascendia/tasks/index.json", "docs/ascendia/roadmap.md"]) {
    if (!fs.existsSync(path.join(root, p))) fouten.push(`'${p}' ontbreekt. Pak het hele pakket uit, met de verborgen map .claude.`);
}
if (fouten.length) {
    console.error("\n" + fouten.map((f) => `FOUT ${f}`).join("\n"));
    process.exit(1);
}

const BEGIN = "# >>> ascendia";
const BLOK = [
    BEGIN,
    "# TSPS negeert .claude. Voor Ascendia horen de regels, hooks en skills in git, zodat ze in elke worktree en in CI bestaan.",
    "!/.claude/",
    "/.claude/settings.local.json",
    "/.claude/worktrees/",
    "/.claude/agent-memory/",
    "# <<< ascendia",
].join("\n");
const gi = path.join(root, ".gitignore");
const huidig = fs.existsSync(gi) ? fs.readFileSync(gi, "utf8") : "";
if (huidig.includes(BEGIN)) ok(".gitignore heeft het blok van Ascendia al");
else {
    fs.writeFileSync(gi, huidig + (huidig.endsWith("\n") || !huidig ? "" : "\n") + "\n" + BLOK + "\n");
    ok(".gitignore aangevuld: .claude/ gaat nu mee in git");
}

const moetMee = [".claude/settings.json", ".claude/hooks/policy.mjs", ".claude/skills/ascendia-task/SKILL.md", ".claude/rules/ascendia.md"];
for (const p of moetMee) {
    try {
        const r = git(["check-ignore", "-v", p]);
        fouten.push(`git negeert '${p}' nog steeds (${r}). Controleer de onderkant van .gitignore.`);
    } catch {
        // check-ignore geeft een fout als het bestand niet genegeerd wordt: dat is goed
    }
}
try {
    git(["check-ignore", "-q", ".claude/settings.local.json"]);
    ok(".claude/settings.local.json blijft persoonlijk");
} catch {
    fouten.push("'.claude/settings.local.json' wordt niet genegeerd. Controleer het blok in .gitignore.");
}
if (fouten.length) {
    console.error("\n" + fouten.map((f) => `FOUT ${f}`).join("\n"));
    process.exit(1);
}
ok("git ziet de regels, hooks en skills");

console.log(`
Klaar. Commit en push alles in één keer, rechtstreeks op main:

  git add -A
  git commit -m "[R0-001] bouwpakket Ascendia"
  git push

Daarna:
  node scripts/ascendia/status.mjs klaar R0-001
  node scripts/ascendia/status.mjs --taak R0-002
`);
