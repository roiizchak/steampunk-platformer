// level-12 geometry, in TILES — World 3, the Clocktower (Phase 14B). Drone Alley: the flying enemy.
//
// Steam drones patrol the air over the route. One swing brings one down; the alternative is timing the
// jump under it. Two dash drops and an air-jump drop between them.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): the air jump clears 10.5 tiles,
// the dash at the apex after it 14.5 (16.25 at its best timing), the dash alone at most 12.25. World 3's
// dash gaps are 11–12 tiles: wider than the air jump, inside the air jump + dash with margin.

const G = 21;

export const level12 = {
  id: 'level-12',
  abilities: 'doubleJump,dash',
  intro: 'STEAM DRONES  ·  one swing (F or L) brings a drone down',
  widthTiles: 160,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 30, toCol: 40 },
    { fromCol: 90, toCol: 98 },
    { fromCol: 120, toCol: 130 },
  ],
  platforms: [{ fromCol: 60, toCol: 66, row: 16, rows: 5 }],
  spikes: [
    { fromCol: 12, toCol: 13, row: G - 1 },
    { fromCol: 108, toCol: 109, row: G - 1 },
  ],
  drones: [
    { col: 18, row: 17, travelX: 8, period: 240 },
    { col: 48, row: 16, travelX: 8, period: 300 },
    { col: 76, row: 17, travelY: -3, period: 120 },
    { col: 102, row: 17, travelX: 4, period: 200 },
    { col: 136, row: 17, travelX: 8, period: 240, offset: 120 },
  ],
  enemies: [
    { slug: 'brass-sentry', fromCol: 61, toCol: 65, standRow: 16, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 145, toCol: 151, standRow: G, tilesTall: 2.5 },
  ],
  gears: [
    { col: 9, row: 20 }, { col: 24, row: 20 }, { col: 32, row: 14 }, { col: 37, row: 11 },
    { col: 56, row: 20 }, { col: 70, row: 20 }, { col: 92, row: 14 }, { col: 114, row: 20 },
    { col: 122, row: 14 }, { col: 140, row: 20 },
  ],
  checkpoints: [{ col: 45, row: G }, { col: 100, row: G }, { col: 134, row: G }],
  spawnCol: 6,
  goal: { col: 154, row: G, tilesWide: 2, tilesTall: 3 },
};
