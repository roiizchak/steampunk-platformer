/**
 * Phase 14B: the drone (criterion 14.6) and the Foreman (14.18), driven through the REAL `tick()`.
 */
import { describe, expect, it } from 'vitest';

import { RENDER_SCALE } from '../../src/game/constants';
import { parseLevel } from '../../src/game/tilemap';
import { SHIPPED_ENTRIES } from './tilemap-data-fixtures';
import { foeDraws } from '../../src/render/piecesView';
import {
  DRONE_HP,
  droneFrom,
  foremanFrom,
  FOREMAN_BOX,
  FOREMAN_CHARGE_SPEED,
  FOREMAN_HP,
  FOREMAN_STUN_TICKS,
  FOREMAN_WALK_TICKS,
  FOREMAN_WINDUP_TICKS,
} from '../../src/sim/foes';
import { createSnapshot, latchAttackPress } from '../../src/sim/input';
import { createWorld, tick } from '../../src/sim/tick';
import type { CreateWorldOptions } from '../../src/sim/world';
import type { World } from '../../src/sim/types';

const S = RENDER_SCALE;
const FLOOR = 2000;

function world(extra: Partial<CreateWorldOptions>): World {
  const w = createWorld({
    seed: 1,
    scale: S,
    solids: [{ x: 0, y: FLOOR, w: 8000, h: 200 }],
    bounds: { widthPx: 8000, heightPx: 2400 },
    spawn: { x: 600, y: FLOOR },
    ...extra,
  });
  for (let i = 0; i < 30 && !w.player.grounded; i++) tick(w, createSnapshot());
  return w;
}

/** Swing until something is hit; returns the tick events of the hit, or throws. */
function swingAt(w: World): void {
  const input = createSnapshot();
  latchAttackPress(input);
  for (let i = 0; i < 40; i++) if (tick(w, input).hitLanded) return;
  throw new Error('the swing never landed');
}

describe('the drone', () => {
  it('flies its path, and a struck drone holds still for the freeze rather than jumping ahead', () => {
    const w = world({ drones: [{ x: 1500, y: 1500, travelX: 600, travelY: 0, period: 120, offset: 0 }] });
    const d = w.drones[0]!;
    const xs: number[] = [];
    for (let i = 0; i < 60; i++) {
      tick(w, createSnapshot());
      xs.push(d.x);
    }
    expect(Math.max(...xs)).toBeGreaterThan(1500 + 500);
    d.hitstopUntil = w.tickCount + 5;
    const held = d.x;
    for (let i = 0; i < 5; i++) tick(w, createSnapshot());
    expect(d.x, 'a frozen drone moved').toBe(held);
  });

  it('hurts on contact, with knockback', () => {
    // Placed AFTER the spawn settles, so the landing tick cannot take the hit first.
    const w = world({});
    w.drones = [droneFrom({ x: w.player.x + 40, y: FLOOR, travelX: 0, travelY: 0, period: 0, offset: 0 })];
    const e = tick(w, createSnapshot());
    expect(e.playerHurt).toBe(true);
    expect(w.player.hp).toBeLessThan(100);
    expect(w.player.vx, 'knocked away from the drone').toBeLessThan(0);
  });

  it('one swing destroys it: hitLanded, enemyKilled, and it is drawn no more', () => {
    const w = world({ drones: [{ x: 600 + 22 * S, y: FLOOR - 20 * S, travelX: 0, travelY: 0, period: 0, offset: 0 }] });
    expect(w.drones[0]!.hp).toBe(DRONE_HP);
    swingAt(w);
    expect(w.drones[0]!.hp).toBe(0);
    expect(foeDraws(w)[0]!.alpha).toBe(0);
  });
});

describe('14.18 the Foreman', () => {
  const ARENA = { arenaMin: 1000, arenaMax: 5000 };
  /** An arena around the spawn, for the cases that stand him on the player. */
  const HOME = { arenaMin: 100, arenaMax: 5000 };

  it('walks, winds up, charges to the arena wall and stands dazed, on a fixed rhythm', () => {
    const w = world({ spawn: { x: 1300, y: FLOOR }, foreman: { x: 4000, y: FLOOR, ...ARENA } });
    const f = w.foreman!;
    const idle = createSnapshot();
    for (let i = 0; i < FOREMAN_WALK_TICKS; i++) tick(w, idle);
    expect(f.mode).toBe('windup');
    expect(f.facing, 'he faces the player before he charges').toBe(-1);
    for (let i = 0; i < FOREMAN_WINDUP_TICKS; i++) tick(w, idle);
    expect(f.mode).toBe('charge');
    const x0 = f.x;
    tick(w, idle);
    expect(x0 - f.x).toBe(FOREMAN_CHARGE_SPEED);
    for (let i = 0; i < 400 && f.mode === 'charge'; i++) tick(w, idle);
    expect(f.mode).toBe('stunned');
    expect(f.x, 'the charge ends with his body inside the arena').toBe(ARENA.arenaMin + (FOREMAN_BOX.w / 2) * S);
    for (let i = 0; i < FOREMAN_STUN_TICKS; i++) tick(w, idle);
    expect(f.mode).toBe('walk');
  });

  it('dazed, he does not hurt; walking, he does', () => {
    const w = world({});
    w.foreman = foremanFrom({ x: w.player.x, y: FLOOR, ...HOME });
    w.foreman.mode = 'stunned';
    w.foreman.counter = -10_000;
    expect(tick(w, createSnapshot()).playerHurt).toBe(false);
    w.foreman.mode = 'walk';
    expect(tick(w, createSnapshot()).playerHurt).toBe(true);
  });

  it('the exit stays shut while he stands, and opens on the swing that takes his last hit point', () => {
    const goal = { x: 500, y: FLOOR - 288, w: 300, h: 288 };
    const w = world({ goal });
    const f = (w.foreman = foremanFrom({ x: w.player.x + 30 * S, y: FLOOR, ...HOME }));
    f.mode = 'stunned';
    f.counter = -10_000;
    for (let i = 0; i < 60; i++) tick(w, createSnapshot());
    expect(w.goalEntryTicks, 'the door armed with the Foreman standing').toBeNull();
    f.hp = 20;
    f.counter = -10_000;
    const input = createSnapshot();
    latchAttackPress(input);
    let defeated = false;
    for (let i = 0; i < 40 && !defeated; i++) defeated = tick(w, input).foremanDefeated;
    expect(defeated).toBe(true);
    expect(f.hp).toBe(0);
    for (let i = 0; i < 400 && !w.completed; i++) tick(w, createSnapshot());
    expect(w.completed, 'the door never opened after he fell').toBe(true);
  });

  it('keeps his wounds when the player respawns (no reset on death)', () => {
    const w = world({ foreman: { x: 4000, y: FLOOR, ...ARENA } });
    w.foreman!.hp = FOREMAN_HP - 60;
    w.player.hp = 0;
    w.player.state = 'death';
    for (let i = 0; i < 400; i++) tick(w, createSnapshot());
    expect(w.deaths).toBeGreaterThan(0);
    expect(w.foreman!.hp).toBe(FOREMAN_HP - 60);
  });
});

/**
 * The foes that ship, named per level the way `level-pits.test.ts` names pits: a layout edit that
 * drops the Foreman or a drone squadron goes red here, where every gate that READS `level.drones`
 * would silently skip.
 */
describe('the shipped levels place exactly these foes', () => {
  const EXPECTED_FOES: Record<string, { drones: number; foreman: boolean }> = {
    'level-12': { drones: 5, foreman: false },
    'level-13': { drones: 2, foreman: false },
    'level-14': { drones: 3, foreman: false },
    'level-15': { drones: 0, foreman: true },
  };
  it.each(SHIPPED_ENTRIES)('%s', (id, raw) => {
    const level = parseLevel(id, JSON.parse(raw) as unknown);
    expect({ drones: level.drones.length, foreman: level.foreman !== null }).toEqual(EXPECTED_FOES[id] ?? { drones: 0, foreman: false });
  });
});
