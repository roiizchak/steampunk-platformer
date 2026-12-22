/**
 * **Step 9b of the tick order** — everything in the world that can hurt the player, in one place.
 *
 * ## Why it is 9b and not step 4, which is what the plan said
 *
 * The Phase 5 plan (following Codex plan review C6) put hazards and the kill plane inside step 4,
 * before integration, so that knockback would reach the same tick's movement. That ordering and the
 * guarantee the same review asked for are **incompatible**, and the guarantee is the one that
 * matters:
 *
 * > A swept hazard test needs BOTH endpoints of this tick's motion. The second one does not exist
 * > until step 8 has integrated and step 9 has resolved. Evaluated at step 4, contact could only be
 * > a point sample — which is precisely the tunnelling defect the swept test was written to prevent.
 *
 * So contact is evaluated after collision, with `previousX`/`previousY` — the same two locals step 8
 * already captures. The cost is that a `hurt` state is entered after this tick's movement rather
 * than before it, so knockback lands on the following tick: a uniform 16 ms, the same price and the
 * same reasoning as the jump buffer's documented one-tick delay. Recorded rather than hidden.
 *
 * A second benefit fell out of it: step 11 derives the movement state AFTER this runs, so a `hurt`
 * entered here is published on the tick it happened. At step 4 it would have been overwritten by
 * this tick's own movement, which is the trap `resolveState`'s combat guard exists to catch.
 *
 * ## Why every source lives together
 *
 * A hazard, a shot and an enemy's body are one question — *did something hurt the player this
 * tick* — asked of three geometries. Split across the tick they would drift out of order, and the
 * order matters: see the kill plane below.
 *
 * It also keeps `tick.ts` a numbered list rather than a paragraph of arithmetic, which is what
 * vault 2.2 asks of a contract that Phase 5's art is derived from.
 */

import { HAZARD_DAMAGE, belowKillPlane, hazardHit } from './hazards';
import { SCAVENGER, attackIsLive, overlapsScavenger } from './enemies';
import { damagePlayer, killPlayer } from './combat';
import { foeContact } from './foes';
import { freezePair, frozen } from './hitstop';
import { PLAYER_BOX, toWorld } from './player';
import { projectileHit } from './projectiles';
import type { DamageSource } from './trace';
import type { PlayerSim, World } from './types';

/**
 * Knockback speed on a landed, non-lethal hit, px/tick.
 *
 * ## 🔴 It was `DEFAULT_TUNING.walkMax`, and session 10 cut that wire deliberately
 *
 * The original reasoning was *"one measured constant, a second consumer"* — reuse Phase 2's walk cap
 * rather than authoring a number. That is a good instinct and it was the wrong constant, which only
 * became visible when the two consumers needed to move in different directions.
 *
 * Session 10 retuned locomotion from the art's measured foot travel: `walkMax` 5.54 → 3.0. Wired as
 * it was, that would have silently weakened every knockback in the game by **46 %** — a combat
 * change wearing a locomotion change's clothes, which is precisely the confusion vault 4.22 exists
 * to prevent. The Codex plan review caught it before it shipped, and the QA log already had this
 * decision recorded as **re-opened and owed to the user**.
 *
 * ## 🔴 And then the playtest showed the number itself was never big enough to SEE
 *
 * Pinned at 5.54 the shove travelled **9.7 world px**. The player's collision box is 132 px wide, so
 * that is 7 % of the character's own width and half a percent of a 1920 px view. The user reported
 * it as *"the knockback is not working… when I got hit, the animation got stuck"* — and both halves
 * of that are the same defect. Knockback fired correctly every time; with no visible displacement,
 * what a player sees is a hurt pose, six ticks of `movementLocked`, and a character that does not
 * move. That reads as a freeze, not as a hit.
 *
 * The root cause is inheritance: 5.54 was `walkMax`, i.e. **one tick of walking**, which cannot read
 * as an impact at any scale. Every re-tune since carried it forward without ever asking what it
 * looked like — the gates measured that knockback *happened*, never that it was *visible*, which is
 * vault 9.4's shape (a thing that is cheap because it is not really being done).
 *
 * **17.5 px/tick, the user's decision (2026-08-14), chosen as a fraction of the body rather than as a
 * multiple of a speed:** it produces 64.4 px of travel — 49 % of the character's 132 px width — which is
 * the shove a 2D brawler uses to sell a hit without launching the player off ledges. The exact
 * figure is asserted in `tests/unit/knockback.test.ts` by summing the real decelerating series, so
 * it stays true when friction next moves.
 *
 * It is ONE authored number with ONE consumer, tuned by eye in the Playground, and expressed in the
 * unit that actually matters — **px of travel**, not px per tick.
 *
 * Lives here rather than in `combat.ts` because `combat.ts` exports `isCombatState`, which
 * `player.ts` imports; a knockback constant consumed IN `combat.ts` would close that into a cycle.
 * `worldDamage.ts` already imports from both and feeds neither, so it is the seam without one.
 */
export const KNOCKBACK_SPEED = 17.5;

/**
 * Shove the player away from `sourceX`, horizontally only — knockback never touches `vy`.
 *
 * `sign === 0` (a dead-centre contact) resolves to the player's own `facing` rather than leaving a
 * zero-impulse hole: a hit landed exactly on-centre must still shove *somewhere*.
 */
function applyKnockback(player: PlayerSim, sourceX: number): void {
  const dir = Math.sign(player.x - sourceX) || player.facing;
  player.vx = KNOCKBACK_SPEED * dir;
  // FIX 2: this is the ONE place an impulse actually lands. `knockbackSettling` (`combat.ts`) reads
  // this so the friction exemption is gated on a real shove, not merely on being `hurt` — a hazard
  // hit calls neither this function nor sets the flag, so it gets no exemption. Cleared exactly
  // once by `stepHorizontal` (`player.ts`) so the exemption cannot outlive its one tick.
  player.knockbackPending = true;
}

/**
 * What this tick's world damage actually did — Phase 7's hurt and death cues (vault 2.5).
 *
 * The two are **mutually exclusive**: a lethal hit reports `died`, never both. Before Phase 7 this
 * function returned `void` and `damagePlayer`'s "did it land" boolean died at the call site, so the
 * only marker left was `combatCounter === 0`, which survives one tick and is lost by any render
 * frame draining more than one.
 */
export interface WorldDamageResult {
  /** Damage landed and the player survived it. False on a refused hit — i-frames, already dead. */
  hurt: boolean;
  /** The player entered `death` on THIS tick, by damage **or** by the kill plane. */
  died: boolean;
  /**
   * WHICH source landed, or `null` if none did.
   *
   * 🔴 **Authoritative, because it cannot be recovered afterwards.** A lethal projectile applies no
   * knockback (`applyKnockback` is guarded by `player.hp > 0`), takes no hit-stop, and has its shot
   * deleted on the same tick — leaving it observationally identical to a lethal hazard in the
   * post-tick world. A diagnostic that has to guess between those two guesses wrong exactly where
   * the interesting bugs are. Set where each source actually lands, never inferred.
   *
   * When several sources touch the player on one tick, this names the FIRST that landed, matching
   * the fixed evaluation order this function's header describes.
   */
  source: DamageSource | null;
}

/**
 * Apply every world damage source to the player, in a fixed order.
 *
 * **The kill plane is first and exclusive.** Falling out of the world is not survivable, so it does
 * not route through `damagePlayer` (which respects i-frames) and nothing else is evaluated on the
 * same tick — otherwise a hazard could grant a grace window to a player who has already left the
 * world, and they would fall forever inside it. That is the Phase 4 defect wearing a new hat.
 *
 * The other three share one i-frame window, so a player who walks into a scavenger while a shot
 * lands takes one hit, not two. `damagePlayer` enforces that itself; the order below only decides
 * which source gets attributed, and hazards come first because they are the only one the player
 * chose to touch.
 */
export function applyWorldDamage(
  world: World,
  previousX: number,
  previousY: number,
): WorldDamageResult {
  const { player } = world;
  const wasDead = player.state === 'death';

  if (belowKillPlane(player.y, world.bounds)) {
    killPlayer(player);
    // 🔴 This branch NEVER reaches `damagePlayer` — the kill plane must not be survivable, so it
    // deliberately routes around the i-frame check. Phase 7's death cue is built here as well as on
    // the lethal-damage path for exactly that reason: an edge derived only from `damagePlayer`'s
    // return leaves falling out of the world silent (Codex plan review F4). `killPlayer` is
    // idempotent, so `wasDead` is what keeps this to one edge rather than one per tick of the corpse.
    return { hurt: false, died: !wasDead && player.state === 'death', source: 'killPlane' };
  }

  const box = toWorld(PLAYER_BOX, player.x, player.y, player.facing, world.scale);
  // Whether ANY of the three sources below actually cost hp this tick. `damagePlayer` returns false
  // for a refused hit — i-frames, already dead — and a cue played on a refused hit is a sound with
  // no event behind it. Each source ORs into this rather than overwriting, because a later refusal
  // must not erase an earlier landing.
  let landed = false;
  // The first source that actually cost hp. Assigned only where `landed` flips false -> true, so a
  // later refused hit cannot overwrite the one that really connected.
  let source: DamageSource | null = null;

  const hazard = hazardHit(previousX, previousY, player.x, player.y, world.hazards);
  if (hazard !== null) {
    // Hazard knockback is deliberately EXEMPT, not merely unimplemented. `hazardHit` returns the
    // rectangle the player's feet swept through, not a point of origin — there is no "the hazard is
    // over there" to shove away from. Neither candidate rule survives contact: the rectangle's
    // nearest edge is arbitrary for a spike strip the player is usually falling THROUGH rather than
    // walking INTO, and reversing the player's own travel double-counts a wall or floor collision
    // that has already stopped them this same tick. Decided rather than left to fall out of the
    // code by accident (Codex plan review correction 3).
    //
    // **Hit-stop is exempt here for the same reason, and deliberately so** *(Phase 9)*. A freeze is
    // an impact between two BODIES; a swept rectangle is not a body and has nothing to freeze, so
    // there is no pair to pass `freezePair`. Freezing the player alone would be a one-sided pause
    // with no visible cause — the player stops, nothing else does, and it reads as a stutter rather
    // than as a hit. Recorded as a decision, not left to fall out of the code as an omission.
    const hazardLanded = damagePlayer(player, HAZARD_DAMAGE);
    if (hazardLanded && source === null) source = 'hazard';
    landed = hazardLanded || landed;
  }

  const shot = projectileHit(world.projectiles, box);
  if (shot !== null) {
    // The guard is both conditions, and both are load-bearing: `damagePlayer`'s boolean return is
    // what tells a refused hit (i-frames, already dead) from a landed one, and `player.hp > 0` is
    // "no shove on a corpse" — `combat.ts`'s step-4 ordering exists so a lethal hit does not also
    // move the body it just killed (Codex plan review correction 1).
    const hit = damagePlayer(player, shot.damage);
    if (hit && source === null) source = 'projectile';
    landed = hit || landed;
    if (hit && player.hp > 0) {
      applyKnockback(player, shot.x);
    }
    // **No hit-stop on a bolt** *(Phase 9)*, the same call the hazard branch above makes. The
    // attacker is a sentry that may be half a screen away and is about to have its shot deleted on
    // the next line; there is no attacking body present to freeze, and freezing the shooter for a
    // hit it took no part in this tick would stop a turret the player cannot even see.
    // Consumed on impact, whether or not it actually cost hp. A shot left flying through an
    // invulnerable player re-hits the moment the window lapses, which reads as one bullet doing
    // damage twice from the same position.
    world.projectiles = world.projectiles.filter((inFlight) => inFlight !== shot);
  }

  for (const scavenger of world.enemies.scavengers) {
    // A corpse is scenery. Without this the body the player just killed keeps costing hp until it
    // is walked around, which reads as the kill not having registered.
    if (scavenger.hp <= 0) {
      continue;
    }
    // 🔴 **A frozen scavenger deals no damage** *(Phase 9)*. Its own step 4a is skipped while it is
    // in hit-stop, so `attackCounter` is held — and a held counter sitting inside the active window
    // means `attackIsLive` stays TRUE for every frozen tick. Without this guard the freeze would be
    // a damage window rather than a pause: the claw hangs live and the shared i-frame window is the
    // only thing between the player and a second hit. Read here rather than inside `attackIsLive`,
    // which is shared with the renderer and should keep describing the POSE.
    if (frozen(scavenger, world.tickCount)) {
      continue;
    }
    // 🔴 **The swing, not the touch** — a deliberate balance change, 2026-08-14, on the player's
    // report that *"the scavenger does not have an attack animation"*.
    //
    // This used to hurt on ANY overlap with a live scavenger, gated only by the shared i-frame
    // window. That was the spec (criterion 5.16 still calls it "contact damage") and it was
    // unreadable: no windup, no tell, damage arriving from a body that was only ever walking.
    //
    // Now the claw has to be live. `attackIsLive` is imported rather than restated — `enemyView`
    // draws from the same predicate, so what hurts you and what you see cannot disagree *(5.3)*.
    // A player who backs out during the 18-tick startup takes nothing, which is the entire point.
    if (!attackIsLive(scavenger)) {
      continue;
    }
    if (overlapsScavenger(scavenger, box, world.scale)) {
      const hit = damagePlayer(player, SCAVENGER.damage);
      if (hit && source === null) source = 'enemyContact';
      landed = hit || landed;
      if (hit && player.hp > 0) {
        applyKnockback(player, scavenger.x);
      }
      if (hit) {
        // 🔴 **Hit-stop, the other direction** *(Phase 9)*. The claw is the one damage source in
        // this file with a body behind it, which is exactly why it is the one that freezes. Gated on
        // `hit`, not on contact: a blow refused by i-frames is not an impact, and freezing on one
        // would let a player standing in a scavenger be pinned by hits that cost nothing.
        //
        // A LETHAL blow still freezes, unlike the knockback above, which skips a corpse. The two are
        // not the same call: a shove has to move a body that is about to stop being controlled,
        // while the freeze is punctuation on the moment of death and reads correctly on it.
        freezePair(player, scavenger, 'playerHurt', world.tickCount, world.hitstopScale);
      }
      break;
    }
  }

  // One cue per event. A lethal hit is `died`, never both — otherwise the hurt sound plays over the
  // death sound on the one tick both are true, and the player hears the less important of the two.
  // Phase 14B: drones and the Foreman (`foes.ts`) hurt on contact, with the same knockback.
  const foe = foeContact(world.drones, world.foreman, box, world.scale);
  if (foe !== null) {
    const hit = damagePlayer(player, foe.damage);
    if (hit && source === null) source = 'enemyContact';
    landed = hit || landed;
    if (hit && player.hp > 0) {
      applyKnockback(player, foe.x);
    }
  }

  const died = landed && !wasDead && player.state === 'death';
  return { hurt: landed && !died, died, source: landed ? source : null };
}
