import { describe, expect, it } from 'vitest';

import { FOREMAN_BOX, FOREMAN_WALK_SPEED, foremanFrom, stepForeman } from '../../src/sim/foes';

/** Phase 14: `moved` says whether he really stepped, so a walk clip is not drawn on the spot. */
describe('the Foreman reports whether he moved', () => {
  const spec = { x: 3000, y: 1900, arenaMin: 2000, arenaMax: 4000 };

  it('walking toward a player inside the arena, he moves', () => {
    const f = foremanFrom(spec);
    stepForeman(f, 3500, 1, 1);
    expect(f.x).toBe(3000 + FOREMAN_WALK_SPEED);
    expect(f.moved).toBe(true);
  });

  it('held at the arena wall by a player in it, he does not', () => {
    // Standing at his clamp (the arena edge plus half his body), the player just inside the edge.
    const g = foremanFrom({ ...spec, x: spec.arenaMin + FOREMAN_BOX.w / 2 });
    stepForeman(g, spec.arenaMin + 1, 1, 1);
    expect(g.mode).toBe('walk');
    expect(g.moved).toBe(false);
  });

  it('waits at his post while the player is outside his arena, then comes for them', () => {
    const f = foremanFrom(spec);
    for (let t = 1; t <= 400; t += 1) stepForeman(f, 500, t, 1);
    expect({ x: f.x, mode: f.mode, moved: f.moved, facing: f.facing }).toEqual({ x: 3000, mode: 'walk', moved: false, facing: -1 });
    stepForeman(f, 2500, 401, 1);
    expect(f.x).toBe(3000 - FOREMAN_WALK_SPEED);
  });

  it('level with the player, he does not', () => {
    const f = foremanFrom(spec);
    stepForeman(f, 3001, 1, 1);
    expect(f.moved).toBe(false);
  });
});
