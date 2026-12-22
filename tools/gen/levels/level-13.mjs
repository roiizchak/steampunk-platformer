// level-13 geometry, in TILES — World 3, the Clocktower (Phase 14B). Gear Train: belts, grates and drops.
//
// A conveyor belt carries the player over the first pit, crumbling grates bridge the second, and two
// dash drops close it out, with a drone over each.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): the air jump clears 10.5 tiles,
// the dash at the apex after it 14.5 (16.25 at its best timing), the dash alone at most 12.25. World 3's
// dash gaps are 11–12 tiles: wider than the air jump, inside the air jump + dash with margin.

const G = 21;

export const level13 = {
  id: 'level-13',
  abilities: 'doubleJump,dash',
  intro: 'GEAR TRAIN  ·  belts carry you  ·  grates drop  ·  dash the wide gaps',
  widthTiles: 170,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 20, toCol: 35 },
    { fromCol: 50, toCol: 60 },
    { fromCol: 80, toCol: 100 },
    { fromCol: 120, toCol: 131 },
  ],
  // A 3-row step before the first grate run: one rise to climb, and the shape the rise gate measures.
  platforms: [{ fromCol: 40, toCol: 44, row: 18, rows: 3 }],
  spikes: [
    { fromCol: 12, toCol: 13, row: G - 1 },
    { fromCol: 108, toCol: 109, row: G - 1 },
    { fromCol: 148, toCol: 149, row: G - 1 },
  ],
  ledges: [
    { fromCol: 20, toCol: 35, row: G, belt: 3 },
    { fromCol: 80, toCol: 82, row: G, crumbleTicks: 45, respawnTicks: 180 },
    { fromCol: 85, toCol: 87, row: G, crumbleTicks: 45, respawnTicks: 180 },
    { fromCol: 90, toCol: 92, row: G, crumbleTicks: 45, respawnTicks: 180 },
    { fromCol: 95, toCol: 97, row: G, crumbleTicks: 45, respawnTicks: 180 },
  ],
  drones: [
    { col: 64, row: 17, travelX: 6, period: 240 },
    { col: 136, row: 17, travelX: 8, period: 300 },
  ],
  enemies: [{ slug: 'rust-scavenger', fromCol: 157, toCol: 162, standRow: G, tilesTall: 2.5 }],
  gears: [
    { col: 9, row: 20 }, { col: 26, row: 20 }, { col: 32, row: 20 }, { col: 52, row: 14 },
    { col: 57, row: 11 }, { col: 82, row: 17 }, { col: 93, row: 18 }, { col: 122, row: 14 },
    { col: 130, row: 12 }, { col: 154, row: 19 },
  ],
  checkpoints: [{ col: 45, row: G }, { col: 72, row: G }, { col: 112, row: G }, { col: 140, row: G }],
  spawnCol: 6,
  goal: { col: 166, row: G, tilesWide: 2, tilesTall: 3 },
};
