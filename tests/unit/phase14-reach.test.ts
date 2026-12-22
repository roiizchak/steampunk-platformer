/**
 * Phase 14 — the measured reach of the jump with and without the air jump and the dash (14.12), at DEFAULT_TUNING and the
 * shipped RENDER_SCALE. World 2's layouts cite these numbers (`tools/gen/levels/level-06.mjs` and on):
 * gaps of 8–9 tiles and steps of 6 need the air jump and sit inside its reach with margin.
 *
 * Measured on a 24 px grid by driving the real `tick()`: hold Right, jump at the edge (or 200 px from
 * the wall), and press the air jump at the apex. A retune that moves any of these goes red here first,
 * before it silently turns a World 2 gap into a wall.
 */
import { describe, expect, it } from 'vitest';

import { RENDER_SCALE, TILE_SIZE } from '../../src/game/constants';
import { createSnapshot, latchDashPress, latchJumpPress } from '../../src/sim/input';
import { PLAYER_BOX } from '../../src/sim/player';
import { createWorld, tick } from '../../src/sim/tick';

const FY = 2000;
const HALF = (PLAYER_BOX.w / 2) * RENDER_SCALE;

function crossesGap(gap: number, airJump: boolean, dash = false, dashAt = -1): boolean {
  const edge = 3000;
  const w = createWorld({
    seed: 1, scale: RENDER_SCALE,
    solids: [{ x: 0, y: FY, w: edge, h: 200 }, { x: edge + gap, y: FY, w: 3000, h: 200 }],
    bounds: { widthPx: 9000, heightPx: 2400 }, spawn: { x: 300, y: FY },
    abilities: { doubleJump: airJump, wallJump: false, dash },
  });
  const i = createSnapshot(); i.right = true; i.jumpHeld = true;
  let jumped = false, air = false, dashed = false, jumpTick = -1;
  for (let t = 0; t < 600; t++) {
    const p = w.player;
    if (dashAt >= 0 && jumpTick >= 0 && t - jumpTick === dashAt) { latchDashPress(i); dashed = true; }
    if (!jumped && p.grounded && p.x + HALF >= edge - 1) { latchJumpPress(i); jumped = true; jumpTick = t; }
    else if (jumped && !air && airJump && !p.grounded && p.vy >= 0) { latchJumpPress(i); air = true; }
    else if (dashAt < 0 && jumped && !dashed && dash && !p.grounded && p.vy >= 0 && (air || !airJump)) { latchDashPress(i); dashed = true; }
    tick(w, i);
    if (p.y > FY + 50) return false;
    if (p.grounded && p.x > edge + gap) return true;
  }
  return false;
}

function climbs(h: number, airJump: boolean): boolean {
  const wallX = 3000;
  const w = createWorld({
    seed: 1, scale: RENDER_SCALE,
    solids: [{ x: 0, y: FY, w: 9000, h: 200 }, { x: wallX, y: FY - h, w: 2000, h }],
    bounds: { widthPx: 9000, heightPx: 2400 }, spawn: { x: 300, y: FY },
    abilities: { doubleJump: airJump, wallJump: false, dash: false },
  });
  const i = createSnapshot(); i.right = true; i.jumpHeld = true;
  let jumped = false, air = false;
  for (let t = 0; t < 800; t++) {
    const p = w.player;
    if (!jumped && p.grounded && p.x + HALF >= wallX - 200) { latchJumpPress(i); jumped = true; }
    else if (jumped && !air && airJump && !p.grounded && p.vy >= 0) { latchJumpPress(i); air = true; }
    tick(w, i);
    if (p.grounded && p.y <= FY - h + 0.01 && p.x > wallX) return true;
    if (jumped && p.grounded && p.y >= FY) return false;
  }
  return false;
}

const maxOf = (from: number, to: number, ok: (v: number) => boolean): number => {
  let best = 0;
  for (let v = from; v < to; v += 24) if (ok(v)) best = v;
  return best;
};

describe('14.2 the air jump\'s measured reach (what World 2 is built against)', () => {
  it('single jump: 6.75-tile gap, 4.5-tile rise', () => {
    expect(maxOf(96, 2000, (g) => crossesGap(g, false))).toBe(648);
    expect(maxOf(48, 1500, (h) => climbs(h, false))).toBe(432);
  });

  it('with the air jump: 10.5-tile gap, 7.5-tile rise', () => {
    expect(maxOf(96, 2000, (g) => crossesGap(g, true))).toBe(1008);
    expect(maxOf(48, 1500, (h) => climbs(h, true))).toBe(720);
  });

  it('14.12 with the dash at the apex: 10.75 tiles alone, 14.5 with the air jump first', () => {
    expect(maxOf(96, 3000, (g) => crossesGap(g, false, true))).toBe(1032);
    expect(maxOf(96, 3000, (g) => crossesGap(g, true, true))).toBe(1392);
  });

  it('14.12 the dash at its BEST timing (swept every 2 ticks): 12.25 tiles alone, 16.25 with the air jump', () => {
    // Late is better: a dash while falling zeroes vy and buys a second hang. These are the true
    // maxima the "needs both" claim below is checked against, not the apex numbers above.
    const best = (air: boolean) => {
      let top = 0;
      for (let k = 0; k < 120; k += 2) for (let g = 600; g < 2200; g += 24) if (g > top && crossesGap(g, air, true, k)) top = g;
      return top;
    };
    expect(best(false)).toBe(1176);
    expect(best(true)).toBe(1560);
  });

  it('World 3 sits between them: a 13-tile gap needs the air jump AND the dash', () => {
    expect(crossesGap(13 * TILE_SIZE, true, false)).toBe(false);
    expect(crossesGap(13 * TILE_SIZE, false, true)).toBe(false);
    expect(crossesGap(13 * TILE_SIZE, true, true)).toBe(true);
  });

  it('World 2 sits between them: 8-9 tile gaps and 6-tile steps need the air jump, with margin', () => {
    for (const gapTiles of [8, 9]) {
      expect(crossesGap(gapTiles * TILE_SIZE, false), `${gapTiles}-tile gap without the air jump`).toBe(false);
      expect(crossesGap(gapTiles * TILE_SIZE, true), `${gapTiles}-tile gap with it`).toBe(true);
    }
    expect(climbs(6 * TILE_SIZE, false)).toBe(false);
    expect(climbs(6 * TILE_SIZE, true)).toBe(true);
  });
});
