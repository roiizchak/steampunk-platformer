// level-07 geometry, in TILES — World 2, the Rooftops (Phase 14). Vent Stacks: steam vents.
//
// A vent launches whoever walks into its plume. Each tower is 10 tiles sheer on the side you meet it —
// past even the double jump — so the vent is the only way up; its far side steps down so the level
// still walks backwards. The second vent breathes (on half of every 2.5 s) and the third tower is two
// vents stacked.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): a single jump clears 6.75 tiles of
// gap and 4.5 of rise; with the air jump, 10.5 and 7.5. World 2 gaps are 8–9 tiles and steps 6, so the
// steam boots are NEEDED and still inside their measured reach with margin.

const G = 21;

export const level07 = {
  id: 'level-07',
  abilities: 'doubleJump',
  intro: 'STEAM VENTS  ·  walk into the plume and ride it up',
  widthTiles: 140,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [{ fromCol: 44, toCol: 51 }],
  platforms: [
    { fromCol: 24, toCol: 29, row: 11, rows: 10 },
    { fromCol: 30, toCol: 34, row: 16, rows: 5 },
    { fromCol: 60, toCol: 65, row: 11, rows: 10 },
    { fromCol: 66, toCol: 70, row: 16, rows: 5 },
    // A 1-tile last step, so the floor beyond is not WALLED on both sides — pitDetect would spike it.
    // Three rows (20–22, sunk into the ground) so its thickness margin matches World 1's 5.58×.
    { fromCol: 71, toCol: 73, row: 20, rows: 3 },
    { fromCol: 92, toCol: 101, row: 11, rows: 10 },
    { fromCol: 102, toCol: 106, row: 3, rows: 18 },
    { fromCol: 107, toCol: 109, row: 8, rows: 13 },
    { fromCol: 110, toCol: 112, row: 13, rows: 8 },
    { fromCol: 113, toCol: 115, row: 17, rows: 4 },
  ],
  spikes: [
    { fromCol: 12, toCol: 14, row: G - 1 },
    { fromCol: 37, toCol: 38, row: G - 1 },
    { fromCol: 128, toCol: 129, row: G - 1 },
  ],
  vents: [
    { fromCol: 22, toCol: 23, row: G, launch: 40 },
    { fromCol: 58, toCol: 59, row: G, launch: 40, period: 150, onTicks: 75 },
    { fromCol: 90, toCol: 91, row: G, launch: 40 },
    { fromCol: 100, toCol: 101, row: 11, launch: 40 },
  ],
  enemies: [
    { slug: 'rust-scavenger', fromCol: 76, toCol: 82, standRow: G, tilesTall: 2.5 },
    { slug: 'brass-sentry', fromCol: 94, toCol: 97, standRow: 11, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 119, toCol: 126, standRow: G, tilesTall: 2.5 },
  ],
  gears: [
    { col: 10, row: 20 }, { col: 23, row: 14 }, { col: 29, row: 9 }, { col: 45, row: 16 },
    { col: 59, row: 14 }, { col: 65, row: 9 }, { col: 91, row: 14 }, { col: 101, row: 6 },
    { col: 101, row: 1 }, { col: 128, row: 17 },
  ],
  checkpoints: [{ col: 40, row: G }, { col: 85, row: G }, { col: 117, row: G }],
  spawnCol: 6,
  goal: { col: 132, row: G, tilesWide: 2, tilesTall: 3 },
};
