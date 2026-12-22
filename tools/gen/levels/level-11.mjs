// level-11 geometry, in TILES — World 3, the Clocktower (Phase 14B). Pressure Valve: the dash.
//
// Introduces the dash with nothing else new: three drops too wide for the air jump alone, each with
// floor either side, and one 6-tile step the air jump still has to climb.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): the air jump clears 10.5 tiles,
// the dash at the apex after it 14.5 (16.25 at its best timing), the dash alone at most 12.25. World 3's
// dash gaps are 11–12 tiles: wider than the air jump, inside the air jump + dash with margin.

const G = 21;

export const level11 = {
  id: 'level-11',
  abilities: 'doubleJump,dash',
  intro: 'PRESSURE VALVE  ·  DASH (E or X)  ·  jump, jump again, then dash',
  widthTiles: 150,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 24, toCol: 34 },
    { fromCol: 60, toCol: 70 },
    { fromCol: 100, toCol: 111 },
  ],
  platforms: [{ fromCol: 44, toCol: 50, row: 15, rows: 6 }],
  spikes: [
    { fromCol: 12, toCol: 13, row: G - 1 },
    { fromCol: 84, toCol: 85, row: G - 1 },
    { fromCol: 128, toCol: 129, row: G - 1 },
  ],
  enemies: [{ slug: 'rust-scavenger', fromCol: 74, toCol: 80, standRow: G, tilesTall: 2.5 }],
  gears: [
    { col: 9, row: 20 }, { col: 26, row: 14 }, { col: 31, row: 11 }, { col: 46, row: 14 },
    { col: 55, row: 20 }, { col: 62, row: 14 }, { col: 90, row: 20 }, { col: 102, row: 14 },
    { col: 110, row: 12 }, { col: 135, row: 20 },
  ],
  checkpoints: [{ col: 40, row: G }, { col: 92, row: G }, { col: 118, row: G }],
  spawnCol: 6,
  goal: { col: 142, row: G, tilesWide: 2, tilesTall: 3 },
};
