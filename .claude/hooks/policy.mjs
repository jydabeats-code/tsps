// Padenbeleid van Ascendia: één plek die beslist welk bestand in welke situatie gewijzigd mag worden.
// Gebruikt door de hooks (tijdens een sessie), door scripts/ascendia/verify.mjs en door CI.
// Dit bestand staat onder .claude/ en is daardoor nooit door Claude Code te bewerken.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Geheimen en saves: nooit, in geen enkele situatie.
export const GEHEIM = [".env", ".env.*", "server/data/saves/**"];
export const GEHEIM_UITZONDERING = [".env.example"];
// De regels zelf. Alleen op een branch eigenaar/..., en elke bewerking vraagt het akkoord van de eigenaar.
export const NOOIT = [".claude/**", ".gitignore", "CODEOWNERS", ".github/CODEOWNERS", ".github/workflows/ascendia-guard.yml"];
// Het ontwerp, de roadmap en de kaarten. Alleen op een branch eigenaar/..., met akkoord van de eigenaar.
export const EIGENAAR = ["docs/ascendia/**", "server/plugins/ascendia/data/design/**"];
// Alleen als de taakkaart het pad noemt, en dan met akkoord van de eigenaar per bewerking.
export const KERN = ["scripts/ascendia/**", ".github/**", "server/src/main/**"];
// Altijd toegestaan voor Claude Code.
export const ALTIJD = ["notes/ascendia/**"];
// Niet-gecommitte bestanden die de server of de testtools zelf wegschrijven.
export const LOOPTIJD = ["exports/**", "server/exports/**", "**/*.log"];

export function globToRegExp(glob) {
    let re = "";
    for (let i = 0; i < glob.length; i++) {
        const c = glob[i];
        if (c === "*") {
            if (glob[i + 1] === "*") {
                i++;
                if (glob[i + 1] === "/") {
                    i++;
                    re += "(?:.*/)?";
                } else {
                    re += ".*";
                }
            } else {
                re += "[^/]*";
            }
        } else if (c === "?") {
            re += "[^/]";
        } else {
            re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
        }
    }
    return new RegExp("^" + re + "$");
}

export function matchAny(rel, globs) {
    return globs.some((g) => globToRegExp(g).test(rel));
}

export function git(root, args) {
    // The log of main is several MB (TSPS history); the default 1 MB buffer made status.mjs see no task as done.
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 * 1024 * 1024 }).trim();
}

export function repoRoot(dir) {
    let d = dir;
    while (d && !fs.existsSync(d)) d = path.dirname(d);
    try {
        return git(d || process.cwd(), ["rev-parse", "--show-toplevel"]);
    } catch {
        return null;
    }
}

export function isAscendiaRepo(root) {
    return !!root && fs.existsSync(path.join(root, "docs/ascendia/tasks/index.json"));
}

export function readJson(file, fallback) {
    try {
        return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
        return fallback;
    }
}

export function currentBranch(root) {
    if (process.env.ASCENDIA_BRANCH) return process.env.ASCENDIA_BRANCH;
    try {
        return git(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
    } catch {
        return "";
    }
}

// asc/R1-027a-vexa -> { soort: "taak", id: "R1-027", fase: "a" }
export function parseBranch(branch) {
    const m = /^asc\/(R\d-\d{3})([ab])?-[a-z0-9-]+$/.exec(branch || "");
    if (m) return { soort: "taak", id: m[1], fase: m[2] || "", branch };
    if (/^sync\/[A-Za-z0-9._-]+$/.test(branch || "")) return { soort: "sync", branch };
    if (/^eigenaar\/[A-Za-z0-9._\/-]+$/.test(branch || "")) return { soort: "eigenaar", branch };
    return { soort: "anders", branch: branch || "" };
}

// opts.modus:
//   "bewerken"  een bewerking die Claude Code nu wil doen (PreToolUse-hook)
//   "stop"      de sessie wil afronden: alles wat de branch veranderde, ook wat nog niet gecommit is
//   "push"      vlak voor git push of een pull request: alleen wat gecommit is, met de regels van CI
//   "ci"        op een pull request
export function loadContext(root, opts = {}) {
    const index = readJson(path.join(root, "docs/ascendia/tasks/index.json"), { taken: [] });
    const beschermd = readJson(path.join(root, "docs/ascendia/beschermd.json"), { gegenereerd: [] });
    const branch = parseBranch(opts.branch ?? currentBranch(root));
    const taak = branch.soort === "taak" ? index.taken.find((t) => t.id === branch.id) : null;
    return {
        root,
        index,
        gegenereerd: beschermd.gegenereerd || [],
        branch,
        taak,
        modus: opts.modus || "bewerken",
    };
}

export function taakPaden(ctx) {
    const t = ctx.taak;
    if (!t) return [];
    const tweeFasen = t.fasen.includes("a");
    if (ctx.branch.fase === "a") return tweeFasen && t.spec ? [t.spec] : [];
    if (tweeFasen && ctx.branch.fase !== "b") return [];
    if (!tweeFasen && ctx.branch.fase !== "") return [];
    return t.paden || [];
}

// Beslist over één pad (relatief aan de hoofdmap, met /).
// Geeft { ok: true }, { ok: false, reden } of, alleen bij "bewerken", { ok: false, vraag: true, reden }:
// dan vraagt Claude Code de eigenaar om akkoord.
export function beoordeel(rel, ctx) {
    const m = ctx.modus;
    const streng = m === "ci" || m === "push";
    const b = ctx.branch;

    // Achteraf nalopen in de sessie doen we alleen voor taken. Op andere branches werkt de eigenaar zelf.
    if (m === "stop" && b.soort !== "taak") return { ok: true };

    if (matchAny(rel, GEHEIM) && !matchAny(rel, GEHEIM_UITZONDERING)) {
        return { ok: false, reden: `'${rel}' bevat geheimen of spelersgegevens. Dat raakt Claude Code nooit aan.` };
    }
    if (matchAny(rel, NOOIT)) {
        if (streng && b.soort === "eigenaar") return { ok: true };
        if (streng && b.soort === "sync" && !rel.startsWith(".claude/") && rel !== ".github/workflows/ascendia-guard.yml") {
            return { ok: true };
        }
        if (m === "bewerken" && b.soort === "eigenaar") {
            return { ok: false, vraag: true, reden: `'${rel}' hoort bij de regels voor Claude Code zelf. Akkoord om dit te wijzigen?` };
        }
        return {
            ok: false,
            reden: `'${rel}' hoort bij de regels voor Claude Code. Dat kan alleen op een branch 'eigenaar/<naam>', met akkoord van de eigenaar.`,
        };
    }
    if (matchAny(rel, EIGENAAR)) {
        if (streng && b.soort === "eigenaar") return { ok: true };
        if (m === "bewerken" && b.soort === "eigenaar") {
            return { ok: false, vraag: true, reden: `'${rel}' hoort bij het ontwerp of de roadmap. Akkoord om dit te wijzigen?` };
        }
        return {
            ok: false,
            reden: `'${rel}' hoort bij het ontwerp of de roadmap. Dat kan alleen op een branch 'eigenaar/<naam>', met akkoord van de eigenaar. Schrijf tijdens een taak je voorstel in notes/ascendia/.`,
        };
    }
    if (matchAny(rel, ALTIJD)) return { ok: true };
    if (b.soort === "sync") return { ok: true };
    if (matchAny(rel, ctx.gegenereerd)) {
        return { ok: false, reden: `'${rel}' is een gegenereerd bestand en wordt nooit met de hand bewerkt (regel van TSPS).` };
    }
    if (b.soort === "eigenaar") {
        if (rel.startsWith("specs/ascendia/")) return { ok: true };
        return { ok: false, reden: `Een eigenaar-branch is voor het ontwerp, de roadmap en de kaarten. '${rel}' hoort bij een taak.` };
    }
    if (b.soort !== "taak") {
        return {
            ok: false,
            reden: `Op branch '${b.branch}' loopt geen taak. Start er één met 'node scripts/ascendia/start.mjs <id>'. Zonder taak is alleen notes/ascendia/ te wijzigen.`,
        };
    }
    if (!ctx.taak) return { ok: false, reden: `Taak ${b.id} staat niet in docs/ascendia/tasks/index.json.` };
    const paden = taakPaden(ctx);
    if (!matchAny(rel, paden)) {
        const t = ctx.taak;
        const faseBestaat = t.fasen.includes(b.fase);
        const lijst = paden.length
            ? paden.map((p) => `  - ${p}`).join("\n")
            : faseBestaat
              ? "  (geen eigen paden: deze taak schrijft alleen in notes/ascendia/)"
              : `  (geen: fase '${b.fase || "zonder letter"}' bestaat niet voor deze taak; de fasen zijn ${t.fasen.map((f) => f || "zonder letter").join(" en ")})`;
        return {
            ok: false,
            reden: `'${rel}' staat niet onder 'Mag wijzigen' van ${b.id}${b.fase ? " fase " + b.fase : ""}. Toegestaan:\n${lijst}\n  - notes/ascendia/**\nHeeft de taak dit pad echt nodig, stop dan en leg het aan de eigenaar voor.`,
        };
    }
    if (matchAny(rel, KERN) && m === "bewerken") {
        return { ok: false, vraag: true, reden: `'${rel}' hoort bij de controles, CI of de kern van TSPS. De kaart staat het toe; akkoord?` };
    }
    return { ok: true };
}

export function hoofdRef(root) {
    for (const ref of ["origin/main", "main", "origin/master", "master"]) {
        try {
            git(root, ["rev-parse", "--verify", "--quiet", ref]);
            return ref;
        } catch {}
    }
    return null;
}

// Wat deze branch verandert ten opzichte van de hoofdbranch.
// Met ongecommit: true ook wat nog niet gecommit is (gewijzigd en nieuw), behalve looptijd-bestanden.
export function gewijzigdeBestanden(root, opts = {}) {
    const set = new Set();
    const add = (out, filter) =>
        out
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean)
            .filter((f) => !filter || filter(f))
            .forEach((f) => set.add(f));
    const ref = hoofdRef(root);
    // --no-renames: a renamed file counts under its old name too, or a protected file could be moved away unseen (R0-006).
    try {
        if (ref) add(git(root, ["diff", "--name-only", "--no-renames", `${ref}...HEAD`]));
    } catch {}
    if (opts.ongecommit) {
        try {
            add(git(root, ["diff", "--name-only", "--no-renames", "HEAD"]));
        } catch {}
        try {
            add(git(root, ["ls-files", "--others", "--exclude-standard"]), (f) => !matchAny(f, LOOPTIJD));
        } catch {}
    }
    return [...set].sort();
}

export function controleerPaden(root, opts = {}) {
    const ctx = loadContext(root, opts);
    const bestanden = opts.bestanden || gewijzigdeBestanden(root, { ongecommit: ctx.modus === "stop" || ctx.modus === "bewerken" });
    const fouten = [];
    for (const rel of bestanden) {
        const r = beoordeel(rel, ctx);
        if (!r.ok) fouten.push(r.reden);
    }
    return { ctx, fouten, bestanden };
}
