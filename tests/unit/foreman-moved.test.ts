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

  it('held at the arena wall by a player outside it, he does not', () => {
    // Standing at his clamp: the arena edge plus half his body.
    const g = foremanFrom({ ...spec, x: spec.arenaMin + FOREMAN_BOX.w / 2 });
    stepForeman(g, 500, 1, 1);
    expect(g.mode).toBe('walk');
    expect(g.moved).toBe(false);
  });

  it('level with the player, he does not', () => {
    const f = foremanFrom(spec);
    stepForeman(f, 3001, 1, 1);
    expect(f.moved).toBe(false);
  });
});
