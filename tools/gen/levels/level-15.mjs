// level-15 geometry, in TILES — World 3, the Clocktower (Phase 14B). The Foreman: the boss.
//
// One dash drop on the way in, a checkpoint, then the Foreman's floor. The door is INSIDE his arena and
// stays shut while he stands (`goal.ts` entryBlocked). He walks at you, stops and leans in (the
// orange telegraph), charges to the wall, and stands dazed. Jump the charge; hit him while he is dazed.
//
// Measured and pinned (tests/unit/phase14-reach.test.ts, DEFAULT_TUNING): the air jump clears 10.5 tiles,
// the dash at the apex after it 14.5 (16.25 at its best timing), the dash alone at most 12.25. World 3's
// dash gaps are 11–12 tiles: wider than the air jump, inside the air jump + dash with margin.

const G = 21;

export const level15 = {
  id: 'level-15',
  abilities: 'doubleJump,dash',
  intro: 'THE FOREMAN  ·  jump his charge  ·  strike while he is dazed  ·  the door opens when he falls',
  widthTiles: 110,
  heightTiles: 28,
  groundTopRow: G,
  gaps: [{ fromCol: 20, toCol: 30 }],
  platforms: [{ fromCol: 33, toCol: 36, row: 18, rows: 3 }],
  spikes: [{ fromCol: 12, toCol: 13, row: G - 1 }],
  foreman: { fromCol: 50, toCol: 99, row: G },
  // One scavenger on the approach, behind the checkpoint: the arena itself is the Foreman's alone.
  enemies: [{ slug: 'rust-scavenger', fromCol: 38, toCol: 41, standRow: G, tilesTall: 2.5 }],
  gears: [
    { col: 9, row: 20 }, { col: 22, row: 14 }, { col: 27, row: 11 }, { col: 35, row: 17 },
    { col: 44, row: 20 }, { col: 70, row: 19 },
  ],
  checkpoints: [{ col: 42, row: G }],
  spawnCol: 6,
  goal: { col: 94, row: G, tilesWide: 2, tilesTall: 3 },
};
