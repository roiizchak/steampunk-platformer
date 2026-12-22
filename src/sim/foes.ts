/**
 * Phase 14B — the two new foes, the steam DRONE (World 3's flying enemy) and THE FOREMAN (the boss of
 * level-15). Pure data and pure steps, like `pieces.ts`; no RNG, no clock.
 *
 * They are NOT members of `EnemySet`. That set is two typed arrays wired through combat, the sprite
 * catalog, health bars and a dozen census gates; a grey-box foe there would need art before it could
 * boot (`catalog` has no slug for it). Here a foe is a level piece with hit points: `applyPlayerAttack`
 * strikes it (it is `Hittable`), `applyWorldDamage` takes contact damage from it, and `piecesView.ts`
 * draws it. Art and the promotion to a catalog slug are 14C.
 *
 * Every counter is per foe and holds while the foe is frozen by hit-stop, so a struck drone resumes
 * its path where it stopped rather than teleporting to where `tickCount` says it should be.
 */
import { frozen } from './hitstop';
import { toWorld } from './player';
import type { Hittable } from './playerAttack';
import type { LocalBox, Rect } from './types';

/* ---------------------------------------------------------------------------------------------- */
/* The drone                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/** 108 × 84 px at RENDER_SCALE 6: smaller than the player, and in the air where nothing else flies. */
export const DRONE_BOX: LocalBox = { x: -9, y: 0, w: 18, h: 14 };
/** One swing (PLAYER_ATTACK_DAMAGE 20) brings it down. */
export const DRONE_HP = 20;
/** The same as a spike: a drone is a hazard that moves. */
export const DRONE_DAMAGE = 20;

export interface DroneSpec {
  /** Feet (bottom-centre) at the start of the path, px. */
  x: number;
  y: number;
  /** The far end of the path is (x + travelX, y + travelY), px. */
  travelX: number;
  travelY: number;
  /** Ticks for a full there-and-back. */
  period: number;
  offset: number;
}

export interface DroneSim extends Hittable, DroneSpec {
  x0: number;
  y0: number;
  /** The path position, advanced one per tick the drone is not frozen. */
  phase: number;
}

export function droneFrom(spec: DroneSpec): DroneSim {
  return {
    ...spec,
    x0: spec.x,
    y0: spec.y,
    phase: spec.offset,
    hp: DRONE_HP,
    lastHitSwing: -1,
    hitstopUntil: -1,
    lastHitTick: -1,
  };
}

/** 0 → 1 → 0 over `period` ticks. A period of 0 or less holds at 0 (a hovering drone). */
export function pingPong(phase: number, period: number): number {
  if (period <= 0) return 0;
  const half = period / 2;
  const p = ((phase % period) + period) % period;
  return p < half ? p / half : (period - p) / half;
}

export function stepDrones(drones: DroneSim[], tickCount: number): void {
  for (const drone of drones) {
    if (drone.hp <= 0 || frozen(drone, tickCount)) continue;
    drone.phase += 1;
    const t = pingPong(drone.phase, drone.period);
    drone.x = drone.x0 + Math.round(drone.travelX * t);
    drone.y = drone.y0 + Math.round(drone.travelY * t);
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* The Foreman                                                                                     */
/* ---------------------------------------------------------------------------------------------- */

/** 240 × 360 px at RENDER_SCALE 6 — a head taller and twice as wide as the player. */
export const FOREMAN_BOX: LocalBox = { x: -20, y: 0, w: 40, h: 60 };
/** Eight swings. */
export const FOREMAN_HP = 160;
export const FOREMAN_DAMAGE = 20;
export const FOREMAN_WALK_SPEED = 3;
export const FOREMAN_WALK_TICKS = 120;
/** The telegraph: he stops and leans in. Long enough to see and jump. */
export const FOREMAN_WINDUP_TICKS = 40;
export const FOREMAN_CHARGE_SPEED = 16;
/** After a charge ends at the arena wall he is dazed, harmless, and open. */
export const FOREMAN_STUN_TICKS = 90;

export type ForemanMode = 'walk' | 'windup' | 'charge' | 'stunned';

export interface ForemanSpec {
  /** Feet (bottom-centre) at the start, px. */
  x: number;
  y: number;
  /** The arena floor's left and right EDGES, px. His body stays inside them. */
  arenaMin: number;
  arenaMax: number;
}

export interface ForemanSim extends Hittable, ForemanSpec {
  facing: -1 | 1;
  mode: ForemanMode;
  /** Ticks in the current mode. Held while frozen. */
  counter: number;
  /**
   * Did he actually move this tick? Walking, he is held at the arena wall while the player is outside
   * it, and still when within one step of them — and a walk cycle drawn on the spot read as "stuck"
   * (owner, 2026-12-22). Drawing only: nothing in the sim reads it.
   */
  moved: boolean;
}

export function foremanFrom(spec: ForemanSpec): ForemanSim {
  return { ...spec, facing: -1, mode: 'walk', counter: 0, moved: false, hp: FOREMAN_HP, lastHitSwing: -1, hitstopUntil: -1, lastHitTick: -1 };
}

export function foremanAlive(foreman: ForemanSim | null): boolean {
  return foreman !== null && foreman.hp > 0;
}

/** Does his body hurt to touch right now? Dazed, he does not. */
export function foremanHarmful(foreman: ForemanSim): boolean {
  return foreman.hp > 0 && foreman.mode !== 'stunned';
}

/**
 * Walk toward the player for FOREMAN_WALK_TICKS, wind up facing them, charge until the arena wall,
 * then stand dazed. A fixed rhythm a player can learn — jump the charge, hit him while he is dazed.
 * Deterministic: the only input is where the player stands.
 */
export function stepForeman(foreman: ForemanSim, playerX: number, tickCount: number, scale: number): void {
  if (foreman.hp <= 0 || frozen(foreman, tickCount)) {
    foreman.moved = false;
    return;
  }
  // Until the player steps onto his floor he waits at his post, facing them. Before this he walked to the
  // arena's edge and ran his whole rhythm there on the spot, a charge of zero length included (owner,
  // 2026-12-22: "he got stuck in the place").
  if (foreman.mode === 'walk' && (playerX < foreman.arenaMin || playerX > foreman.arenaMax)) {
    foreman.facing = playerX >= foreman.x ? 1 : -1;
    foreman.moved = false;
    return;
  }
  const before = foreman.x;
  const half = (FOREMAN_BOX.w / 2) * scale;
  const min = foreman.arenaMin + half;
  const max = foreman.arenaMax - half;
  foreman.counter += 1;
  const toward: -1 | 1 = playerX >= foreman.x ? 1 : -1;
  switch (foreman.mode) {
    case 'walk':
      foreman.facing = toward;
      if (Math.abs(playerX - foreman.x) > FOREMAN_WALK_SPEED) foreman.x += toward * FOREMAN_WALK_SPEED;
      if (foreman.counter >= FOREMAN_WALK_TICKS) enter(foreman, 'windup');
      break;
    case 'windup':
      if (foreman.counter >= FOREMAN_WINDUP_TICKS) enter(foreman, 'charge');
      break;
    case 'charge':
      foreman.x += foreman.facing * FOREMAN_CHARGE_SPEED;
      if (foreman.x <= min || foreman.x >= max) enter(foreman, 'stunned');
      break;
    case 'stunned':
      if (foreman.counter >= FOREMAN_STUN_TICKS) enter(foreman, 'walk');
      break;
  }
  foreman.x = Math.min(max, Math.max(min, foreman.x));
  foreman.moved = foreman.x !== before;
}

function enter(foreman: ForemanSim, mode: ForemanMode): void {
  foreman.mode = mode;
  foreman.counter = 0;
}

/* ---------------------------------------------------------------------------------------------- */
/* Contact                                                                                         */
/* ---------------------------------------------------------------------------------------------- */

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** The first foe whose body touches `box` and can hurt, with its damage; null when none. */
export function foeContact(
  drones: readonly DroneSim[],
  foreman: ForemanSim | null,
  box: Rect,
  scale: number,
): { x: number; damage: number } | null {
  for (const drone of drones) {
    if (drone.hp > 0 && overlaps(box, toWorld(DRONE_BOX, drone.x, drone.y, 1, scale))) return { x: drone.x, damage: DRONE_DAMAGE };
  }
  if (foreman !== null && foremanHarmful(foreman) && overlaps(box, toWorld(FOREMAN_BOX, foreman.x, foreman.y, 1, scale))) {
    return { x: foreman.x, damage: FOREMAN_DAMAGE };
  }
  return null;
}
