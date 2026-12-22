// level-10 geometry, in TILES — World 2, the Rooftops (Phase 14). Rooftop Gauntlet: everything World 2 taught.
//
// Air-jump gaps, a breathing vent, a crumbling bridge, a lift and a ferry, in that order, with more
// enemies than any level before it. Four checkpoints, because the route is long.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): a single jump clears 6.75 tiles of
// gap and 4.5 of rise; with the air jump, 10.5 and 7.5. World 2 gaps are 8–9 tiles and steps 6, so the
// steam boots are NEEDED and still inside their measured reach with margin.

const G = 21;

const crumble = { crumbleTicks: 40, respawnTicks: 180 };

export const level10 = {
  id: 'level-10',
  abilities: 'doubleJump',
  intro: 'THE GAUNTLET  ·  green valves are checkpoints  ·  good luck',
  widthTiles: 190,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 22, toCol: 29 },
    { fromCol: 64, toCol: 81 },
    { fromCol: 100, toCol: 102 },
    { fromCol: 130, toCol: 147 },
  ],
  platforms: [
    { fromCol: 34, toCol: 39, row: 15, rows: 6 },
    // A 1-tile step, so the vent floor is not walled on both sides (pitDetect would spike it).
    // Three rows (20–22, sunk into the ground) so its thickness margin matches World 1's 5.58×.
    { fromCol: 40, toCol: 41, row: 20, rows: 3 },
    { fromCol: 48, toCol: 53, row: 11, rows: 10 },
    { fromCol: 54, toCol: 58, row: 16, rows: 5 },
    { fromCol: 103, toCol: 114, row: 9, rows: 12 },
    { fromCol: 115, toCol: 118, row: 13, rows: 8 },
    { fromCol: 119, toCol: 122, row: 17, rows: 4 },
  ],
  spikes: [
    // Never just before a pit edge: jumping these must not land you in the next gap.
    { fromCol: 162, toCol: 163, row: G - 1 },
    { fromCol: 176, toCol: 178, row: G - 1 },
  ],
  vents: [{ fromCol: 46, toCol: 47, row: G, launch: 40, period: 120, onTicks: 60 }],
  ledges: [
    { fromCol: 66, toCol: 68, row: G, ...crumble },
    { fromCol: 71, toCol: 73, row: 19, ...crumble },
    { fromCol: 76, toCol: 78, row: 19, ...crumble },
    { fromCol: 100, toCol: 102, row: G, travelY: -12.5, period: 400 },
    { fromCol: 130, toCol: 132, row: G, travelX: 15, period: 400 },
  ],
  enemies: [
    { slug: 'rust-scavenger', fromCol: 8, toCol: 16, standRow: G, tilesTall: 2.5 },
    { slug: 'brass-sentry', fromCol: 35, toCol: 38, standRow: 15, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 85, toCol: 94, standRow: G, tilesTall: 2.5 },
    { slug: 'brass-sentry', fromCol: 106, toCol: 111, standRow: 9, tilesTall: 2 },
    { slug: 'rust-scavenger', fromCol: 152, toCol: 160, standRow: G, tilesTall: 2.5 },
    { slug: 'brass-sentry', fromCol: 166, toCol: 172, standRow: G, tilesTall: 2 },
  ],
  gears: [
    { col: 4, row: 20 }, { col: 25, row: 16 }, { col: 31, row: 17 }, { col: 47, row: 14 },
    { col: 53, row: 9 }, { col: 72, row: 17 }, { col: 73, row: 15 }, { col: 101, row: 14 },
    { col: 104, row: 8 }, { col: 138, row: 19 }, { col: 163, row: 17 }, { col: 177, row: 17 },
  ],
  checkpoints: [{ col: 42, row: G }, { col: 84, row: G }, { col: 125, row: G }, { col: 150, row: G }],
  spawnCol: 4,
  goal: { col: 182, row: G, tilesWide: 2, tilesTall: 3 },
};
