/**
 * Phase 14 — the new moves and level pieces. Engine-free, deterministic, integer ticks, pixels.
 *
 * ## Where each piece slots into the tick contract (`tick.ts`) — no step renumbered
 *
 *   4d. Level pieces move: lifts and conveyors carry their rider, crumbling grates count down.
 *       BEFORE step 5 so the rider's own motion this tick starts from where the lift put it.
 *   6.  WIDENED: wall slide caps the fall speed while pushing into a wall (`wallJump` ability).
 *   7.  WIDENED: if the ground/coyote jump did not fire, a wall jump, else an air jump, may fire.
 *   9.  WIDENED: one-way ledges land the player after the static resolve; wall contact is measured.
 *   9e. Checkpoints and vents — after 9d, reading the body's resolved position.
 *   10. WIDENED: landing restores the air jump.
 *
 * ## Abilities come from the LEVEL
 *
 * `World.abilities` is set from the level's `abilities` map property. World 1 grants nothing, so a
 * world built the old way (`createWorld({ seed, scale })`) runs exactly the shipped rules: every new
 * branch below is behind an ability flag or behind a piece list that defaults to empty.
 */

import { PLAYER_BOX, toWorld } from './player';
import type { PlayerSim } from './playerSim';
import type { Rect } from './types';

export interface Abilities {
  /** Steam boots: one extra jump per airtime. World 2 onward. */
  doubleJump: boolean;
  /** Grip gauntlets: slide down a wall you push into, and kick off it. World 3 onward. */
  wallJump: boolean;
  /** Pressure valve (Phase 14B): a short burst that ignores gravity — once on the ground, once per flight. */
  dash: boolean;
}

export const NO_ABILITIES: Abilities = Object.freeze({ doubleJump: false, wallJump: false, dash: false });

/** Parse a level's `abilities` property: a comma list of ability names. Unknown names throw. */
export function parseAbilities(text: string | null): Abilities {
  const out: Abilities = { doubleJump: false, wallJump: false, dash: false };
  for (const name of (text ?? '').split(',').map((s) => s.trim()).filter((s) => s.length > 0)) {
    if (name !== 'doubleJump' && name !== 'wallJump' && name !== 'dash') {
      throw new Error(`unknown ability "${name}" — expected doubleJump, wallJump or dash`);
    }
    out[name] = true;
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------ */
/* Tuning. Every duration is ticks, every distance px, every speed px/tick.                          */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The air jump's impulse as a fraction of `jumpVelocity`. At 0.8 the second jump rises
 * 0.64 × 437 ≈ 280 px — about three tiles — so a double jump reaches ~7.5 tiles, against ~4.5 single.
 */
export const AIR_JUMP_RATIO = 0.8;
/** Air jumps per airtime. */
export const AIR_JUMPS = 1;
/** Fall speed cap while sliding down a wall. `maxFallSpeed` is 51.6; this is a slow, readable slide. */
export const WALL_SLIDE_MAX_VY = 6;
/** A wall jump's horizontal kick, away from the wall. Equal to `runMax`. */
export const WALL_KICK_VX = 9;
/** A wall jump's impulse as a fraction of `jumpVelocity`. */
export const WALL_KICK_RATIO = 0.9;
/** Ticks after a wall jump during which the kick, not the stick, steers. Stops instant re-grab. */
export const WALL_KICK_LOCK_TICKS = 10;
/** The dash: DASH_TICKS ticks at DASH_SPEED px/tick with no gravity, then DASH_COOLDOWN_TICKS before the next. */
export const DASH_TICKS = 12;
export const DASH_SPEED = 20;
export const DASH_COOLDOWN_TICKS = 30;
/** A dash press waits this many ticks for a tick that can take it (a jump tick, a freeze, the cooldown's tail). */
export const DASH_BUFFER_TICKS = 6;
/** A body this close to a wall face counts as touching it. Below 1 px: the resolver snaps exactly. */
const CONTACT_EPS = 0.5;

/* ------------------------------------------------------------------------------------------------ */
/* Per-player move state — kept on World, not PlayerSim, so no existing PlayerSim literal changes.   */
/* ------------------------------------------------------------------------------------------------ */

export interface MoveState {
  /** Air jumps spent this airtime. Reset on landing (step 10) and on a vent launch. */
  airJumpsUsed: number;
  /** Wall contact measured at step 9 of the PREVIOUS tick: -1 wall on the left, 1 on the right. */
  wallDir: -1 | 0 | 1;
  /** Ticks since the last wall jump, saturating at `WALL_KICK_LOCK_TICKS` (= unlocked). */
  ticksSinceWallKick: number;
  /** The direction of that kick, which steers while the lock is open. */
  kickDir: -1 | 1;
  /** Index into `World.ledges` of the ledge the player stood on at the end of last tick, or -1. */
  riding: number;
  /** Was the body inside an ON vent last tick? Makes `ventLaunched` an entry edge. */
  inVent: boolean;
  /** Ticks of dash left; 0 when not dashing. Advanced at step 13, so a frozen tick does not spend it. */
  dashTicks: number;
  dashDir: -1 | 1;
  /** Ticks until the next dash may start. */
  dashCooldown: number;
  /** The flight's one air dash is spent; landing (step 10) restores it. */
  airDashUsed: boolean;
  /** Ticks since dash was pressed, saturating at `DASH_BUFFER_TICKS` (= no press waiting). */
  ticksSinceDashPressed: number;
}

export function freshMoves(): MoveState {
  return {
    airJumpsUsed: 0,
    wallDir: 0,
    ticksSinceWallKick: WALL_KICK_LOCK_TICKS,
    kickDir: 1,
    riding: -1,
    inVent: false,
    dashTicks: 0,
    dashDir: 1,
    dashCooldown: 0,
    airDashUsed: false,
    ticksSinceDashPressed: DASH_BUFFER_TICKS,
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* Pieces                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** A brass steam valve. Touching it moves the respawn point to its base. */
export interface CheckpointSim extends Rect {
  reached: boolean;
}

/** A steam vent: while ON, a body inside it is launched upward. */
export interface VentSim extends Rect {
  /** Upward launch speed, px/tick (positive). */
  launch: number;
  /** Full cycle length in ticks; 0 means always on. */
  period: number;
  /** Ticks of each cycle the vent is on, from the cycle's start. */
  onTicks: number;
  /** Cycle offset in ticks, so neighbouring vents can alternate. */
  offset: number;
}

/** A one-way ledge you land on from above: a piston lift, a crumbling grate, or a conveyor. */
export interface LedgeSim extends Rect {
  /** Where the ledge starts (top-left). `x`/`y` above are its CURRENT position. */
  x0: number;
  y0: number;
  /** Full travel from the start, px. A lift ping-pongs between start and start + travel. */
  travelX: number;
  travelY: number;
  /** Ticks for one full there-and-back trip; 0 = static. */
  period: number;
  /** Cycle offset in ticks. */
  offset: number;
  /** This tick's motion, px — what the rider is carried by. */
  dx: number;
  dy: number;
  /** Conveyor belt speed, px/tick, added to a rider's x every tick. 0 = no belt. */
  belt: number;
  /** Ticks a rider may stand before the grate gives way; 0 = never crumbles. */
  crumbleTicks: number;
  /** Ticks a crumbled grate stays gone. */
  respawnTicks: number;
  /** The tick a rider first stood on it this cycle, or -1. */
  crumbleStart: number;
  /** While `tickCount < goneUntil` the grate is gone. -1 = present. */
  goneUntil: number;
}

/** Where the ledge is on `tick`: a triangle wave between start and start + travel. Pure. */
export function ledgePosition(ledge: LedgeSim, tick: number): { x: number; y: number } {
  if (ledge.period <= 0) return { x: ledge.x0, y: ledge.y0 };
  const half = ledge.period / 2;
  const phase = (((tick + ledge.offset) % ledge.period) + ledge.period) % ledge.period;
  const t = phase < half ? phase / half : (ledge.period - phase) / half;
  return { x: ledge.x0 + Math.round(ledge.travelX * t), y: ledge.y0 + Math.round(ledge.travelY * t) };
}

export function ledgePresent(ledge: LedgeSim, tick: number): boolean {
  return !(ledge.goneUntil >= 0 && tick < ledge.goneUntil);
}

export function ventOn(vent: VentSim, tick: number): boolean {
  if (vent.period <= 0) return true;
  const phase = (((tick + vent.offset) % vent.period) + vent.period) % vent.period;
  return phase < vent.onTicks;
}

/* ------------------------------------------------------------------------------------------------ */
/* World-facing steps. Each takes the narrowest slice of World it needs.                             */
/* ------------------------------------------------------------------------------------------------ */

interface PiecesWorld {
  tickCount: number;
  scale: number;
  player: PlayerSim;
  moves: MoveState;
  ledges: LedgeSim[];
  solids: Rect[];
}

/**
 * Step 4d. Move every ledge to this tick's position, carry the rider by its motion plus its belt,
 * and run the crumble clocks. A rider whose grate is now gone is no longer riding.
 */
export function stepLedges(world: PiecesWorld): void {
  const { tickCount, ledges, moves, player } = world;
  for (const [index, ledge] of ledges.entries()) {
    const at = ledgePosition(ledge, tickCount);
    ledge.dx = at.x - ledge.x;
    ledge.dy = at.y - ledge.y;
    ledge.x = at.x;
    ledge.y = at.y;

    if (ledge.goneUntil >= 0 && tickCount >= ledge.goneUntil) {
      ledge.goneUntil = -1;
      ledge.crumbleStart = -1;
    }

    const riding = moves.riding === index && player.grounded;
    if (riding && ledge.crumbleTicks > 0 && ledge.crumbleStart < 0) {
      ledge.crumbleStart = tickCount;
    }
    if (ledge.crumbleStart >= 0 && tickCount - ledge.crumbleStart >= ledge.crumbleTicks) {
      ledge.goneUntil = tickCount + ledge.respawnTicks;
      ledge.crumbleStart = -1;
    }

    if (riding) {
      if (!ledgePresent(ledge, tickCount)) {
        moves.riding = -1;
        player.grounded = false;
        continue;
      }
      carry(player, ledge.dx + ledge.belt, ledge.dy, world.solids, world.scale);
    }
  }
}

/**
 * Move a rider with its ledge, one axis at a time, never INTO a static solid. A rider half on a cliff
 * top while its lift sinks would otherwise be pushed down into the cliff each tick and fall through
 * it — level-10's lift did exactly that. A blocked descent leaves the rider standing on the solid.
 */
function carry(player: PlayerSim, dx: number, dy: number, solids: readonly Rect[], scale: number): void {
  const hits = (): Rect | undefined => {
    const b = toWorld(PLAYER_BOX, player.x, player.y, 1, scale);
    return solids.find((s) => b.x < s.x + s.w && b.x + b.w > s.x && b.y < s.y + s.h && b.y + b.h > s.y);
  };
  if (dx !== 0) {
    player.x += dx;
    if (hits() !== undefined) player.x -= dx;
  }
  if (dy !== 0) {
    player.y += dy;
    const s = hits();
    if (s !== undefined) player.y = dy > 0 ? s.y : player.y - dy;
  }
}

/**
 * Step 9, widened. After the static resolve: land on a one-way ledge if the feet came down through
 * its top this tick. Returns whether the player is standing on a ledge. Sets `moves.riding`.
 */
export function landOnLedges(world: PiecesWorld, previousY: number): boolean {
  const { player, ledges, moves, scale, tickCount } = world;
  moves.riding = -1;
  if (player.vy < 0) return false;
  const box = toWorld(PLAYER_BOX, player.x, player.y, 1, scale);
  for (const [index, ledge] of ledges.entries()) {
    if (!ledgePresent(ledge, tickCount)) continue;
    if (box.x + box.w <= ledge.x || box.x >= ledge.x + ledge.w) continue;
    // Feet were at or above the top (allowing for the ledge's own rise this tick) and are now at or
    // below it. One-way: a body coming up from underneath passes through.
    const feetWereAbove = previousY <= ledge.y + Math.abs(ledge.dy) + 0.01;
    if (feetWereAbove && player.y >= ledge.y) {
      player.y = ledge.y;
      player.vy = 0;
      moves.riding = index;
      return true;
    }
  }
  return false;
}

/** Step 9, widened. Which wall (if any) the body's box is pressed against. */
export function measureWall(player: PlayerSim, solids: readonly Rect[], scale: number): -1 | 0 | 1 {
  const box = toWorld(PLAYER_BOX, player.x, player.y, 1, scale);
  for (const s of solids) {
    // Must overlap vertically by more than a sliver, so a floor corner is not a wall.
    if (box.y + box.h <= s.y + 1 || box.y >= s.y + s.h - 1) continue;
    if (Math.abs(box.x - (s.x + s.w)) <= CONTACT_EPS) return -1;
    if (Math.abs(box.x + box.w - s.x) <= CONTACT_EPS) return 1;
  }
  return 0;
}

interface PointsWorld {
  scale: number;
  tickCount: number;
  player: PlayerSim;
  moves: MoveState;
  spawn: { x: number; y: number };
  checkpoints: CheckpointSim[];
  vents: VentSim[];
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Step 9e. Returns the two edges: a checkpoint reached this tick, a vent launch this tick. */
export function stepCheckpointsAndVents(world: PointsWorld): { checkpoint: boolean; vent: boolean } {
  const { player, scale } = world;
  const box = toWorld(PLAYER_BOX, player.x, player.y, 1, scale);
  let checkpoint = false;
  let vent = false;
  if (player.state !== 'death') {
    for (const cp of world.checkpoints) {
      if (!cp.reached && overlaps(box, cp)) {
        cp.reached = true;
        world.spawn = { x: cp.x + cp.w / 2, y: cp.y + cp.h };
        checkpoint = true;
      }
    }
  }
  let inVent = false;
  for (const v of world.vents) {
    if (!ventOn(v, world.tickCount) || !overlaps(box, v)) continue;
    inVent = true;
    if (!world.moves.inVent) vent = true;
    player.vy = Math.min(player.vy, -v.launch);
    player.grounded = false;
    player.jumpCutPending = false;
    world.moves.airJumpsUsed = 0;
    world.moves.riding = -1;
  }
  world.moves.inVent = inVent;
  return { checkpoint, vent };
}
