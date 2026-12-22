// level-06 geometry, in TILES — World 2, the Rooftops (Phase 14). Steam Boots: the double jump.
//
// Introduces the air jump with nothing else new: three gaps too wide for one jump and steps too tall
// for one, each symmetric so the level walks both ways. A checkpoint after each idea.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): a single jump clears 6.75 tiles of
// gap and 4.5 of rise; with the air jump, 10.5 and 7.5. World 2 gaps are 8–9 tiles and steps 6, so the
// steam boots are NEEDED and still inside their measured reach with margin.

const G = 21;

export const level06 = {
  id: 'level-06',
  abilities: 'doubleJump',
  intro: 'STEAM BOOTS  ·  press JUMP again in mid-air to jump twice',
  widthTiles: 130,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 26, toCol: 33 },
    { fromCol: 60, toCol: 68 },
    { fromCol: 106, toCol: 113 },
  ],
  platforms: [
    { fromCol: 40, toCol: 48, row: 15, rows: 6 },
    { fromCol: 84, toCol: 89, row: 15, rows: 6 },
    { fromCol: 90, toCol: 95, row: 9, rows: 12 },
    { fromCol: 96, toCol: 101, row: 15, rows: 6 },
  ],
  // Floor spikes, each with two clear tiles either side (hazardClearance.mjs).
  spikes: [
    // Not on a landing, and not just before a pit: jumping a run must land you on floor.
    { fromCol: 12, toCol: 13, row: G - 1 },
    { fromCol: 118, toCol: 120, row: G - 1 },
  ],
  enemies: [
    { slug: 'brass-sentry', fromCol: 42, toCol: 46, standRow: 15, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 72, toCol: 78, standRow: G, tilesTall: 2.5 },
  ],
  gears: [
    { col: 10, row: 20 }, { col: 18, row: 19 }, { col: 28, row: 14 }, { col: 29, row: 14 },
    { col: 40, row: 14 }, { col: 62, row: 14 }, { col: 92, row: 7 }, { col: 93, row: 7 },
    { col: 108, row: 15 }, { col: 119, row: 17 },
  ],
  checkpoints: [{ col: 51, row: G }, { col: 80, row: G }, { col: 116, row: G }],
  spawnCol: 6,
  goal: { col: 124, row: G, tilesWide: 2, tilesTall: 3 },
};
