// Stop-hook. Draait als Claude Code zijn beurt wil afronden.
// Op een taak- of sync-branch: loopt alle gewijzigde bestanden na tegen het padenbeleid (ook wat via de
// shell is gewijzigd) en draait scripts/ascendia/verify.mjs. Is iets rood, dan stuurt de hook Claude
// één keer terug met de reden (exit 2). Een tweede stop direct daarna laat hij door, zodat Claude de
// eigenaar iets kan vragen. Pushen en een pull request openen blijven geblokkeerd tot alles groen is.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { controleerPaden, isAscendiaRepo, repoRoot } from "./policy.mjs";

let input = {};
try {
    input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
} catch {}
if (input.stop_hook_active === true) process.exit(0);

const root = repoRoot(input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd());
if (!isAscendiaRepo(root)) process.exit(0);

const naslag =
    "\nLos dit op en rond daarna af. Moet je de eigenaar eerst iets vragen, leg dan uit wat er rood is en waarom, en stop opnieuw: dan laat deze hook je door. Pushen en een pull request openen blijven geblokkeerd tot alles groen is.\n";

const { ctx, fouten } = controleerPaden(root, { modus: "stop" });
if (fouten.length) {
    process.stderr.write(
        `Nog niet klaar: ${fouten.length} gewijzigd(e) bestand(en) vallen buiten wat deze taak mag.\n` +
            fouten.map((f) => `- ${f}`).join("\n") +
            "\nDraai deze wijzigingen terug (git restore of git checkout), of leg het aan de eigenaar voor." +
            naslag,
    );
    process.exit(2);
}

if (ctx.branch.soort !== "taak" && ctx.branch.soort !== "sync") process.exit(0);
const verify = path.join(root, "scripts/ascendia/verify.mjs");
if (!fs.existsSync(verify)) process.exit(0);

const r = spawnSync(process.execPath, [verify, "--stop"], { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
if (r.status === 0) process.exit(0);
const uit = ((r.stderr || "") + (r.stdout || "")).trim();
process.stderr.write("Nog niet klaar.\n" + (uit.length > 8000 ? uit.slice(0, 8000) + "\n..." : uit) + "\n" + naslag);
process.exit(2);
