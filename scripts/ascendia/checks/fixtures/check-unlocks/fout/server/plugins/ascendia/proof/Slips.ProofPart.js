// Fixture for check-unlocks --zelftest: guards and names that only look right. The comment above each
// call says why.
const SCREEN = 7804;
const HARD = Date.now() % 2 === 0;
const name = "Slips chest";

function mayEnter(api, player, key) {
  const request = { player, key, allowed: false };
  api.emitCustomEvent("ascendia:guard", request);
  return request.allowed;
}

function nameSlipsEntrances(request) {
  request.entrances.push(
    { kind: "object", name, key: "raid.proof" },
    { kind: "object", name: "Slips east gate", key: "raid.proof" },
    { kind: "object", name: HARD ? "Slips north door" : "Slips south door", key: "raid.proof" },
    { kind: "screen", group: SCREEN, key: "screen.proof" },
  );
}

function nameShrine(request) {
  request.entrances.push({ kind: "object", name: "Slips shrine", key: "raid.proof" });
}

function registerSlips(api) {
  api.onCustomEvent("ascendia:entrances", nameSlipsEntrances);
  // This listener answers the register's question for keys, not for entrances.
  api.onCustomEvent("ascendia:unlock-keys", nameShrine);
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Open.") });
  // Rule 2: Enter asks the guard, Search does not, and no entrance names the crate.
  api.onObjectInteraction("Slips crate", {
    Enter: ({ player }) => mayEnter(api, player, "raid.proof") && player.sendMessage("In."),
    Search: ({ player }) => player.sendMessage("Nothing."),
  });
  // Rule 2: the shrine is only named on the question for keys.
  api.onObjectInteraction("Slips shrine", { Pray: ({ player }) => player.sendMessage("Calm.") });
  // Rule 2: this is the east or the west gate, and only the east gate has an entrance.
  api.onObjectInteraction(HARD ? "Slips east gate" : "Slips west gate", { Enter: ({ player }) => player.sendMessage("In.") });
  // Rule 2: the entrance names the north or the south door, so it covers neither.
  api.onObjectInteraction("Slips north door", { Open: ({ player }) => player.sendMessage("Open.") });
  // Rule 2: onButton gets the button, not the screen, so the screen's entrance cannot cover it.
  api.onButton((SCREEN << 16) | 3, ({ player }) => player.sendMessage("Pressed."));
  // Rule 4: a typo in a key handed to a guard.
  api.onNpcInteraction("Slips guard", { "Talk-to": ({ player }) => mayEnter(api, player, "raid.prooof") && player.sendMessage("Pass.") });
}

function onChest(api, name) {
  // Rule 2: this `name` is the parameter, not the chest above.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Open.") });
}

function registerNorth(api) {
  const GATE = "Slips north gate";
  api.onCustomEvent("ascendia:entrances", (request) => {
    request.entrances.push({ kind: "object", name: GATE, key: "raid.proof" });
  });
  api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
}

function registerSouth(api) {
  const GATE = "Slips south gate";
  // Rule 2: the entrance names the GATE of registerNorth, not this one.
  api.onObjectInteraction(GATE, { Enter: ({ player }) => player.sendMessage("In.") });
}

const { DEV_PASS } = require("../dev/DevNames");

function nameDevEntrance(request) {
  // Rule 4: a dev key named in dev/, used outside dev/.
  request.entrances.push({ kind: "object", name: "Slips dev gate", key: DEV_PASS });
}

function vaultActions(api) {
  return {
    Open: ({ player }) => mayEnter(api, player, "raid.proof") && player.sendMessage("Gold."),
    Steal: ({ player }) => player.sendMessage("Gold."),
  };
}

function registerVault(api) {
  // Rule 2: Talk-to asks the guard, Pickpocket does not.
  api.onAnyNpcInteraction({
    "Talk-to": ({ player }) => mayEnter(api, player, "raid.proof") && player.sendMessage("Hi."),
    Pickpocket: ({ player }) => player.sendMessage("Coins."),
  });
  // Rule 2: the options come from a call; that Open asks the guard says nothing about Steal.
  api.onObjectInteraction("Slips vault", vaultActions(api));
  // Rule 2: the same, spread into an object.
  api.onObjectInteraction("Slips safe", { ...vaultActions(api) });
  // This listener may answer the question for keys instead.
  api.onCustomEvent(HARD ? "ascendia:entrances" : "ascendia:unlock-keys", (request) => {
    request.entrances.push({ kind: "object", name: "Slips altar", key: "raid.proof" });
  });
  // Rule 2: so the altar may have no entrance.
  api.onObjectInteraction("Slips altar", { Pray: ({ player }) => player.sendMessage("Calm.") });
}

function registerLids(api) {
  // Rule 4: the second name of a declaration is a key place too.
  const LIDS = 2, LID_KEY = "raid.prof", name = "Slips lid";
  // Rule 2: `name` is the third name of the declaration above, not the chest.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage(`Lid ${LIDS} of ${LID_KEY}.`) });
}

function registerTrapdoor(api) {
  let name;
  name = "Slips trapdoor";
  // Rule 2: `name` is declared here without a value; it is not the chest.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Down.") });
}

function registerHatch(api) {
  let name = "Slips chest";
  name = "Slips hatch";
  // Rule 2: `name` changes after it is declared, so the check cannot know it.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Up.") });
}

function registerWell(api, deep) {
  if (deep) {
    var name = "Slips well";
  }
  // Rule 2: a var holds in the whole function, so this `name` is the well, not the chest.
  api.onObjectInteraction(name, { Draw: ({ player }) => player.sendMessage("Water.") });
}

function registerGrate(api, hard) {
  // The key changes after it is declared, so every value it gets is a key.
  let grateKey = "raid.proof";
  // Rule 4: the second value is a typo.
  if (hard) grateKey = "raid.prooof";
  api.onObjectInteraction("Slips grate", { Open: ({ player }) => mayEnter(api, player, grateKey) && player.sendMessage("Open.") });
}

function registerBin(api) {
  let name = "Slips chest";
  [name] = ["Slips bin"];
  // Rule 2: `name` gets a new value through a pattern, so the check cannot know it.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Rubbish.") });
}

function registerChute(api, chute) {
  let name = "Slips chest";
  ({ name } = chute);
  // Rule 2: the same, through an object pattern.
  api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Down.") });
}

function registerCrates(api, crates) {
  let name = "Slips chest";
  // Rule 2: the loop gives `name` a new value each time.
  for (name of crates) api.onObjectInteraction(name, { Open: ({ player }) => player.sendMessage("Wood.") });
}

module.exports = {
  registerSlips,
  onChest,
  registerNorth,
  registerSouth,
  nameDevEntrance,
  registerVault,
  registerLids,
  registerTrapdoor,
  registerHatch,
  registerWell,
  registerGrate,
  registerBin,
  registerChute,
  registerCrates,
};
