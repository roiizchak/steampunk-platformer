// level-08 geometry, in TILES — World 2, the Rooftops (Phase 14). Crumbling Grates.
//
// Pits too wide for any jump, bridged by brass grates that shake and drop half a second after you
// land on them (0.75 s), and come back three seconds later. Keep moving. The second pit's grates climb.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): a single jump clears 6.75 tiles of
// gap and 4.5 of rise; with the air jump, 10.5 and 7.5. World 2 gaps are 8–9 tiles and steps 6, so the
// steam boots are NEEDED and still inside their measured reach with margin.

const G = 21;

// 45 ticks: a full-speed run across a 3-tile grate takes 32, so a player who keeps moving never drops.
const crumble = { crumbleTicks: 45, respawnTicks: 180 };

export const level08 = {
  id: 'level-08',
  abilities: 'doubleJump',
  intro: 'CRUMBLING GRATES  ·  they drop soon after you land  ·  keep moving',
  widthTiles: 150,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 20, toCol: 35 },
    { fromCol: 50, toCol: 70 },
    { fromCol: 92, toCol: 115 },
  ],
  platforms: [{ fromCol: 78, toCol: 83, row: 17, rows: 4 }],
  spikes: [
    { fromCol: 10, toCol: 11, row: G - 1 },
    { fromCol: 133, toCol: 135, row: G - 1 },
  ],
  ledges: [
    { fromCol: 22, toCol: 24, row: G, ...crumble },
    { fromCol: 27, toCol: 29, row: G, ...crumble },
    { fromCol: 32, toCol: 34, row: G, ...crumble },
    { fromCol: 52, toCol: 54, row: 19, ...crumble },
    { fromCol: 57, toCol: 59, row: 17, ...crumble },
    { fromCol: 62, toCol: 64, row: 17, ...crumble },
    { fromCol: 67, toCol: 69, row: 19, ...crumble },
    { fromCol: 94, toCol: 96, row: 20, ...crumble },
    { fromCol: 99, toCol: 101, row: 18, ...crumble },
    { fromCol: 104, toCol: 106, row: 18, ...crumble },
    { fromCol: 109, toCol: 111, row: 20, ...crumble },
  ],
  enemies: [
    { slug: 'rust-scavenger', fromCol: 39, toCol: 46, standRow: G, tilesTall: 2.5 },
    { slug: 'brass-sentry', fromCol: 79, toCol: 82, standRow: 17, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 122, toCol: 130, standRow: G, tilesTall: 2.5 },
  ],
  gears: [
    { col: 9, row: 19 }, { col: 28, row: 19 }, { col: 36, row: 18 }, { col: 56, row: 14 },
    { col: 63, row: 15 }, { col: 77, row: 17 }, { col: 100, row: 16 }, { col: 107, row: 15 },
    { col: 110, row: 18 }, { col: 139, row: 19 },
  ],
  checkpoints: [{ col: 38, row: G }, { col: 74, row: G }, { col: 118, row: G }],
  spawnCol: 6,
  goal: { col: 142, row: G, tilesWide: 2, tilesTall: 3 },
};
