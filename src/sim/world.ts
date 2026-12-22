import { type DroneSpec, type ForemanSpec, droneFrom, foremanFrom } from './foes';
/**
 * World construction — split out of `tick.ts` (which holds the numbered tick-step order, the
 * thing that file must stay under 400 lines to keep readable) because this is world
 * CONSTRUCTION, not the tick order itself. Re-exported from `tick.ts` so every existing
 * importer — several tests and `GameScene` import `createWorld` straight from `'./tick'` — is
 * unaffected. See `tick.ts`'s header before changing anything about tick ORDER; this file only
 * builds the initial `World` the tick order then advances.
 */

import { createTuning } from './player';
import { PLAYER_MAX_HP, IFRAME_TICKS } from './combat';
import { type EnemySpawn, spawnEnemies } from './enemies';
import { type WorldBounds } from './hazards';
import { type GearSpawn, spawnGears } from './pickups';
import { createRng } from './rng';
import {
  type Abilities,
  type CheckpointSim,
  type LedgeSim,
  type VentSim,
  NO_ABILITIES,
  freshMoves,
} from './pieces';
import type { Rect, World } from './types';

/**
 * Grey-box collision geometry: a floor and two raised platforms with a gap between them.
 *
 * The gap is not decoration. Coyote time can only be observed by walking OFF something, so a world
 * with no ledge makes criterion 2.3 testable only through an artificial "force ungrounded" hook —
 * and a hook that fakes the precondition cannot prove the real one works.
 *
 * Phase 3 replaces the SOURCE of these rects with Tiled collision data. The resolver does not
 * change, which is the point of keeping them plain data.
 */
export const GREY_BOX_SOLIDS: Rect[] = [
  { x: 0, y: 960, w: 1920, h: 120 },
  { x: 420, y: 780, w: 280, h: 32 },
  { x: 980, y: 640, w: 240, h: 32 },
];

/**
 * Where the player starts: on the left platform's surface, with its right edge to walk off.
 *
 * `SPAWN_Y` is the platform's top, not a height above it. Spawning in mid-air would mean every
 * fixture had to know how many ticks the drop takes before it could assert anything about a
 * grounded player — a constant that changes whenever gravity is retuned, silently turning
 * fixtures vacuous. Placed on the surface, the player is grounded after exactly one tick.
 */
const SPAWN_X = 470;
const SPAWN_Y = 780;

/**
 * The grey-box world's extent.
 *
 * Measured from `GREY_BOX_SOLIDS` rather than typed: the floor spans 0..1920 and its underside is
 * at 1080, so those ARE the edges. Typing them separately is how a level and its bounds drift.
 */
const GREY_BOX_BOUNDS: WorldBounds = { widthPx: 1920, heightPx: 1080 };

export interface CreateWorldOptions {
  seed: number;
  /** Art and collision scale (vault 2.11). Required — a forgetful call site is a typecheck error. */
  scale: number;
  solids?: Rect[];
  /** Defaults to the grey-box extent, so Phase 2's fixtures keep the world they were written in. */
  bounds?: WorldBounds;
  hazards?: Rect[];
  /** Level placements. `spawnEnemies` turns each into the live entity its slug names. */
  enemies?: readonly EnemySpawn[];
  /**
   * Gear placements from the level's object layer. Optional for the same reason `spawn` is: every
   * pre-Phase-6 fixture is entitled to a world with nothing to collect.
   */
  gears?: readonly GearSpawn[];
  /**
   * The player's feet at level start. Defaults to the grey-box spawn above.
   *
   * Optional on purpose: Phase 3 feeds this from the shipped `.tmj`'s spawn object, while every
   * Phase 2 unit fixture keeps the grey-box default it was written against. A required field here
   * would have meant editing forty call sites to say "unchanged".
   */
  spawn?: { x: number; y: number };
  /**
   * The level's exit — Phase 8. Defaults to `null`, and step 9d no-ops on that.
   *
   * Optional for the same reason `spawn` and `gears` are, and the reason is worth restating because
   * the null default is load-bearing rather than lazy: this project has forty-odd fixtures that call
   * `createWorld({ seed, scale })` and are entitled to a world with nothing to finish. A required
   * field would have meant editing every one to say "no exit here".
   *
   * ⚠️ The cost is that "9d no-ops on null" can silently become "9d never fires". That IS gated from
   * both directions — but **not by the file this comment used to name**, and the correction is worth
   * more than the citation *(inventory 5.19)*.
   *
   * | direction | what actually holds it |
   * |---|---|
   * | a null-goal world never completes | `goal-completion.test.ts` — *"does not complete a world with no goal, however far the player runs"* |
   * | a shipped level's exit reaches the sim | `level-goal-fits.test.ts` (the five `.tmj` rects, read from the files) · `level-pick.test.ts` (`worldOptionsFor` passes `goal` through) · the auto-play completions built by `levelAutoPlay.ts` |
   *
   * This said `goal-completion.test.ts` gated both. It gates only the first — **every world in it is
   * built by hand and it never opens a `.tmj`**. The second direction is real and is spread across
   * three other files, which is why nobody noticed the citation was wrong.
   *
   * Measured 2026-08-23 rather than argued, because a comment claiming coverage is exactly the thing
   * that should not be taken on trust: `goal: goal ?? null` → `goal: null` reds **67** tests;
   * deleting `goal: level.goal` from `worldOptionsFor` reds one named for it; making
   * `containedInGoal`'s top edge strict reds **49**. A purpose-built end-to-end gate was written for
   * this item and then **deleted** — every mutation it named was already caught, and a redundant
   * gate is worse than none, because it implies the coverage elsewhere is thinner than it is.
   */
  goal?: Rect | null;
  /**
   * DEBUG ONLY. Scales every hit-stop freeze; defaults to 1, which is what every shipped build gets.
   *
   * See `World.hitstopScale` for why it exists — it is the `?hitstop=0` arm of Phase 9's freeze
   * gate, and it is optional here for the same reason `spawn`, `gears` and `goal` are: forty-odd
   * fixtures call `createWorld({ seed, scale })` and none of them should have to say "unchanged".
   */
  hitstopScale?: number;
  /* --- Phase 14. All optional, all default to none: a World-1 world is built exactly as before. --- */
  abilities?: Abilities;
  checkpoints?: readonly Rect[];
  vents?: readonly VentSpec[];
  ledges?: readonly LedgeSpec[];
  /** Phase 14B foes. */
  drones?: readonly DroneSpec[];
  foreman?: ForemanSpec | null;
}

/** A vent as a level authors it. See `VentSim`. */
export type VentSpec = Omit<VentSim, never>;

/** A ledge as a level authors it: its start rect, travel, timing, belt and crumble. See `LedgeSim`. */
export interface LedgeSpec extends Rect {
  travelX?: number;
  travelY?: number;
  period?: number;
  offset?: number;
  belt?: number;
  crumbleTicks?: number;
  respawnTicks?: number;
}

function ledgeFrom(spec: LedgeSpec): LedgeSim {
  return {
    x: spec.x, y: spec.y, w: spec.w, h: spec.h,
    x0: spec.x, y0: spec.y,
    travelX: spec.travelX ?? 0, travelY: spec.travelY ?? 0,
    period: spec.period ?? 0, offset: spec.offset ?? 0,
    dx: 0, dy: 0,
    belt: spec.belt ?? 0,
    crumbleTicks: spec.crumbleTicks ?? 0, respawnTicks: spec.respawnTicks ?? 0,
    crumbleStart: -1, goneUntil: -1,
  };
}

export function createWorld({
  seed,
  scale,
  solids,
  spawn,
  bounds,
  hazards,
  enemies,
  gears,
  goal,
  hitstopScale,
  abilities,
  checkpoints,
  vents,
  ledges,
  drones,
  foreman,
}: CreateWorldOptions): World {
  if (!(scale > 0) || !Number.isFinite(scale)) {
    throw new Error(`createWorld: scale must be a finite number greater than 0, got ${scale}`);
  }
  // 🔴 The integer-tick invariant, enforced where the rule LIVES rather than only at the DOM parser.
  //
  // `hitstopScaleFromSearch` (`src/scenes/gameLevelPick.ts`) checks the same thing and production is
  // closed by it — but it is one call site, and `freezePair` computes `tickCount + HITSTOP_TICKS[i] *
  // scale` with no check of its own. Any fixture, dev spawn or future caller of `createWorld` could
  // put a FLOAT deadline inside `src/sim/`, against CLAUDE.md §3's "every duration is an integer
  // count of 60 Hz ticks" — and `?hitstop=1.5` also collides `playerHurt` 9 with `lethal` 9 in
  // `impactOf`'s reverse lookup, which draws the wrong particles with nothing red anywhere. This
  // file already demonstrates the guard shape one line up; the rule belongs beside it.
  if (hitstopScale !== undefined && !(Number.isSafeInteger(hitstopScale) && hitstopScale >= 0)) {
    throw new Error(`createWorld: hitstopScale must be a non-negative safe integer, got ${hitstopScale}`);
  }

  const tuning = createTuning();
  return {
    tickCount: 0,
    rng: createRng(seed),
    tickRoll: 0,
    // The same defaults the player below is built from, kept so a respawn returns to the place the
    // level actually started the player — never to a second, drifting copy of that decision.
    spawn: { x: spawn?.x ?? SPAWN_X, y: spawn?.y ?? SPAWN_Y },
    solids: solids ?? GREY_BOX_SOLIDS,
    bounds: bounds ?? GREY_BOX_BOUNDS,
    hazards: hazards ?? [],
    enemies: spawnEnemies(enemies ?? []),
    projectiles: [],
    gears: spawnGears(gears ?? []),
    gearsCollected: 0,
    goal: goal ?? null,
    completed: false,
    goalEntryTicks: null,
    goalEntryBlocked: false,
    tuning,
    scale,
    hitstopScale: hitstopScale ?? 1,
    abilities: { ...(abilities ?? NO_ABILITIES) },
    moves: freshMoves(),
    deaths: 0,
    checkpoints: (checkpoints ?? []).map((r): CheckpointSim => ({ x: r.x, y: r.y, w: r.w, h: r.h, reached: false })),
    vents: (vents ?? []).map((v) => ({ ...v })),
    ledges: (ledges ?? []).map(ledgeFrom),
    drones: (drones ?? []).map(droneFrom),
    foreman: foreman ? foremanFrom(foreman) : null,
    player: {
      x: spawn?.x ?? SPAWN_X,
      y: spawn?.y ?? SPAWN_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      state: 'fall',
      // Both windows start CLOSED. Seeding them at 0 would mean "the window just opened", and the
      // player would get a free coyote jump out of thin air on the first tick of the game.
      ticksSinceGrounded: tuning.coyoteTicks,
      ticksSinceJumpPressed: tuning.jumpBufferTicks,
      jumpCutPending: false,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      combatCounter: 0,
      // CLOSED, for the same reason as the two windows above: seeding at 0 would spawn the player
      // invulnerable for three quarters of a second.
      iFrameCounter: IFRAME_TICKS,
      // FIX 2: no impulse has landed yet.
      knockbackPending: false,
      // Phase 9: never frozen, never hit, never swung. `-1` is the sentinel `lastHitSwing` uses.
      hitstopUntil: -1,
      lastHitTick: -1,
      swingStartTick: -1,
      hitstopSwing: -1,
      strideCounter: 0,
      strideGait: null,
      // Phase 9 review round: never landed. `-1` is `lastHitTick`'s sentinel, used for the same
      // reason — a `0` here would read as "landed on tick 0" and squash the player on spawn.
      landedTick: -1,
      landedFallSpeed: 0,
    },
  };
}
