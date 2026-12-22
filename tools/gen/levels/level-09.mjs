// level-09 geometry, in TILES — World 2, the Rooftops (Phase 14). Piston Lifts.
//
// Moving ledges. A ferry crosses a pit too wide to jump; a piston lift climbs a 12-tile cliff and tops
// out half a tile ABOVE it, so stepping off is a walk rather than a leap; then two ferries in a row
// with a pillar between them.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): a single jump clears 6.75 tiles of
// gap and 4.5 of rise; with the air jump, 10.5 and 7.5. World 2 gaps are 8–9 tiles and steps 6, so the
// steam boots are NEEDED and still inside their measured reach with margin.

const G = 21;

export const level09 = {
  id: 'level-09',
  abilities: 'doubleJump',
  intro: 'PISTON LIFTS  ·  stand on a moving ledge to ride it',
  widthTiles: 150,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [
    { fromCol: 20, toCol: 35 },
    { fromCol: 46, toCol: 48 },
    { fromCol: 80, toCol: 105 },
  ],
  platforms: [
    { fromCol: 49, toCol: 60, row: 9, rows: 12 },
    { fromCol: 61, toCol: 64, row: 13, rows: 8 },
    { fromCol: 65, toCol: 68, row: 17, rows: 4 },
    { fromCol: 92, toCol: 93, row: G, rows: 7 },
  ],
  spikes: [
    { fromCol: 12, toCol: 14, row: G - 1 },
    { fromCol: 71, toCol: 73, row: G - 1 },
  ],
  ledges: [
    { fromCol: 20, toCol: 22, row: G, travelX: 13, period: 360 },
    { fromCol: 46, toCol: 48, row: G, travelY: -12.5, period: 400 },
    { fromCol: 80, toCol: 82, row: G, travelX: 9, period: 300 },
    { fromCol: 94, toCol: 96, row: G, travelX: 9, period: 300, offset: 150 },
  ],
  enemies: [
    { slug: 'brass-sentry', fromCol: 52, toCol: 57, standRow: 9, tilesTall: 2 },
    // Kept well clear of the second ferry's landing: a scavenger that met the rider at the pit edge
    // knocked them back into it, every time.
    { slug: 'rust-scavenger', fromCol: 116, toCol: 123, standRow: G, tilesTall: 2.5 },
    { slug: 'rust-scavenger', fromCol: 128, toCol: 136, standRow: G, tilesTall: 2.5 },
  ],
  gears: [
    { col: 13, row: 18 }, { col: 27, row: 19 }, { col: 31, row: 19 }, { col: 47, row: 14 },
    { col: 50, row: 8 }, { col: 63, row: 12 }, { col: 88, row: 19 }, { col: 99, row: 19 },
    { col: 104, row: 19 }, { col: 125, row: 20 },
  ],
  checkpoints: [{ col: 40, row: G }, { col: 74, row: G }, { col: 108, row: G }],
  spawnCol: 6,
  goal: { col: 142, row: G, tilesWide: 2, tilesTall: 3 },
};
