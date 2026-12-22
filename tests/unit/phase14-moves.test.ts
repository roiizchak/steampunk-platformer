import { describe, expect, it } from 'vitest';

import { createSnapshot, latchDashPress, latchJumpPress } from '../../src/sim/input';
import { createWorld, tick } from '../../src/sim/tick';
import {
  AIR_JUMP_RATIO,
  DASH_COOLDOWN_TICKS,
  DASH_SPEED,
  DASH_TICKS,
  WALL_KICK_VX,
  WALL_SLIDE_MAX_VY,
  ledgePosition,
  parseAbilities,
  ventOn,
} from '../../src/sim/pieces';
import type { CreateWorldOptions } from '../../src/sim/world';
import type { InputSnapshot, TickEvents, World } from '../../src/sim/types';

/**
 * Phase 14 criteria 14.2–14.5: the new moves and pieces, driven through the REAL `tick()`.
 * Every world uses scale 1 so the player box is 22 × 48 px and the numbers stay readable.
 */

const FLOOR_Y = 1000;
const floor = { x: 0, y: FLOOR_Y, w: 4000, h: 100 };

function world(extra: Partial<CreateWorldOptions> = {}): World {
  return createWorld({
    seed: 1,
    scale: 1,
    solids: [floor],
    bounds: { widthPx: 4000, heightPx: 2000 },
    spawn: { x: 200, y: FLOOR_Y },
    ...extra,
  });
}

/** Run until grounded (the spawn starts in `fall`). */
function settle(w: World, input = createSnapshot()): void {
  for (let i = 0; i < 10 && !w.player.grounded; i++) tick(w, input);
  tick(w, input);
}

function press(w: World, input: InputSnapshot): TickEvents {
  latchJumpPress(input);
  return tick(w, input);
}

function runUntil(w: World, input: InputSnapshot, done: (w: World) => boolean, max = 400): number {
  for (let i = 0; i < max; i++) {
    if (done(w)) return i;
    tick(w, input);
  }
  throw new Error('runUntil: condition never met');
}

describe('abilities come from the level property', () => {
  it('parses a comma list and refuses an unknown name', () => {
    expect(parseAbilities('doubleJump')).toEqual({ doubleJump: true, wallJump: false, dash: false });
    expect(parseAbilities(' wallJump , doubleJump ')).toEqual({ doubleJump: true, wallJump: true, dash: false });
    expect(parseAbilities(null)).toEqual({ doubleJump: false, wallJump: false, dash: false });
    expect(parseAbilities('dash')).toEqual({ doubleJump: false, wallJump: false, dash: true });
    expect(() => parseAbilities('teleport')).toThrow(/unknown ability/);
  });

  it('a world built the old way grants nothing', () => {
    const w = createWorld({ seed: 1, scale: 1 });
    expect(w.abilities).toEqual({ doubleJump: false, wallJump: false, dash: false });
    expect(w.ledges).toEqual([]);
    expect(w.vents).toEqual([]);
    expect(w.checkpoints).toEqual([]);
  });
});

describe('14.2 double jump', () => {
  function airborne(w: World, input: InputSnapshot): void {
    settle(w, input);
    input.jumpHeld = true;
    expect(press(w, input).jumped).toBe(true);
    // Rise for a while, then press again on a fresh edge.
    for (let i = 0; i < 12; i++) tick(w, input);
  }

  it('fires exactly one air jump per airtime, at AIR_JUMP_RATIO of the ground impulse', () => {
    const w = world({ abilities: { doubleJump: true, wallJump: false, dash: false } });
    const input = createSnapshot();
    airborne(w, input);
    const ev = press(w, input);
    expect(ev.airJumped).toBe(true);
    expect(ev.jumped).toBe(false);
    // Gravity runs at step 6 before step 7 writes the impulse, so vy is exactly the impulse.
    expect(w.player.vy).toBeCloseTo(-w.tuning.jumpVelocity * AIR_JUMP_RATIO, 6);
    // A third press in the same airtime does nothing.
    for (let i = 0; i < 4; i++) tick(w, input);
    expect(press(w, input).airJumped).toBe(false);
  });

  it('does nothing in a level that does not grant it', () => {
    const w = world();
    const input = createSnapshot();
    airborne(w, input);
    expect(press(w, input).airJumped).toBe(false);
  });

  it('is restored on landing', () => {
    const w = world({ abilities: { doubleJump: true, wallJump: false, dash: false } });
    const input = createSnapshot();
    airborne(w, input);
    expect(press(w, input).airJumped).toBe(true);
    runUntil(w, input, (x) => x.player.grounded);
    tick(w, input);
    airborne(w, input);
    expect(press(w, input).airJumped).toBe(true);
  });

  it('a COYOTE jump does not spend the air jump (Codex plan review, finding 5)', () => {
    // A ledge to walk off: floor ends at x 400, a lower floor far below.
    const w = world({
      abilities: { doubleJump: true, wallJump: false, dash: false },
      solids: [{ x: 0, y: FLOOR_Y, w: 400, h: 100 }, { x: 0, y: 1900, w: 4000, h: 100 }],
    });
    const input = createSnapshot();
    settle(w, input);
    input.right = true;
    runUntil(w, input, (x) => !x.player.grounded);
    // First airborne tick: coyote is open, so this is a GROUND jump.
    input.jumpHeld = true;
    const first = press(w, input);
    expect(first.jumped).toBe(true);
    expect(first.airJumped).toBe(false);
    for (let i = 0; i < 12; i++) tick(w, input);
    expect(press(w, input).airJumped).toBe(true);
  });
});

describe('14.3 wall slide and wall jump', () => {
  const wall = { x: 600, y: 0, w: 100, h: FLOOR_Y };

  function againstWall(abilities = { doubleJump: false, wallJump: true, dash: false }): { w: World; input: InputSnapshot } {
    const w = world({ abilities, solids: [floor, wall], spawn: { x: 560, y: 600 } });
    const input = createSnapshot();
    input.right = true; // push into the wall while falling
    return { w, input };
  }

  it('caps the fall speed only while pushing into the wall', () => {
    const { w, input } = againstWall();
    for (let i = 0; i < 30; i++) tick(w, input);
    expect(w.moves.wallDir).toBe(1);
    expect(w.player.vy).toBeLessThanOrEqual(WALL_SLIDE_MAX_VY);
    input.right = false;
    for (let i = 0; i < 6; i++) tick(w, input);
    expect(w.player.vy).toBeGreaterThan(WALL_SLIDE_MAX_VY);
  });

  it('kicks AWAY from the wall on the tick it is pressed, and locks the stick briefly', () => {
    const { w, input } = againstWall();
    for (let i = 0; i < 20; i++) tick(w, input);
    expect(w.moves.wallDir).toBe(1);
    const yBefore = w.player.y;
    const ev = press(w, input);
    expect(ev.wallJumped).toBe(true);
    expect(w.player.vx).toBeLessThan(0);
    // Still holding right, but the kick lock steers left for the next ticks.
    tick(w, input);
    expect(w.player.vx).toBeLessThanOrEqual(-WALL_KICK_VX + w.tuning.airAccel + 1e-9);
    expect(w.player.y).toBeLessThan(yBefore);
  });

  it('does nothing without the gauntlets', () => {
    const { w, input } = againstWall({ doubleJump: false, wallJump: false, dash: false });
    for (let i = 0; i < 20; i++) tick(w, input);
    expect(w.moves.wallDir).toBe(0);
    expect(press(w, input).wallJumped).toBe(false);
    expect(w.player.vy).toBeGreaterThan(WALL_SLIDE_MAX_VY);
  });
});

describe('14.4 checkpoints', () => {
  it('moves the respawn point, and a death after it respawns there', () => {
    const cp = { x: 800, y: FLOOR_Y - 192, w: 96, h: 192 };
    // A pit after the checkpoint: the floor ends at 1200.
    const w = world({
      checkpoints: [cp],
      solids: [{ x: 0, y: FLOOR_Y, w: 1200, h: 100 }],
    });
    const input = createSnapshot();
    settle(w, input);
    input.right = true;
    let reached = false;
    let respawned = false;
    for (let i = 0; i < 2000 && !respawned; i++) {
      const ev = tick(w, input);
      if (ev.checkpointReached) {
        expect(reached).toBe(false);
        reached = true;
      }
      if (ev.respawned) respawned = true;
    }
    expect(reached).toBe(true);
    expect(respawned).toBe(true);
    expect(w.spawn).toEqual({ x: cp.x + cp.w / 2, y: cp.y + cp.h });
    // The respawn tick also runs this tick's motion, so the body is within one tick of the valve.
    expect(Math.abs(w.player.x - (cp.x + cp.w / 2))).toBeLessThan(w.tuning.runMax + 1);
  });
});

describe('14.5 vents', () => {
  it('is on for onTicks of each period, offset by offset', () => {
    const v = { x: 0, y: 0, w: 1, h: 1, launch: 30, period: 120, onTicks: 40, offset: 10 };
    expect(ventOn(v, 0)).toBe(true); // phase 10
    expect(ventOn(v, 29)).toBe(true); // phase 39
    expect(ventOn(v, 30)).toBe(false); // phase 40
    expect(ventOn(v, 110)).toBe(true); // phase 0
    expect(ventOn({ ...v, period: 0 }, 77)).toBe(true);
  });

  it('launches a body standing in it while on, and restores the air jump', () => {
    const vent = { x: 150, y: FLOOR_Y - 96, w: 100, h: 96, launch: 30, period: 0, onTicks: 0, offset: 0 };
    const w = world({ vents: [vent], abilities: { doubleJump: true, wallJump: false, dash: false } });
    w.moves.airJumpsUsed = 1;
    const input = createSnapshot();
    let launched = 0;
    for (let i = 0; i < 3; i++) if (tick(w, input).ventLaunched) launched++;
    expect(launched).toBe(1); // an edge, not a per-tick fact
    expect(w.player.vy).toBeLessThanOrEqual(-30 + w.tuning.gravity);
    expect(w.moves.airJumpsUsed).toBe(0);
  });

  it('does not launch while off', () => {
    const vent = { x: 150, y: FLOOR_Y - 96, w: 100, h: 96, launch: 30, period: 100, onTicks: 10, offset: 50 };
    const w = world({ vents: [vent] });
    const input = createSnapshot();
    settle(w, input);
    // Ticks ~12..: phase 62+, off until phase 100.
    const ev = tick(w, input);
    expect(ev.ventLaunched).toBe(false);
    expect(w.player.grounded).toBe(true);
  });
});

describe('14.5 ledges: lifts, crumbling grates, conveyors', () => {
  it('a lift ping-pongs between start and start + travel', () => {
    const l = { x0: 0, y0: 500, travelX: 0, travelY: -300, period: 200, offset: 0 } as Parameters<typeof ledgePosition>[0];
    expect(ledgePosition(l, 0)).toEqual({ x: 0, y: 500 });
    expect(ledgePosition(l, 100)).toEqual({ x: 0, y: 200 });
    expect(ledgePosition(l, 200)).toEqual({ x: 0, y: 500 });
    expect(ledgePosition(l, 50)).toEqual({ x: 0, y: 350 });
  });

  it('a player lands on a lift from above and is carried by it', () => {
    // No floor under the lift; the lift starts at y 800 and rises 300 over half a 400-tick period.
    const w = world({
      solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
      spawn: { x: 200, y: 700 },
      ledges: [{ x: 100, y: 800, w: 200, h: 24, travelY: -300, period: 400 }],
    });
    const input = createSnapshot();
    runUntil(w, input, (x) => x.player.grounded);
    expect(w.moves.riding).toBe(0);
    const startY = w.player.y;
    for (let i = 0; i < 60; i++) tick(w, input);
    expect(w.player.grounded).toBe(true);
    expect(w.player.y).toBe(w.ledges[0]!.y);
    expect(w.player.y).toBeLessThan(startY);
  });

  it('a sideways lift carries a standing rider with it (the carry, not the landing, moves x)', () => {
    const w = world({
      solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
      spawn: { x: 200, y: 700 },
      ledges: [{ x: 100, y: 800, w: 200, h: 24, travelX: 400, period: 400 }],
    });
    const input = createSnapshot();
    runUntil(w, input, (x) => x.player.grounded);
    const offset = w.player.x - w.ledges[0]!.x;
    for (let i = 0; i < 80; i++) tick(w, input);
    expect(w.player.grounded).toBe(true);
    expect(w.ledges[0]!.x).toBeGreaterThan(160);
    expect(w.player.x - w.ledges[0]!.x).toBeCloseTo(offset, 6);
  });

  it('is one-way: a body rising from underneath passes through', () => {
    const w = world({ ledges: [{ x: 100, y: FLOOR_Y - 200, w: 200, h: 24 }] });
    const input = createSnapshot();
    settle(w, input);
    input.jumpHeld = true;
    press(w, input);
    let minY = Infinity;
    for (let i = 0; i < 30; i++) {
      tick(w, input);
      minY = Math.min(minY, w.player.y);
    }
    expect(minY).toBeLessThan(FLOOR_Y - 200 - 48); // the whole body went above the ledge
  });

  it('a crumbling grate gives way crumbleTicks after it is stood on, then returns', () => {
    const w = world({
      solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
      spawn: { x: 200, y: 700 },
      ledges: [{ x: 100, y: 800, w: 200, h: 24, crumbleTicks: 30, respawnTicks: 120 }],
    });
    const input = createSnapshot();
    runUntil(w, input, (x) => x.player.grounded);
    const landedAt = w.tickCount;
    const fellAt = landedAt + runUntil(w, input, (x) => !x.player.grounded);
    expect(fellAt - landedAt).toBeGreaterThanOrEqual(29);
    expect(fellAt - landedAt).toBeLessThanOrEqual(32);
    expect(w.ledges[0]!.goneUntil).toBeGreaterThan(w.tickCount);
    runUntil(w, input, (x) => x.ledges[0]!.goneUntil === -1, 200);
  });

  it('a conveyor moves its rider by belt px per tick', () => {
    const w = world({
      solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
      spawn: { x: 200, y: 700 },
      ledges: [{ x: 0, y: 800, w: 2000, h: 24, belt: 3 }],
    });
    const input = createSnapshot();
    runUntil(w, input, (x) => x.player.grounded);
    tick(w, input);
    const x0 = w.player.x;
    for (let i = 0; i < 10; i++) tick(w, input);
    expect(w.player.x - x0).toBeCloseTo(30, 6);
  });
});

describe('14.5 a ledge never carries its rider INTO a solid', () => {
  it('a rider straddling a sinking lift and a cliff top is left standing on the cliff', () => {
    // level-10 shipped this: the lift sank, the carry pushed the rider into the cliff each tick, and
    // the rider fell through it to the floor, embedded and stuck.
    const cliff = { x: 500, y: 800, w: 400, h: 200 };
    const w = world({
      solids: [floor, cliff],
      spawn: { x: 500, y: 790 },
      ledges: [{ x: 430, y: 790, w: 70, h: 6, travelY: 150, period: 400 }],
    });
    const input = createSnapshot();
    for (let i = 0; i < 80; i++) tick(w, input);
    expect(w.ledges[0]!.y).toBeGreaterThan(830);
    expect(w.player.y).toBe(cliff.y);
    expect(w.player.grounded).toBe(true);
  });
});

describe('14.17 dash', () => {
  const DASH = { doubleJump: false, wallJump: false, dash: true };
  const dash = (w: World, input: InputSnapshot): TickEvents => {
    latchDashPress(input);
    return tick(w, input);
  };

  it('is consumed by the tick even where the level grants no dash, so it never fires late', () => {
    const w = world();
    settle(w);
    const input = createSnapshot();
    expect(dash(w, input).dashed).toBe(false);
    expect(input.dashPressed, 'the edge stayed latched').toBe(false);
  });

  it('moves DASH_SPEED px a tick for DASH_TICKS ticks with no gravity, then hands back to the run', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    input.jumpHeld = true;
    press(w, input);
    for (let i = 0; i < 8; i++) tick(w, input);
    input.jumpHeld = false;
    const x0 = w.player.x;
    const y0 = w.player.y;
    expect(dash(w, input).dashed).toBe(true);
    for (let i = 1; i < DASH_TICKS; i++) tick(w, input);
    expect(w.player.x - x0).toBe(DASH_SPEED * DASH_TICKS);
    expect(w.player.y, 'the dash ignores gravity').toBe(y0);
    tick(w, input);
    expect(w.player.y, 'and gravity is back the tick after').toBeGreaterThan(y0);
    expect(Math.abs(w.player.vx)).toBeLessThan(DASH_SPEED);
  });

  it('dashes the way the stick points, else the way the player faces', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    input.left = true;
    tick(w, input);
    input.left = false;
    const x0 = w.player.x;
    dash(w, input);
    expect(w.player.x).toBeLessThan(x0 - DASH_SPEED / 2);
  });

  it('once per flight in the air, restored on landing; and never twice inside the cooldown', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    expect(dash(w, input).dashed).toBe(true);
    for (let i = 0; i < DASH_COOLDOWN_TICKS - 2; i++) expect(dash(w, input).dashed, `cooldown press ${i}`).toBe(false);
    for (let i = 0; i < 4; i++) tick(w, input);
    input.jumpHeld = true;
    expect(press(w, input).jumped).toBe(true);
    runUntil(w, input, (x) => x.player.vy >= 0);
    expect(dash(w, input).dashed, 'the air dash, at the apex').toBe(true);
    for (let i = 0; i < DASH_COOLDOWN_TICKS + 2; i++) tick(w, input);
    expect(w.player.grounded).toBe(false);
    expect(dash(w, input).dashed, 'a second air dash in one flight').toBe(false);
    runUntil(w, input, (x) => x.player.grounded);
    for (let i = 0; i < DASH_COOLDOWN_TICKS; i++) tick(w, input);
    expect(press(w, input).jumped).toBe(true);
    runUntil(w, input, (x) => x.player.vy >= 0);
    expect(dash(w, input).dashed, 'landing restores the AIR dash (the next flight gets one)').toBe(true);
  });

  it('a ground dash stays on the ground: no leftGround, still grounded every tick', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    const first = dash(w, input);
    expect(first.dashed).toBe(true);
    expect(first.leftGround).toBe(false);
    for (let i = 1; i < DASH_TICKS; i++) {
      expect(tick(w, input).leftGround).toBe(false);
      expect(w.player.grounded).toBe(true);
    }
  });

  it('a dash pressed on the same tick as a jump waits for the next tick (the buffer), not burnt', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    input.jumpHeld = true;
    latchDashPress(input);
    const first = press(w, input);
    expect([first.jumped, first.dashed]).toEqual([true, false]);
    expect(w.moves.airDashUsed, 'the jump tick spent the air dash').toBe(false);
    const next = tick(w, input);
    expect(next.dashed, 'the buffered press dashes on the next tick').toBe(true);
    expect(w.player.vx).toBe(DASH_SPEED);
  });

  it('a dash pressed during a hit-stop freeze fires when the freeze lifts', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    // Longer than DASH_BUFFER_TICKS, so a buffer that ran down during the freeze would expire unused.
    w.player.hitstopUntil = w.tickCount + 8;
    w.player.lastHitTick = w.tickCount;
    latchDashPress(input);
    const fired: boolean[] = [];
    for (let i = 0; i < 12; i++) fired.push(tick(w, input).dashed);
    expect(fired.filter(Boolean), `dash edges by tick: ${fired}`).toHaveLength(1);
    expect(fired.slice(0, 8).some(Boolean), 'dashed while frozen').toBe(false);
  });

  it('a jump ends the dash', () => {
    const w = world({ abilities: DASH });
    const input = createSnapshot();
    settle(w, input);
    dash(w, input);
    tick(w, input);
    input.jumpHeld = true;
    expect(press(w, input).jumped).toBe(true);
    expect(w.moves.dashTicks).toBe(0);
    expect(w.player.vy).toBeLessThan(0);
  });
});
