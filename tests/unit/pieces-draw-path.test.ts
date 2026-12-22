import { describe, expect, it } from 'vitest';

import { PiecesLayer, addIntroSign, introFor, type PiecesScene } from '../../src/scenes/piecesLayer';
import { parseLevel } from '../../src/game/tilemap';
import { SHIPPED_ENTRIES } from './tilemap-data-fixtures';
import { pieceDraws } from '../../src/render/piecesView';
import { createWorld, tick } from '../../src/sim/tick';
import { createSnapshot } from '../../src/sim/input';

/**
 * Criterion 14.7 — every Phase 14 piece is DRAWN, behaviourally, against a fake scene (the shape of
 * `enemy-feedback.test.ts`). A decision function with no consumer draws nothing; this proves the
 * layer creates one body per description AND keeps it in step with the sim.
 */

interface FakeRect {
  x: number; y: number; w: number; h: number; color: number; alpha: number; depth: number;
  setOrigin(): FakeRect; setDepth(d: number): FakeRect; setPosition(x: number, y: number): FakeRect;
  setSize(w: number, h: number): FakeRect; setFillStyle(c: number): FakeRect; setAlpha(a: number): FakeRect;
}

function fakeScene(): { scene: PiecesScene; made: FakeRect[] } {
  const made: FakeRect[] = [];
  const scene = {
    add: {
      rectangle(x: number, y: number, w: number, h: number, color: number) {
        const r: FakeRect = {
          x, y, w, h, color, alpha: 1, depth: 0,
          setOrigin: () => r,
          setDepth: (d) => ((r.depth = d), r),
          setPosition: (nx, ny) => ((r.x = nx), (r.y = ny), r),
          setSize: (nw, nh) => ((r.w = nw), (r.h = nh), r),
          setFillStyle: (c) => ((r.color = c), r),
          setAlpha: (a) => ((r.alpha = a), r),
        };
        made.push(r);
        return r;
      },
    },
  } as unknown as PiecesScene;
  return { scene, made };
}

function piecesWorld() {
  return createWorld({
    seed: 1,
    scale: 1,
    solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
    bounds: { widthPx: 4000, heightPx: 2000 },
    spawn: { x: 200, y: 700 },
    checkpoints: [{ x: 1000, y: 1700, w: 96, h: 192 }],
    vents: [{ x: 1500, y: 1700, w: 96, h: 192, launch: 30, period: 100, onTicks: 50, offset: 0 }],
    ledges: [
      { x: 100, y: 800, w: 200, h: 24, travelX: 400, period: 400 },
      { x: 2000, y: 1500, w: 200, h: 24, crumbleTicks: 20, respawnTicks: 60 },
    ],
  });
}

describe('14.7 the pieces layer draws every piece and tracks the sim', () => {
  it('creates one body per description: a checkpoint, two per vent, one per ledge', () => {
    const world = piecesWorld();
    const { scene, made } = fakeScene();
    new PiecesLayer(scene, world).create();
    expect(pieceDraws(world)).toHaveLength(1 + 2 + 2);
    expect(made).toHaveLength(5);
    expect(made.every((r) => r.depth === 7)).toBe(true);
  });

  it('a moving lift body follows the lift, and a vent plume shows only while on', () => {
    const world = piecesWorld();
    const { scene, made } = fakeScene();
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const liftBody = made[2]!; // vents first (2 bodies), then ledges
    const plume = made[1]!;
    expect(plume.alpha).toBeGreaterThan(0); // tick 0, phase 0: on
    const input = createSnapshot();
    for (let i = 0; i < 60; i++) tick(world, input);
    layer.update();
    expect(liftBody.x).toBe(world.ledges[0]!.x);
    expect(liftBody.x).toBeGreaterThan(100);
    expect(plume.alpha).toBe(0); // phase 60 of 100, onTicks 50: off
  });

  it('a reached checkpoint changes colour', () => {
    const world = piecesWorld();
    const { scene, made } = fakeScene();
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const valve = made[4]!;
    const before = valve.color;
    world.checkpoints[0]!.reached = true;
    layer.update();
    expect(valve.color).not.toBe(before);
  });
});

describe('14.11 each World 2 level announces its new move with a sign at the spawn', () => {
  it('every level that grants a move or ships a piece carries an intro, and the sign draws it', () => {
    for (const [id, raw] of SHIPPED_ENTRIES) {
      const level = parseLevel(id, JSON.parse(raw) as unknown);
      const teaches =
        level.abilities.doubleJump || level.abilities.wallJump || level.abilities.dash ||
        level.vents.length > 0 || level.ledges.length > 0 || level.drones.length > 0 || level.foreman !== null;
      if (!teaches) continue;
      expect(level.intro, `${id} teaches something and says nothing`).not.toBeNull();
      const drawn: string[] = [];
      const fake = { add: { text: (_x: number, _y: number, t: string) => (drawn.push(t), { setOrigin: () => ({ setDepth: () => ({}) }) }) } };
      addIntroSign(fake as never, level.intro, level.spawn);
      expect(drawn).toEqual([level.intro]);
    }
  });

  it('and the game scene actually puts it up (the effects-draw-path shape: the call is in the source)', () => {
    const src = Object.values(import.meta.glob('../../src/scenes/GameScene.ts', { query: '?raw', import: 'default', eager: true }))[0] as string;
    expect(src).toContain('addIntroSign(this, level.intro, level.spawn, this.game.device.input.touch)');
    expect(src).toContain('pieces: this.pieces');
  });
});

describe('14.11 a touch player is not told to press keys they do not have', () => {
  it('drops every (key names) aside on touch, and keeps it on a keyboard', () => {
    const named = SHIPPED_ENTRIES.map(([id, raw]) => parseLevel(id, JSON.parse(raw) as unknown).intro).filter((t): t is string => t?.includes('(') ?? false);
    expect(named.length, 'no shipped sign names a key, so this proves nothing').toBeGreaterThan(0);
    for (const intro of named) {
      expect(introFor(intro, false)).toBe(intro);
      expect(introFor(intro, true)).not.toMatch(/[()]|\b(E|X|F|L)\b/);
    }
    const drawn: string[] = [];
    const fake = { add: { text: (_x: number, _y: number, t: string) => (drawn.push(t), { setOrigin: () => ({ setDepth: () => ({}) }) }) } };
    addIntroSign(fake as never, 'VALVE  ·  DASH (E or X)', { x: 0, y: 0 }, true);
    expect(drawn).toEqual(['VALVE  ·  DASH']);
  });
});

describe('14.7 the pieces layer draws the foes', () => {
  it('one body per drone, and the Foreman as a body plus a two-part health bar', () => {
    const opts = {
      seed: 1,
      scale: 1,
      solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
      bounds: { widthPx: 4000, heightPx: 2000 },
      spawn: { x: 200, y: 700 },
    };
    const world = createWorld({
      ...opts,
      drones: [
        { x: 600, y: 1500, travelX: 200, travelY: 0, period: 120, offset: 0 },
        { x: 900, y: 1500, travelX: 0, travelY: 100, period: 120, offset: 0 },
      ],
      foreman: { x: 2500, y: 1900, arenaMin: 2000, arenaMax: 3500 },
    });
    const { scene, made } = fakeScene();
    new PiecesLayer(scene, world).create();
    const foes = pieceDraws(world).length - pieceDraws(createWorld(opts)).length;
    expect(foes).toBe(2 + 3);
    expect(made).toHaveLength(pieceDraws(world).length);
  });
});
