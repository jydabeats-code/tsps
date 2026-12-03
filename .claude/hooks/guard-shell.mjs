// PreToolUse-hook voor Bash en PowerShell.
// 1. Weigert commando's die nooit de bedoeling zijn (force-push, mergen, regels omzeilen).
// 2. Weigert schrijven via de shell naar een bestand dat de taak niet mag wijzigen (>, >>, tee, cp, mv, Set-Content).
// 3. Poort: 'git push' en 'gh pr create' gaan alleen door als scripts/ascendia/verify.mjs --push groen is.
// Dit vangt vergissingen, het is geen waterdichte grens. De laatste grens is CI en de review van de eigenaar.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { beoordeel, currentBranch, git, isAscendiaRepo, loadContext, parseBranch, repoRoot } from "./policy.mjs";

let input = {};
try {
    input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
} catch {}
const cmd = String(input.tool_input?.command || "");
if (!cmd) process.exit(0);

function vraag(uitleg) {
    process.stdout.write(
        JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: uitleg } }),
    );
    process.exit(0);
}
function weiger(uitleg) {
    process.stderr.write(`Geweigerd door de regels van Ascendia: ${uitleg}\n`);
    process.exit(2);
}

// 1. Vaste regels
const vast = [
    [/\bgit\b[^|;&\n]*\bpush\b[^|;&\n]*(--force\b|--force-with-lease\b|--force-if-includes\b|\s-f\b|\s\+\S)/, "Force-push is niet toegestaan."],
    [/\bgit\b[^|;&\n]*\bpush\b[^|;&\n]*[\s:](main|master)(\s|$)/, "Pushen naar de hoofdbranch is niet toegestaan. Push de taak-branch en open een pull request."],
    [/\bgh\s+pr\s+review\b/, "Een eigen pull request goedkeuren heeft geen zin; de eigenaar beslist."],
    [/\bgh\s+api\b[^|;&\n]*\/(merge|reviews)\b/, "Mergen gaat alleen met 'gh pr merge', zodat de eigenaar akkoord kan geven."],
    [/--no-verify\b/, "Controles overslaan met --no-verify is niet toegestaan."],
    [/\bASCENDIA_BRANCH\b/, "Deze variabele is alleen voor CI."],
    [/\bCLAUDE_CODE_STOP_HOOK_BLOCK_CAP\b/, "De instellingen van de hooks zijn van de eigenaar."],
    [/ascendia-afgevinkt/, "Afvinken gaat alleen met 'status.mjs klaar', zodat de eigenaar akkoord kan geven."],
    [/ascendia-verify\.json/, "Het geheugen van verify.mjs is niet om te bewerken."],
    [/\bgit\b[^|;&\n]*\b(update-ref|filter-branch|replace)\b/, "Dit git-commando herschrijft geschiedenis of verwijzingen; dat doet de eigenaar."],
    [/\bgit\b[^|;&\n]*\bconfig\b[^|;&\n]*\b(core\.hooksPath|core\.excludesFile|alias\.)/, "Git-instellingen wijzigen die controles kunnen omzeilen, is niet toegestaan."],
];
for (const [re, uitleg] of vast) if (re.test(cmd)) weiger(uitleg);

const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
const root = repoRoot(cwd);
if (!isAscendiaRepo(root)) process.exit(0);

// 2. Schrijven via de shell
const ontquote = (s) => s.replace(/^["']|["']$/g, "");
const doelen = [];
for (const m of cmd.matchAll(/(?:^|[^<>&0-9])>{1,2}\s*(?!&)("[^"]+"|'[^']+'|[^\s;&|<>()]+)/g)) doelen.push(m[1]);
for (const m of cmd.matchAll(/\btee\b((?:\s+-[a-z]+)*)\s+("[^"]+"|'[^']+'|[^\s;&|<>()]+)/g)) doelen.push(m[2]);
for (const m of cmd.matchAll(/\b(?:Set-Content|Add-Content|Out-File)\b(?:\s+-(?:Path|FilePath|LiteralPath))?\s+("[^"]+"|'[^']+'|[^\s;&|<>()]+)/gi)) doelen.push(m[1]);
for (const m of cmd.matchAll(/(?:^|[\s;&|(])(?:cp|mv|install|rsync)\s+[^;&|\n]*?\s("[^"]+"|'[^']+'|[^\s;&|<>()]+)\s*(?=$|[;&|)\n])/g)) doelen.push(m[1]);
for (const m of cmd.matchAll(/\bsed\s+(?:-[a-zA-Z]*i[a-zA-Z]*|--in-place)\b[^;&|\n]*?\s("[^"]+"|'[^']+'|[^\s;&|<>()']+)\s*(?=$|[;&|)\n])/g)) doelen.push(m[1]);
const ctx = loadContext(root, { modus: "bewerken" });
for (const ruw of doelen) {
    const doel = ontquote(ruw);
    if (!doel || doel.startsWith("$") || doel.startsWith("-") || /^\/dev\//.test(doel) || /^(NUL|\$null)$/i.test(doel)) continue;
    const abs = path.resolve(cwd, doel);
    let rel = path.relative(root, abs).split(path.sep).join("/");
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) continue;
    const r = beoordeel(rel, ctx);
    if (!r.ok && r.vraag) vraag(r.reden);
    if (!r.ok) weiger(`dit commando schrijft naar een bestand dat niet mag.\n${r.reden}`);
}

// Mergen en afvinken: altijd eerst het akkoord van de eigenaar.
if (/\bgh\s+pr\s+merge\b/.test(cmd)) {
    if (!/--squash\b/.test(cmd)) weiger("merge met 'gh pr merge <nummer> --squash', zodat de titel met de taak-id op main komt.");
    vraag("Claude Code wil een pull request mergen. Heb je het resultaat gezien en gespeeld, en ben je akkoord?");
}
if (/status\.mjs["']?\s+klaar\b/.test(cmd)) vraag("Claude Code wil een taak afvinken. Akkoord?");

// 3. Poort op push en pull request
const isPush = /\bgit\b[^|;&\n]*\bpush\b/.test(cmd);
const isPr = /\bgh\s+pr\s+create\b/.test(cmd);
if (!isPush && !isPr) process.exit(0);

const huidige = currentBranch(root);
const b = parseBranch(huidige);
if (isPush) {
    // Een branch die met 'scripts/wt new' is gemaakt, volgt origin/main. 'git push' zonder branchnaam zou dan naar main gaan.
    let upstream = "";
    try {
        upstream = git(root, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
    } catch {}
    if (/(^|\/)(main|master)$/.test(upstream) && !cmd.includes(huidige)) {
        weiger(`deze branch volgt ${upstream}. Push hem met de naam erbij: git push -u origin ${huidige}`);
    }
}
if (isPr && (b.soort === "taak" || b.soort === "sync")) {
    const m = /(?:--title|-t)(?:=|\s+)("([^"]*)"|'([^']*)'|(\S+))/.exec(cmd);
    const titel = m ? (m[2] ?? m[3] ?? m[4] ?? "") : "";
    const moet = b.soort === "taak" ? `[${b.id}${b.fase}]` : null;
    if (!titel) weiger(`geef de pull request een titel met --title. Die begint met ${moet || "[<id van de sync-taak>]"}.`);
    if (moet && !titel.startsWith(moet)) weiger(`de titel van de pull request moet beginnen met ${moet}. Daaruit leest status.mjs dat de taak klaar is.`);
    if (!moet && !/^\[R\d-\d{3}\]/.test(titel)) weiger("de titel van een upstream-merge begint met de id van de sync-taak, zoals [R1-038].");
}

const verify = path.join(root, "scripts/ascendia/verify.mjs");
if (!fs.existsSync(verify)) process.exit(0);
const r = spawnSync(process.execPath, [verify, "--push"], { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
if (r.status === 0) process.exit(0);
const uit = ((r.stderr || "") + (r.stdout || "")).trim();
weiger(`${isPr ? "een pull request openen" : "pushen"} kan pas als alles groen is.\n\n${uit.length > 8000 ? uit.slice(0, 8000) + "\n..." : uit}`);
