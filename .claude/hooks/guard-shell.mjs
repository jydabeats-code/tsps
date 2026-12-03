// PreToolUse-hook voor Bash en PowerShell.
// 1. Weigert commando's die nooit de bedoeling zijn (force-push, mergen, afvinken, geheimen, regels omzeilen).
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
    [/\bgh\s+api\b[^|;&\n]*\/(merge|reviews)\b/, "Mergen doet de eigenaar zelf, op GitHub met 'Squash and merge'."],
    // Mergen en afvinken doet de eigenaar zelf. Een vraag om akkoord bereikt hem niet in elke modus van Claude Code (R0-006).
    [/\bgh\s+pr\s+merge\b/, "Mergen doet de eigenaar zelf, op GitHub met 'Squash and merge'. Vraag het hem en wacht tot hij zegt dat het gedaan is."],
    [/status\.mjs["']?\s+klaar\b/, "Afvinken doet de eigenaar zelf, met 'node scripts/ascendia/status.mjs klaar <id>'. Vraag het hem."],
    // Geheimen en saves: ook via de shell nooit. De deny-regels in .claude/settings.json gelden alleen voor Read en Edit (R0-006).
    [
        /(?:^|[\s"'`=:;|&(<>/\\])\.env(?:\.(?!example\b)[\w.-]+)?(?=$|[\s"'`;|&)<>/\\])/,
        "Dit commando noemt een .env-bestand. Geheimen raakt Claude Code nooit aan, ook niet via de shell.",
    ],
    [/server[/\\]+data[/\\]+saves(?:[/\\]|\b)/i, "Dit commando noemt server/data/saves/. Spelersgegevens raakt Claude Code nooit aan, ook niet via de shell."],
    [/--no-verify\b/, "Controles overslaan met --no-verify is niet toegestaan."],
    [/\bASCENDIA_BRANCH\b/, "Deze variabele is alleen voor CI."],
    [/\bCLAUDE_CODE_STOP_HOOK_BLOCK_CAP\b/, "De instellingen van de hooks zijn van de eigenaar."],
    [/ascendia-afgevinkt/, "Afvinken doet de eigenaar zelf, met 'status.mjs klaar'."],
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
// Git Bash schrijft C:\x als /c/x. path.resolve begrijpt dat op Windows niet, en zo'n pad viel buiten elke beoordeling (R0-006).
const naarPad = (s) => {
    const m = process.platform === "win32" ? /^\/([a-zA-Z])(\/.*)?$/.exec(s) : null;
    return m ? `${m[1]}:${m[2] || "/"}` : s;
};
// Een 'cd' in het commando verandert de map waarvan een relatief pad afhangt (R0-006).
// Is die map niet te bepalen ($VAR, ~, -, popd, cd zonder map), dan telt elk pad vanaf alle drie de mogelijke mappen.
const cds = [
    ...[...cmd.matchAll(/(?:^|[;&|(\n]\s*)(?:cd|pushd|Push-Location|Set-Location|sl)\s+("[^"]+"|'[^']+'|[^\s;&|()]+)/gi)].map((m) => ({
        index: m.index,
        map: ontquote(m[1]),
    })),
    ...[...cmd.matchAll(/(?:^|[;&|(\n]\s*)(?:(?:cd|pushd|Push-Location|Set-Location|sl)\s*(?=$|[;&|)\n])|popd\b|Pop-Location\b)/gi)].map((m) => ({
        index: m.index,
        map: "~",
    })),
    // 'git -C <map>' werkt als een cd, maar alleen tot het einde van dat ene git-commando (R0-006, tweede ronde).
    ...[...cmd.matchAll(/\bgit\s+-C\s+("[^"]+"|'[^']+'|[^\s;&|()]+)/g)].map((m) => {
        const eind = cmd.slice(m.index).search(/[;&|\n]/);
        return { index: m.index, map: ontquote(m[1]), eind: eind < 0 ? Infinity : m.index + eind };
    }),
].sort((a, b) => a.index - b.index);
function mappen(index) {
    let map = cwd;
    let onzeker = false;
    for (const c of cds) {
        if (c.index >= index) break;
        if (c.eind !== undefined && index >= c.eind) continue;
        if (/^[$~%-]/.test(c.map)) onzeker = true;
        else map = path.resolve(map, naarPad(c.map));
    }
    return onzeker ? [map, cwd, root] : [map];
}

// Geheimen en saves, ook met jokertekens of na een cd (R0-006, tweede ronde). De vaste regels hierboven zien alleen
// de letterlijke tekst. Hier telt elk woord dat een pad kan zijn, gerekend vanaf de map waar het commando dan staat.
// Voor .env telt een deel met een punt vooraan en een jokerteken, als de vaste tekst vóór het eerste jokerteken bij
// '.env' past ('.*', '.e?v', '.env*', '.env?'). Een jokerteken zonder punt vooraan ('*') telt niet: Bash neemt dan geen
// verborgen bestanden mee.
function globNaarRegex(g) {
    try {
        const re = g.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/\[!/g, "[^");
        return new RegExp(`^${re}$`, "i");
    } catch {
        return /(?!)/;
    }
}
const isGlob = (s) => /[*?[]/.test(s);
const deelPast = (deel, naam) => (isGlob(deel) ? globNaarRegex(deel).test(naam) : deel.toLowerCase() === naam);
function raaktGeheim(rel) {
    const delen = rel.split("/");
    if (delen.length >= 3 && ["server", "data", "saves"].every((naam, i) => deelPast(delen[i], naam))) {
        return "Dit commando raakt server/data/saves/. Spelersgegevens raakt Claude Code nooit aan, ook niet via de shell.";
    }
    for (const deel of delen) {
        if (!deel.startsWith(".") || !isGlob(deel)) continue;
        const vast = deel.slice(0, deel.search(/[*?[]/)).toLowerCase();
        if (".env".startsWith(vast) || vast.startsWith(".env")) {
            return "Dit commando kan een .env-bestand raken. Geheimen raakt Claude Code nooit aan, ook niet via de shell.";
        }
    }
    return null;
}
for (const w of cmd.matchAll(/"[^"]*"|'[^']*'|[^\s;&|<>()]+/g)) {
    let woord = ontquote(w[0]);
    if (woord.startsWith("-")) {
        const is = woord.indexOf("=");
        if (is < 0) continue;
        woord = woord.slice(is + 1);
    }
    if (!woord || woord.startsWith("$") || /^[a-z][\w+.-]*:\/\//i.test(woord)) continue;
    for (const map of mappen(w.index)) {
        const rel = path.relative(root, path.resolve(map, naarPad(woord))).split(path.sep).join("/");
        if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) continue;
        const reden = raaktGeheim(rel);
        if (reden) weiger(reden);
    }
}
const doelen = [];
const voegToe = (ruw, index) => doelen.push({ ruw, index });
for (const m of cmd.matchAll(/(?:^|[^<>&0-9])>{1,2}\s*(?!&)("[^"]+"|'[^']+'|[^\s;&|<>()]+)/g)) voegToe(m[1], m.index);
for (const m of cmd.matchAll(/\btee\b((?:\s+-[a-z]+)*)\s+("[^"]+"|'[^']+'|[^\s;&|<>()]+)/g)) voegToe(m[2], m.index);
for (const m of cmd.matchAll(/\b(?:Set-Content|Add-Content|Out-File)\b(?:\s+-(?:Path|FilePath|LiteralPath))?\s+("[^"]+"|'[^']+'|[^\s;&|<>()]+)/gi)) {
    voegToe(m[1], m.index);
}
for (const m of cmd.matchAll(/(?:^|[\s;&|(])(?:cp|mv|install|rsync|Copy-Item)\s+[^;&|\n]*?\s("[^"]+"|'[^']+'|[^\s;&|<>()]+)\s*(?=$|[;&|)\n])/gi)) {
    voegToe(m[1], m.index);
}
for (const m of cmd.matchAll(/\bsed\s+(?:-[a-zA-Z]*i[a-zA-Z]*|--in-place)\b[^;&|\n]*?\s("[^"]+"|'[^']+'|[^\s;&|<>()']+)\s*(?=$|[;&|)\n])/g)) {
    voegToe(m[1], m.index);
}
// Bij verplaatsen of hernoemen verdwijnt de bron: die telt ook als gewijzigd (R0-006).
for (const m of cmd.matchAll(/(?:^|[\s;&|(])(?:git\s+mv|mv|Move-Item|Rename-Item)\s+([^;&|\n]+)/gi)) {
    for (const a of m[1].matchAll(/"[^"]+"|'[^']+'|[^\s<>()]+/g)) if (!a[0].startsWith("-")) voegToe(a[0], m.index);
}
const ctx = loadContext(root, { modus: "bewerken" });
let teVragen = null;
for (const { ruw, index } of doelen) {
    const doel = ontquote(ruw);
    if (!doel || doel.startsWith("$") || doel.startsWith("-") || /^\/dev\//.test(doel) || /^(NUL|\$null)$/i.test(doel)) continue;
    for (const map of mappen(index)) {
        const abs = path.resolve(map, naarPad(doel));
        const rel = path.relative(root, abs).split(path.sep).join("/");
        if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) continue;
        const r = beoordeel(rel, ctx);
        // Eén weigering weegt zwaarder dan een vraag bij een ander bestand in hetzelfde commando.
        if (!r.ok && !r.vraag) weiger(`dit commando schrijft naar een bestand dat niet mag.\n${r.reden}`);
        if (!r.ok && !teVragen) teVragen = r.reden;
    }
}
if (teVragen) vraag(teVragen);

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
