#!/usr/bin/env node
// Start een taak: controleert of ze kan beginnen, maakt met het worktree-script van TSPS een eigen map
// met de juiste branch en eigen poorten, en zegt wat je daarna doet.
//   node scripts/ascendia/start.mjs R1-027
//   node scripts/ascendia/start.mjs R1-027 --droog    alleen laten zien wat er zou gebeuren
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJson, repoRoot } from "../../.claude/hooks/policy.mjs";
import { haalOp, stand } from "./status.mjs";

const root = repoRoot(path.dirname(fileURLToPath(import.meta.url)));
const id = process.argv[2];
const droog = process.argv.includes("--droog");
const index = readJson(path.join(root, "docs/ascendia/tasks/index.json"), { taken: [] });
const t = index.taken.find((x) => x.id === id);
if (!t) {
    console.error("Gebruik: node scripts/ascendia/start.mjs <id>, bijvoorbeeld R0-003. 'node scripts/ascendia/status.mjs' toont wat nu kan starten.");
    process.exit(1);
}
haalOp();
const i = stand().get(id);
console.log(`${t.id} · ${t.titel}`);
if (i.klaar) {
    console.log("Deze taak is al klaar.");
    process.exit(0);
}
if (i.open.length) {
    console.error(`Deze taak kan nog niet starten. Eerst: ${i.open.join(", ")}`);
    process.exit(1);
}
if (t.eigenaar) {
    console.log("Dit is een taak met jouw akkoord. Typ in Claude Code: /ascendia-task " + t.id);
    process.exit(0);
}
const vandaag = new Date().toISOString().slice(0, 10);
const branch = t.soort === "SYNC" ? `sync/${vandaag}` : i.branch;
const map = `../${path.basename(root)}-${branch.replaceAll("/", "-")}`;
const fase = i.volgendeFase === "a" ? "fase a, de speckaart" : i.volgendeFase === "b" ? "fase b, de bouw" : "één pull request";
console.log(`Nu: ${fase}. Branch: ${branch}`);
if (i.gedeeld.length) console.log(`Let op: deze taak wijzigt een gedeeld bestand (${i.gedeeld.join(", ")}). Draai er geen tweede taak naast die hetzelfde bestand wijzigt.`);

if (!droog) {
    // Op Windows: Git Bash, niet de bash van WSL die soms eerder op het PATH staat.
    const gitBash = ["C:\\Program Files\\Git\\bin\\bash.exe", "C:\\Program Files (x86)\\Git\\bin\\bash.exe"].find((p) => fs.existsSync(p));
    const bash = process.platform === "win32" && gitBash ? gitBash : "bash";
    const r = spawnSync(bash, ["scripts/wt", "new", branch], { cwd: root, stdio: "inherit" });
    if (r.status !== 0) {
        console.error("\n'scripts/wt new' is niet gelukt. Draai het zelf in Git Bash (of een andere bash):");
        console.error(`  scripts/wt new ${branch}`);
        process.exit(1);
    }
}
console.log("\nDaarna:");
console.log(`  cd ${map}`);
console.log("  claude");
console.log(`en typ in Claude Code:  ${t.soort === "SYNC" ? "/ascendia-sync-upstream" : `/ascendia-task ${t.id}`}`);
