import { describe, expect, it } from 'vitest';

import type Phaser from 'phaser';

import { DASH_GHOSTS, TRAIL_LENGTH, dashGhosts, recordTicks } from '../../src/render/dashTrail';
import type { Point } from '../../src/render/interpolate';
import { animKeyFor, playerRenderDesc } from '../../src/render/playerView';
import { DashTrail, type TrailScene } from '../../src/scenes/dashTrailLayer';
import { createWorld } from '../../src/sim/tick';

/**
 * Phase 14 — the dash draws as a dash (owner, 2026-12-22: it "just looks like jumping, not moving").
 * The run cycle plays for the dash, and three after-images trail it. Behavioural, against a fake scene,
 * in `enemy-feedback.test.ts`'s shape; `frame-draw-order.test.ts` proves `drawFrame` calls the layer.
 */

const world = () =>
  createWorld({ seed: 1, scale: 1, solids: [{ x: 0, y: 1900, w: 4000, h: 100 }], bounds: { widthPx: 4000, heightPx: 2000 }, spawn: { x: 200, y: 700 } });

describe('the dash plays the run cycle', () => {
  it('an airborne dash draws running, not the parked jump or fall frame', () => {
    const w = world();
    for (const state of ['jump', 'fall', 'idle', 'run'] as const) {
      w.player.state = state;
      expect(playerRenderDesc(w.player, 1, null, 5).animKey, state).toBe(animKeyFor('run'));
      expect(playerRenderDesc(w.player, 1, null, 0).animKey, state).toBe(animKeyFor(state));
    }
  });

  it('an attack, a hurt or a death during a dash keeps its own clip', () => {
    const w = world();
    for (const state of ['attack', 'hurt', 'death'] as const) {
      w.player.state = state;
      expect(playerRenderDesc(w.player, 1, null, 5).animKey).toBe(animKeyFor(state));
    }
  });
});

describe('the after-images', () => {
  const history: Point[] = Array.from({ length: TRAIL_LENGTH }, (_, i) => ({ x: 1000 - i * 20, y: 500 }));

  it('trail the body at their lags, fading with age, only while dashing', () => {
    expect(dashGhosts(0, history)).toEqual([]);
    const ghosts = dashGhosts(8, history);
    expect(ghosts.map((g) => g.x)).toEqual(DASH_GHOSTS.map((g) => 1000 - g.lag * 20));
    const alphas = ghosts.map((g) => g.alpha);
    expect(alphas).toEqual([...alphas].sort((a, b) => b - a));
    expect(alphas.length).toBe(3);
  });

  it('a frame that ran two ticks fills the skipped tick, so 30 fps and 240 fps trail alike', () => {
    const h: Point[] = [];
    recordTicks(h, -1, 10, { x: 0, y: 0 });
    recordTicks(h, 10, 12, { x: 40, y: 0 });
    expect(h.map((p) => p.x)).toEqual([40, 20, 0]);
    recordTicks(h, 12, 12, { x: 99, y: 0 });
    expect(h.length, 'no tick ran: nothing recorded').toBe(3);
  });
});

describe('DashTrail draws them', () => {
  interface Ghost { x: number; y: number; alpha: number; visible: boolean; key: string; frame: unknown; flipX: boolean }
  function fake() {
    const made: Ghost[] = [];
    const scene = {
      add: {
        image(this: unknown, x: number, y: number, key: string) {
          if (this !== scene.add) throw new Error('factory called without its scene.add');
          const g: Ghost = { x, y, alpha: 1, visible: true, key, frame: null, flipX: false };
          const o = {
            setOrigin: () => o, setDepth: () => o,
            setVisible: (v: boolean) => ((g.visible = v), o),
            setTexture: (k: string, f: unknown) => ((g.key = k), (g.frame = f), o),
            setFlipX: (f: boolean) => ((g.flipX = f), o),
            setPosition: (nx: number, ny: number) => ((g.x = nx), (g.y = ny), o),
            setAlpha: (a: number) => ((g.alpha = a), o),
          };
          made.push(g);
          return o;
        },
      },
    } as unknown as TrailScene;
    const player = { texture: { key: 'brass-courier-run' }, frame: { name: 7 }, flipX: true, originX: 0.5, originY: 1 } as unknown as Phaser.GameObjects.Sprite;
    return { scene, player, made };
  }

  it('shows three ghosts of the current frame behind a dash, and hides them when it ends', () => {
    const { scene, player, made } = fake();
    const w = world();
    const trail = new DashTrail(scene, player).create();
    expect(made.length).toBe(3);
    for (let t = 0; t < 8; t += 1) {
      w.tickCount = t;
      w.player.x = 1000 + t * 20;
      w.moves.dashTicks = 6;
      trail.update(w);
    }
    expect(made.every((g) => g.visible)).toBe(true);
    expect(made.map((g) => g.x)).toEqual(DASH_GHOSTS.map((g) => 1000 + (7 - g.lag) * 20));
    expect(made.every((g) => g.key === 'brass-courier-run' && g.frame === 7 && g.flipX)).toBe(true);
    w.tickCount = 8;
    w.moves.dashTicks = 0;
    trail.update(w);
    expect(made.some((g) => g.visible)).toBe(false);
  });
});
