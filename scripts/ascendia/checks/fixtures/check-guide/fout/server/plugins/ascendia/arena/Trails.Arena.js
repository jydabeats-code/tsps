// Example for check-guide --zelftest: ids used twice. Every mistake is in verwacht.json.
const FIRST_TRAIL = {
  id: "arena.first",
  name: "First blood",
  ascension: 2,
  steps: [
    { id: "arena.first.one", type: "counter", teller: "kills.total", aantal: 1, tekst_en: "Win one fight" },
    { id: "asc1.kills", type: "counter", teller: "kills.total", aantal: 10, tekst_en: "Defeat ten monsters" },
  ],
};

const SECOND_TRAIL = {
  id: "arena.first",
  name: "First blood, again",
  ascension: 2,
  steps: [{ id: "arena.first.one", type: "flag", vlag: "arena-won", tekst_en: "Win once more" }],
};

const ARENA_AGAIN = {
  id: "arena",
  alwaysOpen: true,
  name: "Arena",
  description: "The arena, a second time.",
  reward: "Glory.",
  destination: { x: 3100, y: 3530 },
};

module.exports = { FIRST_TRAIL, SECOND_TRAIL, ARENA_AGAIN };
