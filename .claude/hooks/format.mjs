// PostToolUse-hook voor Edit en Write.
// Formatteert het bewerkte bestand met Prettier, maar alleen als Prettier lokaal geïnstalleerd is.
// TSPS levert Prettier niet mee; tot de verkenning uitwijst hoe TSPS formatteert, doet deze hook dus niets.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

let input = {};
try {
    input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
} catch {}
const file = input.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
if (!file || !/\.(js|cjs|mjs|ts|tsx|json|md)$/.test(file)) process.exit(0);

const bin = ["node_modules/.bin/prettier", "server/node_modules/.bin/prettier", "client/node_modules/.bin/prettier"]
    .map((p) => path.join(root, p))
    .find((p) => fs.existsSync(p));
if (!bin) process.exit(0);

spawnSync(bin, ["--write", "--ignore-unknown", file], { cwd: root, stdio: "ignore" });
process.exit(0);
