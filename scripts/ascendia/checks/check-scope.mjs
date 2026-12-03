#!/usr/bin/env node
// check-scope: blijft alles wat deze branch wijzigt binnen wat de taak mag, en buiten de beschermde paden?
// Het beleid zelf staat in .claude/hooks/policy.mjs; dit is de ingang voor de opdrachtregel.
//   node scripts/ascendia/checks/check-scope.mjs                 zoals de Stop-hook het ziet
//   node scripts/ascendia/checks/check-scope.mjs --ci            zoals CI het ziet (alleen gecommit werk)
//   node scripts/ascendia/checks/check-scope.mjs --ci --branch <naam> --lijst <bestand>
//        beoordeelt een lijst met paden (één per regel) voor die branch. Zo gebruikt de workflow
//        'Ascendia paden' het: met de regels van de hoofdbranch, op de bestandsnamen van een pull request.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { controleerPaden, repoRoot, taakPaden } from "../../../.claude/hooks/policy.mjs";

const argv = process.argv.slice(2);
const waarde = (vlag) => (argv.includes(vlag) ? argv[argv.indexOf(vlag) + 1] : undefined);
const root = repoRoot(path.dirname(fileURLToPath(import.meta.url)));
const ci = argv.includes("--ci");
const lijst = waarde("--lijst");
const opts = { modus: ci ? "ci" : "stop" };
if (waarde("--branch")) opts.branch = waarde("--branch");
if (lijst) {
    opts.bestanden = fs
        .readFileSync(lijst, "utf8")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
}
const { ctx, fouten, bestanden } = controleerPaden(root, opts);
const b = ctx.branch;
console.log(`branch: ${b.branch} (${b.soort}${b.id ? " " + b.id : ""}${b.fase ? " fase " + b.fase : ""})`);
if (b.soort === "taak") console.log("mag wijzigen:\n" + [...taakPaden(ctx), "notes/ascendia/**"].map((p) => `  - ${p}`).join("\n"));
console.log(`gewijzigd: ${bestanden.length} bestand(en)`);
if (ci && !["taak", "sync", "eigenaar"].includes(b.soort)) {
    console.error(`De branch '${b.branch}' hoort bij geen taak. Gebruik asc/<id><fase>-<naam>, sync/<datum> of eigenaar/<naam>.`);
    process.exit(1);
}
if (fouten.length) {
    console.error(fouten.map((f) => `- ${f}`).join("\n"));
    process.exit(1);
}
console.log("check-scope: groen");
