// level-14 geometry, in TILES — World 3, the Clocktower (Phase 14B). The Long Climb: the wall jump.
//
// Everything at once, uphill: a vent onto a tower, air-jump steps, a lift beside a cliff, a ferry over
// a wide pit, and a last dash drop — with drones on the way up.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): the air jump clears 10.5 tiles,
// the dash at the apex after it 14.5 (16.25 at its best timing), the dash alone at most 12.25. World 3's
// dash gaps are 11–12 tiles: wider than the air jump, inside the air jump + dash with margin.

const G = 21;

export const level14 = {
  id: 'level-14',
  abilities: 'doubleJump,wallJump,dash',
  intro: 'GRIP GAUNTLETS  ·  jump against a wall, then jump again to kick off it  ·  climb the chimney',
  widthTiles: 170,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 46, toCol: 48 },
    { fromCol: 80, toCol: 95 },
    { fromCol: 125, toCol: 135 },
  ],
  platforms: [
    { fromCol: 24, toCol: 29, row: 11, rows: 10 },
    { fromCol: 30, toCol: 34, row: 16, rows: 5 },
    { fromCol: 49, toCol: 60, row: 9, rows: 12 },
    { fromCol: 61, toCol: 64, row: 13, rows: 8 },
    { fromCol: 65, toCol: 68, row: 17, rows: 4 },
    // The grip chimney: a wall hanging from row 10 (open below it, rows 17–20, so the player walks in)
    // and an 11-tile cliff three tiles beyond it. 11 tiles is past the air jump's 7.5: only wall kicks
    // climb it. A half-height step on the far side so the way down is not a blind 11-tile drop.
    { fromCol: 102, toCol: 103, row: 10, rows: 7 },
    { fromCol: 107, toCol: 114, row: 10, rows: 11 },
    { fromCol: 115, toCol: 118, row: 15, rows: 6 },
  ],
  spikes: [
    { fromCol: 12, toCol: 13, row: G - 1 },
    { fromCol: 150, toCol: 151, row: G - 1 },
  ],
  vents: [{ fromCol: 22, toCol: 23, row: G, launch: 40 }],
  ledges: [
    { fromCol: 46, toCol: 48, row: G, travelY: -12.5, period: 400 },
    { fromCol: 80, toCol: 82, row: G, travelX: 13, period: 360 },
  ],
  drones: [
    { col: 38, row: 17, travelX: 4, period: 200 },
    { col: 72, row: 17, travelX: 4, period: 200 },
    { col: 120, row: 17, travelX: 2, period: 200 },
  ],
  enemies: [
    { slug: 'brass-sentry', fromCol: 52, toCol: 57, standRow: 9, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 140, toCol: 146, standRow: G, tilesTall: 2.5 },
  ],
  gears: [
    { col: 9, row: 20 }, { col: 23, row: 14 }, { col: 29, row: 9 }, { col: 47, row: 14 },
    { col: 50, row: 8 }, { col: 63, row: 12 }, { col: 88, row: 19 }, { col: 104, row: 20 },
    { col: 127, row: 14 }, { col: 158, row: 20 },
  ],
  checkpoints: [{ col: 40, row: G }, { col: 74, row: G }, { col: 100, row: G }, { col: 138, row: G }],
  spawnCol: 6,
  goal: { col: 164, row: G, tilesWide: 2, tilesTall: 3 },
};
