import { RENDER_SCALE } from '../../src/game/constants';
import type { LevelData } from '../../src/game/tilemap';
import { createSnapshot, latchAttackPress, latchDashPress, latchJumpPress } from '../../src/sim/input';
import { foremanAlive } from '../../src/sim/foes';
import { WALL_KICK_LOCK_TICKS } from '../../src/sim/pieces';
import { PLAYER_BOX } from '../../src/sim/player';
import { createWorld, tick } from '../../src/sim/tick';
import { worldOptionsFor } from '../../src/scenes/gameLevelPick';
import { ledgePresent } from '../../src/sim/pieces';
import type { InputSnapshot, Rect, World } from '../../src/sim/types';

/**
 * The auto-player, shared by the two traversal gates that ask different questions of it.
 *
 * Extracted from `level-completable.test.ts` when `level-hazard-free.test.ts` was written. Both had
 * to run the same policy over the same shipped worlds, and a second copy of `groundAhead` is exactly
 * how the two would come to disagree about what a pit is *(vault 5.3)*. The measured constants below
 * — `LOOK_DOWN_PX`, `LOOK_AHEAD_PX` — each cost a false red, and their reasons are kept verbatim.
 *
 * **The two questions, and why they are two:**
 *
 *  - *can this level be finished at all?* — enemies live, damage allowed, 100 hp and respawn carry
 *    it. That is `level-completable.test.ts`, and its answer must not change.
 *  - *is every hazard on the route crossable WITHOUT touching it?* — enemies off, damage forbidden.
 *    That is `level-hazard-free.test.ts`, and it is a new gate. The Codex plan review found that
 *    nothing in the project could answer it: the traversal probe reads a frozen retired level, and
 *    the completable auto-player tanks the hits with a `groundAhead` that never reads a hazard. So
 *    a spike run wider than the measured 252 px impassable limit could ship with a green suite.
 */

const HALF_W = (PLAYER_BOX.w / 2) * RENDER_SCALE;

/**
 * How long the auto-player gets. Generous, and a BOUND rather than a measurement — the callers
 * assert `completed`, never the tick count, so a faster or slower route is not a failure.
 */
export const MAX_TICKS = 12_000;

/**
 * ⚠️ **`LOOK_DOWN_PX` is 600, and it is not a tolerance — it is the difference between a drop and a
 * pit.** The first draft allowed 240 px, which is less than one 4-tile step, so stepping off a
 * ziggurat onto the floor 288 px below read as *no ground ahead*. The auto-player jumped, and on
 * level-02 that carried it straight OVER the exit: the goal is 288 px tall standing on the floor,
 * and a running jump off a 1632 px ledge keeps the whole player box above it. It finished at x 10686
 * of 10752 having never touched a goal it had passed through the air. A real pit has no ground at
 * any depth, so a generous look-down costs nothing and a stingy one invents pits that are not there.
 */
const LOOK_DOWN_PX = 600;

/**
 * 🔴 Small on purpose: the jump fires when the leading edge is essentially AT the hole. That is the
 * trigger `level-traversal.test.ts` measured its 288 px clearable gap with — the obstacle's own left
 * edge is the LATEST honest moment to jump, so a test that passes there passes for any earlier press
 * too — and copying it is what makes the measurement transferable. The first draft looked 120 px
 * ahead, which jumps 120 px early, which costs 120 px of the 288 px reach: the auto-player fell into
 * the third gap of level-04 nine times and never got past it.
 */
const LOOK_AHEAD_PX = 16;

export interface Run {
  completed: boolean;
  ticks: number;
  furthestX: number;
  deaths: number;
  /** How many ticks the player was hurt on. `playerHurt` is an emitted EDGE, never diffed hp (2.5). */
  hurts: number;
  /** Where the first hit landed, for a message that names the spike rather than the level. */
  firstHurtX: number | null;
  /** Phase 14 non-vacuity: what the run actually USED. A level that teaches a move must be finished with it. */
  airJumps: number;
  ventLaunches: number;
  /** Ticks spent standing on a MOVING ledge. */
  rideTicks: number;
  /** Phase 14B: dashes the run took. */
  dashes: number;
  /** Gears this run collected — the gear-collectability proof for worlds the segment graph cannot model. */
  gears: number;
  /** Phase 14B: swings taken, and whether the Foreman fell. */
  swings: number;
  foremanDefeated: boolean;
  /** Phase 14B: wall kicks the run took. */
  wallJumps: number;
}

export interface AutoPlayOptions {
  /**
   * Treat a hazard as ground that ends, so the policy JUMPS it rather than walking into it.
   *
   * Off for the completable gate, whose claim is "this level can be finished", not "finished
   * flawlessly". On for the hazard-free gate, which is the only thing that makes its zero-damage
   * assertion a statement about the LEVEL rather than about the policy's indifference to pain.
   */
  avoidHazards?: boolean;
  /**
   * Include the shipped enemies. Off isolates hazard geometry from enemy interference, the same
   * separation `level-reach.test.ts` makes for terrain — a route blocked by a patrolling scavenger
   * is a different question from a spike run nobody can jump, and conflating them makes a red
   * unreadable.
   */
  withEnemies?: boolean;
  /** Debug: when given, every jump press and death is appended here as a line. */
  trace?: string[];
  /** Debug: called after every tick with the live world (read it; never write it). */
  onTick?: (world: World) => void;
}

/** The exact shipped world. Nothing omitted, nothing substituted, unless an option says so. */
export function shippedWorld(level: LevelData, seed: number, options: AutoPlayOptions = {}): World {
  // 🔴 Phase 14 (Codex plan review 2a): built through `worldOptionsFor`, the BROWSER's own path, so a
  // field the game forgets to hand the sim (abilities, pieces) is forgotten here too and goes red.
  return createWorld({
    ...worldOptionsFor(level),
    seed,
    scale: RENDER_SCALE,
    enemies: options.withEnemies === false ? [] : level.enemies,
    // Phase 14B foes are enemies for this switch too: a clean run isolates terrain from everything that fights.
    ...(options.withEnemies === false ? { drones: [], foreman: null } : {}),
  });
}

/**
 * Phase 14: ground the policy can stand on RIGHT NOW in this world — static solids, present ledges at
 * their current position, and vents (which launch rather than hold, but are a way forward).
 */
function worldGroundAhead(level: LevelData, world: World, x: number, feetY: number): boolean {
  if (groundAhead(level, x, feetY)) return true;
  const within = (r: Rect) => r.x <= x && r.x + r.w >= x && r.y >= feetY - 8 && r.y <= feetY + LOOK_DOWN_PX;
  return (
    world.ledges.some((l) => ledgePresent(l, world.tickCount) && within(l)) ||
    world.vents.some((v) => v.x <= x && v.x + v.w >= x && v.y + v.h >= feetY - 8 && v.y <= feetY + LOOK_DOWN_PX)
  );
}

/** Is there any solid ground under `x` at or below the feet? */
/** Does this flight end in a death (or, when avoiding hazards, a hit) if the air jump is never used? */
function flightFails(world: World, input: InputSnapshot, hurtCounts: boolean): boolean {
  const copy = structuredClone(world);
  const held = { ...input };
  for (let t = 0; t < 240; t += 1) {
    const e = tick(copy, held);
    if (e.playerDied || (hurtCounts && e.playerHurt)) return true;
    if (copy.player.grounded) return false;
  }
  return true;
}

/** A moving ledge whose swept path passes under `x` near the feet: worth waiting for. */
function movingLedgeComing(world: World, x: number, feetY: number): boolean {
  return world.ledges.some((l) => {
    if (l.period <= 0 || (l.travelX === 0 && l.travelY === 0)) return false;
    const minX = Math.min(l.x0, l.x0 + l.travelX);
    const maxX = Math.max(l.x0, l.x0 + l.travelX) + l.w;
    const minY = Math.min(l.y0, l.y0 + l.travelY);
    const maxY = Math.max(l.y0, l.y0 + l.travelY);
    return minX <= x && maxX >= x && maxY >= feetY - 8 && minY <= feetY + LOOK_DOWN_PX;
  });
}

export function groundAhead(level: LevelData, x: number, feetY: number): boolean {
  return level.solids.some(
    (s) => s.x <= x && s.x + s.w >= x && s.y >= feetY - 8 && s.y <= feetY + LOOK_DOWN_PX,
  );
}

/**
 * Is a hazard standing at `x`, anywhere between the feet and one look-down below them?
 *
 * The window mirrors `groundAhead`'s for the same reason — a stingy one invents obstacles that are
 * not on the route. A hazard on the floor the player is about to run onto counts; one on a ledge
 * well above the head does not.
 */
export function hazardAhead(level: LevelData, x: number, feetY: number): boolean {
  return level.hazards.some(
    (h: Rect) => h.x <= x && h.x + h.w >= x && h.y + h.h >= feetY - 8 && h.y <= feetY + LOOK_DOWN_PX,
  );
}

/**
 * Hold Right; jump when blocked, when the ground ahead runs out, or — optionally — when a hazard is
 * one look-ahead away.
 *
 * `jumpHeld` stays true for the full-height jump; releasing early is the jump CUT and this policy
 * never wants a short hop.
 */
export function autoPlay(level: LevelData, seed: number, options: AutoPlayOptions = {}): Run {
  const world = shippedWorld(level, seed, options);
  const input: InputSnapshot = createSnapshot();
  input.right = true;
  input.jumpHeld = true;

  let furthestX = world.player.x;
  let deaths = 0;
  let hurts = 0;
  let firstHurtX: number | null = null;
  let lastX = world.player.x;
  let stuckFor = 0;
  let flightChecked = false;
  let airJumps = 0;
  let ventLaunches = 0;
  let rideTicks = 0;
  let dashes = 0;
  let swings = 0;
  let wallJumps = 0;
  let kickDir: -1 | 0 | 1 = 0;
  let foremanDefeated = false;
  let dashChecked = false;

  for (let i = 0; i < MAX_TICKS; i += 1) {
    const grounded = world.player.vy === 0;
    // Phase 14B, the Foreman. Inside his arena the run stops being "hold right": close in, swing when
    // he is in reach, and jump his charge. Outside it, or once he falls, the normal policy resumes.
    const boss = world.foreman;
    const fighting = boss !== null && foremanAlive(boss) && world.player.x >= boss.arenaMin && world.player.x <= boss.arenaMax;
    if (fighting) {
      const dx = boss.x - world.player.x;
      const reach = 300;
      const charging = boss.mode === 'charge' && Math.sign(dx) === -boss.facing;
      input.right = !charging && dx > reach * 0.6;
      input.left = !charging && dx < -reach * 0.6;
      if (grounded && charging && Math.abs(dx) < 420) {
        options.trace?.push(`t${i} jump-charge x=${Math.round(world.player.x)}`);
        latchJumpPress(input);
      } else if (grounded && !charging && Math.abs(dx) < reach && Math.sign(dx) === world.player.facing && world.player.state !== 'attack') {
        latchAttackPress(input);
        swings += 1;
      } else if (grounded && Math.abs(dx) < reach && Math.sign(dx) !== world.player.facing) {
        // Facing away at close range: one tick of input toward him turns the body round.
        input.right = dx > 0;
        input.left = dx < 0;
      }
    } else {
      input.left = false;
    }
    // Phase 14B, the wall kick. Pressed against a wall in the air, kick off it at the top of the rise,
    // then steer toward the far wall until the body lands: the chimney zigzag a player climbs with.
    if (!fighting && world.abilities.wallJump) {
      if (grounded) kickDir = 0;
      else if (world.moves.wallDir !== 0 && world.moves.ticksSinceWallKick >= WALL_KICK_LOCK_TICKS && world.player.vy > -4) {
        options.trace?.push(`t${i} wall-kick x=${Math.round(world.player.x)} y=${Math.round(world.player.y)}`);
        latchJumpPress(input);
        kickDir = world.moves.wallDir === 1 ? -1 : 1;
      }
      if (kickDir !== 0) {
        input.right = kickDir === 1;
        input.left = kickDir === -1;
      }
    }
    if (!fighting && grounded) {
      const lead = world.player.x + HALF_W;
      const probe = lead + LOOK_AHEAD_PX;
      const blocked = Math.abs(world.player.x - lastX) < 0.5;
      stuckFor = blocked ? stuckFor + 1 : 0;
      // A few ticks of no progress rather than one: acceleration from a standstill is genuinely slow
      // for the first tick or two, and jumping on that would bunny-hop the whole level.
      // Phase 14: wait for a moving ledge rather than leaping into the pit it ferries across, and
      // once aboard a ferry, ride it until there is ground ahead. A lift (vertical) is ridden pressed
      // against the face it climbs, so the step off happens the tick the lift tops out.
      const ridden = world.moves.riding >= 0 ? world.ledges[world.moves.riding] : undefined;
      // Only a MOVING ledge is ridden; a static grate is just ground that may drop.
      const aboard = ridden !== undefined && ridden.period > 0 ? ridden : undefined;
      const lift = aboard !== undefined && aboard.travelY !== 0 && aboard.travelX === 0;
      // On a ferry, look a tile further: a player braking at full speed slides past a 16 px probe
      // and off the end before the stop takes.
      const ahead = worldGroundAhead(level, world, aboard !== undefined && !lift ? lead + 120 : probe, world.player.y);
      const waiting = !ahead && (aboard !== undefined ? !lift : movingLedgeComing(world, probe, world.player.y));
      input.right = !waiting;
      // Standing still on purpose is not being stuck: without this, the wait ended in a jump.
      if (lift || waiting) stuckFor = 0;
      const mustJump =
        !waiting &&
        !lift &&
        (stuckFor >= 4 ||
        !worldGroundAhead(level, world, probe, world.player.y) ||
        (options.avoidHazards === true && hazardAhead(level, probe, world.player.y)));
      if (mustJump) {
        options.trace?.push(`t${i} jump x=${Math.round(world.player.x)} y=${Math.round(world.player.y)} stuck=${stuckFor}`);
        latchJumpPress(input);
        stuckFor = 0;
      }
    }
    // Phase 14: the steam boots. Once per flight, at the apex, LOOK AHEAD: run a copy of the world
    // on with no second press. If that copy dies or gets hurt, press now; if it lands safely, the
    // flight is fine and the boots are kept. Pinned against a face in the air also presses (a climb).
    // A person judges the same thing by eye; a fixed "no ground ahead" rule wasted the press on every
    // grate field and over every short drop.
    if (grounded) {
      flightChecked = false;
      dashChecked = false;
    }
    if (!fighting && !grounded && !flightChecked && world.abilities.doubleJump && world.moves.airJumpsUsed === 0 && world.player.vy > 0) {
      const pinned = Math.abs(world.player.x - lastX) < 0.5;
      flightChecked = !pinned;
      if (pinned || flightFails(world, input, options.avoidHazards === true)) {
        options.trace?.push(`t${i} airjump x=${Math.round(world.player.x)} y=${Math.round(world.player.y)}`);
        latchJumpPress(input);
      }
    }
    // Phase 14B: the dash, the same look-ahead one step later. Once the air jump is spent or judged
    // unneeded, a falling flight that still dies without help dashes. So a 13-tile gap reads: air jump
    // at the first apex, dash at the second — the order a person learns it in.
    else if (
      !fighting &&
      kickDir === 0 &&
      !grounded &&
      !dashChecked &&
      world.abilities.dash &&
      !world.moves.airDashUsed &&
      world.moves.dashCooldown === 0 &&
      world.player.vy > 0 &&
      (flightChecked || !world.abilities.doubleJump || world.moves.airJumpsUsed > 0)
    ) {
      dashChecked = true;
      if (flightFails(world, input, options.avoidHazards === true)) {
        options.trace?.push(`t${i} dash x=${Math.round(world.player.x)} y=${Math.round(world.player.y)}`);
        latchDashPress(input);
      }
    }
    lastX = world.player.x;

    const events = tick(world, input);
    options.onTick?.(world);
    if (events.dashed) dashes += 1;
    if (events.foremanDefeated) foremanDefeated = true;
    if (events.wallJumped) wallJumps += 1;
    if (events.airJumped) airJumps += 1;
    if (events.ventLaunched) ventLaunches += 1;
    if (world.moves.riding >= 0 && world.ledges[world.moves.riding]!.period > 0) rideTicks += 1;
    if (events.playerDied) {
      deaths += 1;
      options.trace?.push(`t${i} DIED x=${Math.round(world.player.x)} y=${Math.round(world.player.y)}`);
    }
    if (events.playerHurt) {
      hurts += 1;
      if (firstHurtX === null) firstHurtX = world.player.x;
    }
    if (world.player.x > furthestX) furthestX = world.player.x;
    if (world.completed) {
      return { completed: true, ticks: i + 1, furthestX, deaths, hurts, firstHurtX, airJumps, ventLaunches, rideTicks, dashes, gears: world.gearsCollected, swings, foremanDefeated, wallJumps };
    }
  }
  return { completed: false, ticks: MAX_TICKS, furthestX, deaths, hurts, firstHurtX, airJumps, ventLaunches, rideTicks, dashes, gears: world.gearsCollected, swings, foremanDefeated, wallJumps };
}
