#!/usr/bin/env node
// Eén commando dat zegt of het werk klaar mag heten.
//   node scripts/ascendia/verify.mjs                  alles, zoals de Stop-hook het ziet (ook niet-gecommit werk)
//   node scripts/ascendia/verify.mjs --stop           vanuit de Stop-hook, met geheugen: zonder wijziging direct klaar
//   node scripts/ascendia/verify.mjs --push           vanuit de poort op git push en gh pr create: alleen gecommit werk
//   node scripts/ascendia/verify.mjs --ci             in CI: gecommit werk, altijd build en tests
//   node scripts/ascendia/verify.mjs --alleen-paden   alleen het padenbeleid en de naamcontrole
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { controleerPaden, gewijzigdeBestanden, git, readJson, repoRoot } from "../../.claude/hooks/policy.mjs";

const args = new Set(process.argv.slice(2));
const STOP = args.has("--stop");
const PUSH = args.has("--push");
const CI = args.has("--ci");
const ALLEEN_PADEN = args.has("--alleen-paden");
const modus = CI ? "ci" : PUSH ? "push" : "stop";
const here = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot(here);
const cfg = readJson(path.join(root, "docs/ascendia/verify.config.json"), {});
const fouten = [];
const meldingen = [];

function kort(tekst, regels = 60) {
    const r = tekst.trim().split("\n");
    return r.length > regels ? ["...", ...r.slice(-regels)].join("\n") : r.join("\n");
}

function run(naam, cmd, cwd) {
    const r = spawnSync(cmd, { cwd: path.join(root, cwd || "."), shell: true, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (r.status !== 0) {
        fouten.push(`${naam} faalt (${cmd}):\n` + kort((r.stdout || "") + (r.stderr || "")));
        return false;
    }
    meldingen.push(`${naam}: groen`);
    return true;
}

// Geheugen voor de Stop-hook: is er sinds de laatste run niets veranderd, dan is de uitkomst dezelfde.
function stand() {
    const h = crypto.createHash("sha1");
    try {
        h.update(git(root, ["rev-parse", "HEAD"]));
    } catch {}
    for (const rel of gewijzigdeBestanden(root, { ongecommit: true })) {
        h.update(rel);
        try {
            const st = fs.statSync(path.join(root, rel));
            if (st.isFile() && st.size < 5 * 1024 * 1024) h.update(fs.readFileSync(path.join(root, rel)));
            else h.update(`${st.size}:${st.mtimeMs}`);
        } catch {
            h.update("weg");
        }
    }
    h.update(JSON.stringify(cfg));
    return h.digest("hex");
}
let cacheFile = null;
try {
    cacheFile = path.join(path.resolve(root, git(root, ["rev-parse", "--git-dir"])), "ascendia-verify.json");
} catch {}
const sleutel = STOP ? stand() : null;
if (STOP && cacheFile) {
    const vorige = readJson(cacheFile, null);
    if (vorige && vorige.sleutel === sleutel) {
        if (vorige.ok) process.exit(0);
        process.stderr.write(vorige.uitvoer);
        process.exit(2);
    }
}

// 1. Padenbeleid
const { ctx, fouten: padFouten, bestanden } = controleerPaden(root, { modus });
if ((CI || PUSH) && !["taak", "sync", "eigenaar"].includes(ctx.branch.soort)) {
    fouten.push(`check-scope: de branch '${ctx.branch.branch}' hoort bij geen taak. Gebruik asc/<id><fase>-<naam>, sync/<datum> of eigenaar/<naam>.`);
}
if (padFouten.length) fouten.push("check-scope:\n" + padFouten.map((f) => `- ${f}`).join("\n"));
else meldingen.push(`padenbeleid: groen (${bestanden.length} gewijzigd bestand(en))`);

// 2. De controles in scripts/ascendia/checks/: eerst hun zelftest (als er fixtures zijn), dan op de repository
const checksDir = path.join(here, "checks");
const checks = fs.existsSync(checksDir)
    ? fs.readdirSync(checksDir).filter((f) => /^check-.*\.mjs$/.test(f) && f !== "check-scope.mjs").sort()
    : [];
for (const c of checks) {
    if (ALLEEN_PADEN && c !== "check-lexicon.mjs") continue;
    const naam = c.replace(/\.mjs$/, "");
    if (fs.existsSync(path.join(checksDir, "fixtures", naam))) {
        const z = spawnSync(process.execPath, [path.join(checksDir, c), "--zelftest"], { cwd: root, encoding: "utf8" });
        if (z.status !== 0) {
            fouten.push(`${naam} --zelftest:\n` + kort((z.stdout || "") + (z.stderr || "")));
            continue;
        }
    }
    const r = spawnSync(process.execPath, [path.join(checksDir, c)], { cwd: root, encoding: "utf8" });
    if (r.status !== 0) fouten.push(`${naam}:\n` + kort((r.stdout || "") + (r.stderr || "")));
    else meldingen.push(`${naam}: groen`);
}

// 3. Build en tests
if (!ALLEEN_PADEN) {
    const prefixes = cfg.codePrefixes || ["server/", "scripts/", "client/"];
    const code = CI || gewijzigdeBestanden(root, { ongecommit: !PUSH }).some((f) => prefixes.some((p) => f.startsWith(p)));
    if (!cfg.bevestigd) {
        meldingen.push("build en tests: overgeslagen. De commando's in docs/ascendia/verify.config.json zijn nog niet bevestigd (taak 'aannames' in release 0).");
    } else if (!code) {
        meldingen.push("build en tests: overgeslagen; geen code gewijzigd");
    } else if (run("build", cfg.build.cmd, cfg.build.cwd)) {
        const testDir = path.join(root, cfg.test.cwd, cfg.test.dir);
        const re = new RegExp(cfg.test.patroon);
        const files = fs.existsSync(testDir) ? fs.readdirSync(testDir).filter((f) => re.test(f)).sort() : [];
        if (!files.length) meldingen.push("tests: er zijn nog geen Ascendia-tests");
        else run(`tests (${files.length} bestanden)`, `${cfg.test.cmd} ${files.map((f) => `"${cfg.test.dir}/${f}"`).join(" ")}`, cfg.test.cwd);
    }
}

const ok = fouten.length === 0;
const uitvoer = ok
    ? meldingen.map((m) => `ok  ${m}`).join("\n") + "\n"
    : `verify.mjs: ${fouten.length} probleem/problemen\n\n` + fouten.join("\n\n") + "\n";
if (STOP && cacheFile) {
    try {
        fs.writeFileSync(cacheFile, JSON.stringify({ sleutel, ok, uitvoer }));
    } catch {}
}
if (ok) {
    process.stdout.write(uitvoer);
    process.exit(0);
}
process.stderr.write(uitvoer);
process.exit(STOP ? 2 : 1);
