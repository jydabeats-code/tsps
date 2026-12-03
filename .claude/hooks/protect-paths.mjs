// PreToolUse-hook voor Edit, Write en NotebookEdit.
// Weigert een bewerking die het padenbeleid niet toestaat. Exit 2 = geweigerd; de tekst op stderr gaat naar Claude Code.
import fs from "node:fs";
import path from "node:path";
import { beoordeel, isAscendiaRepo, loadContext, repoRoot } from "./policy.mjs";

function lees() {
    try {
        return JSON.parse(fs.readFileSync(0, "utf8") || "{}");
    } catch {
        return {};
    }
}

const input = lees();
const ti = input.tool_input || {};
const doel = ti.file_path || ti.notebook_path || ti.path;
if (!doel) process.exit(0);

const basis = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
const abs = path.resolve(basis, doel);
const root = repoRoot(path.dirname(abs));
if (!isAscendiaRepo(root)) process.exit(0); // geen Ascendia-repository: dit beleid gaat er niet over

let rel = path.relative(root, abs).split(path.sep).join("/");
if (rel.startsWith("..")) process.exit(0);

const ctx = loadContext(root, { modus: "bewerken" });
const r = beoordeel(rel, ctx);
if (r.ok) process.exit(0);
if (r.vraag) {
    process.stdout.write(
        JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: r.reden } }),
    );
    process.exit(0);
}

process.stderr.write(`Geweigerd door het padenbeleid van Ascendia.\n${r.reden}\nOmzeil dit niet via de shell: de Stop-hook en CI lopen alle gewijzigde bestanden na.\n`);
process.exit(2);
