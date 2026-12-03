/**
 * Fixed id blocks for Ascendia's custom content. Items follow the design's id-blokken.json; NPCs,
 * objects and models get blocks from data/id-blokken.json: the task with the n-th item block gets
 * the n-th block of every kind. Ids below the first block of a kind stay TSPS's own.
 *
 * Once every plugin has loaded, an Ascendia custom id outside its kind's blocks, or a custom id
 * used twice, stops the start (Startup.Ascendia).
 *
 *   "ascendia:info" { player, lines }   -> adds the blocks line
 */
const fs = require("fs");
const path = require("path");
const DesignData = require("./DesignData.Ascendia");
const CORE_BLOCKS = require("./data/id-blokken.json");
const { stopStartup } = require("./Startup.Ascendia");

const KINDS = ["item", "npc", "object", "model"];
/** A cache definition's kind, as data/id-blokken.json names it. */
const KIND_OF_DEFINITION = { item: "item", npc: "npc", loc: "object" };
const LABELS = { item: "Item", npc: "NPC", object: "Object", model: "Model" };

let api;

/** The blocks of every kind: { item: [{ taak, sleutel, van, tot }], npc: [...], object: [...], model: [...] }. */
function blocksFor(designBlocks, coreBlocks) {
  const item = designBlocks.blokken.map(({ taak, sleutel, van, tot }) => ({ taak, sleutel, van, tot }));
  const blocks = { item };
  for (const kind of ["npc", "object", "model"]) {
    const { start, grootte } = coreBlocks[kind];
    blocks[kind] = item.map(({ taak, sleutel, van }) => {
      const index = (van - designBlocks.start) / designBlocks.grootte;
      return { taak, sleutel, van: start + index * grootte, tot: start + (index + 1) * grootte - 1 };
    });
  }
  return blocks;
}

const range = (list) => `${list[0].van}-${list.at(-1).tot}`;

/**
 * Every problem with the custom ids, as readable messages; empty when there is none.
 * itemRows are custom-items.json's rows (their `models` keys are model ids); definitions are
 * CacheDefinitions.getCustomDefinitions() rows ({ kind: "item" | "npc" | "loc", id }).
 */
function checkIds(itemRows, definitions, blocks) {
  const ids = { item: [], npc: [], object: [], model: [] };
  for (const row of itemRows) {
    ids.item.push(row.id);
    for (const model of Object.keys(row.models ?? {})) ids.model.push(Number(model));
  }
  for (const definition of definitions) {
    const kind = KIND_OF_DEFINITION[definition.kind];
    if (kind) ids[kind].push(definition.id);
  }
  const problems = [];
  for (const kind of KINDS) {
    const kindBlocks = blocks[kind];
    const first = Math.min(...kindBlocks.map((block) => block.van));
    const seen = new Set();
    for (const id of ids[kind]) {
      if (seen.has(id)) problems.push(`${LABELS[kind]} id ${id} is used twice`);
      seen.add(id);
      if (id >= first && !kindBlocks.some((block) => id >= block.van && id <= block.tot)) {
        problems.push(`${LABELS[kind]} id ${id} is not in any Ascendia ${kind} block (${range(kindBlocks)})`);
      }
    }
  }
  return problems;
}

/** custom-items.json as written, so an id used twice is seen even when the item loader refused it. */
function customItemRows() {
  const file = path.resolve(process.cwd(), api.core.GameConstants.DEFINITIONS_DIRECTORY, "custom-items.json");
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  return Array.isArray(parsed) ? parsed : Object.values(parsed ?? {});
}

function currentBlocks() {
  const design = DesignData.getDesign();
  if (!design) throw new Error("the design data has not loaded");
  return blocksFor(design.idBlocks, CORE_BLOCKS);
}

function checkCustomIds() {
  let problems;
  try {
    problems = checkIds(customItemRows(), api.core.CacheDefinitions.getCustomDefinitions(), currentBlocks());
  } catch (error) {
    problems = [`The custom ids could not be checked: ${error.message}`];
  }
  if (problems.length) {
    stopStartup("Custom ids do not follow Ascendia's id blocks", problems);
    return;
  }
  console.info("[ascendia] Custom ids checked: every Ascendia id is inside its block.");
}

function reportInfo(request) {
  if (!DesignData.getDesign()) return;
  const blocks = currentBlocks();
  const kinds = KINDS.map((kind) => `${LABELS[kind].toLowerCase()}s ${range(blocks[kind])}`).join(", ");
  request.lines.push(`Id blocks: ${blocks.item.length} per kind; ${kinds}.`);
}

function register(pluginApi) {
  api = pluginApi;
  api.onCustomEvent("plugins:loaded", checkCustomIds);
  api.onCustomEvent("ascendia:info", reportInfo);
}

module.exports = { register, blocksFor, checkIds };
