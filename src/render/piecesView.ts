/**
 * Phase 14 — how each level piece is drawn, decided without the engine. `piecesLayer.ts` applies it.
 *
 * Grey-box first: every piece is a coloured rectangle whose look says what it does (a brass valve
 * that lights when reached, a vent that shows its plume only while it is ON, a brass plank that shakes
 * before it crumbles). 14C swaps in generated art behind the same descriptions.
 */

import { DRONE_BOX, FOREMAN_BOX, FOREMAN_HP, type ForemanMode } from '../sim/foes';
import { ledgePresent, ventOn } from '../sim/pieces';
import { toWorld } from '../sim/player';
import type { World } from '../sim/types';

export interface PieceDraw {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  alpha: number;
  /** 14C art for this rect. The layer draws it when the texture is loaded, else the rect stands in. */
  art?: PieceArt;
}

/**
 * How a texture sits on its rect. `tile`: repeated across the width at its own height, top edge on
 * the rect's top (a ledge's standing surface). `stretch`: one image the rect's width, its own height,
 * top on top. `stand`: natural size, bottom-centre on the rect's bottom-centre. `centre`: natural
 * size, centred.
 */
export interface PieceArt {
  key: string;
  fit: 'tile' | 'stretch' | 'stand' | 'centre';
  flipX: boolean;
  /** A tiled texture's offset, px: the belt's tread, a whole sim value so it is frame-rate independent. */
  scrollX: number;
  /** A looping catalog sheet drawn instead of `key` when it loaded (the Phase 14 foe clips). */
  anim?: string;
  /** `stand` only: px the art is drawn BELOW the rect's bottom, so a base drawn from above sits on the walkway. */
  sinkY?: number;
}

/**
 * The lamp's base plate is drawn in three-quarter view, so standing it on the floor's top edge left it
 * reading as standing on the ground BEHIND the walkway (owner, 2026-12-22). 16 px puts the plate on
 * the hazard stripe, where the player's boots are. Drawing only: the checkpoint's trigger is unchanged.
 */
export const CHECKPOINT_SINK_PX = 16;

/** The Foreman's boots are drawn in the same three-quarter view, so he stands into the stripe too. */
export const FOREMAN_SINK_PX = 8;

const art = (key: string, fit: PieceArt['fit'], flipX = false, scrollX = 0, anim?: string): PieceArt =>
  anim === undefined ? { key, fit, flipX, scrollX } : { key, fit, flipX, scrollX, anim };

/** The Foreman's art faces LEFT (his toes and his gaze), so he is flipped when he faces right. */
export const FOREMAN_ART: Record<ForemanMode, string> = {
  walk: 'foreman-walk',
  windup: 'foreman-windup',
  charge: 'foreman-charge',
  stunned: 'foreman-dazed',
};

/** The modes that have a clip; the others hold their still. Same left-facing art as the stills. */
export const FOREMAN_ANIM: Partial<Record<ForemanMode, string>> = { walk: 'foreman-stride', charge: 'foreman-rush' };
export const DRONE_ANIM = 'drone-fly';

/** A plank that is about to crumble shakes this many px, so the warning is visible, not only timed. */
export const CRUMBLE_SHAKE_PX = 3;

const BRASS = 0xd9a441;
const BRASS_DARK = 0x8a5a1e;
const VALVE_LIT = 0x7fe0a0;
const STEAM = 0xf2efe6;
const GRATE = 0x3a3a40;
const BELT = 0x5b6470;

export function checkpointDraws(world: World): PieceDraw[] {
  return world.checkpoints.map((cp) => ({
    x: cp.x + cp.w * 0.35,
    y: cp.y,
    w: cp.w * 0.3,
    h: cp.h,
    color: cp.reached ? VALVE_LIT : BRASS_DARK,
    alpha: 1,
    art: { ...art(cp.reached ? 'checkpoint-on' : 'checkpoint-off', 'stand'), sinkY: CHECKPOINT_SINK_PX },
  }));
}

/** Two rects per vent: the grate at its base (always), and the plume (alpha 0 while off). */
export function ventDraws(world: World): PieceDraw[] {
  const out: PieceDraw[] = [];
  for (const v of world.vents) {
    out.push({ x: v.x, y: v.y + v.h - 16, w: v.w, h: 16, color: GRATE, alpha: 1, art: art('vent', 'stand') });
    out.push({ x: v.x + 8, y: v.y, w: v.w - 16, h: v.h - 16, color: STEAM, alpha: ventOn(v, world.tickCount) ? 0.45 : 0 });
  }
  return out;
}

/**
 * `alpha` is the frame's position between the last two ticks (`renderAlpha`): 1 draws the current tick,
 * 0 the previous one. A ledge moved `dx, dy` this tick, so it is drawn `(1 - alpha)` of that back.
 */
export function ledgeDraws(world: World, alpha = 1): PieceDraw[] {
  return world.ledges.map((l) => {
    const present = ledgePresent(l, world.tickCount);
    const crumbling = l.crumbleStart >= 0;
    const shake = crumbling ? (world.tickCount % 4 < 2 ? CRUMBLE_SHAKE_PX : -CRUMBLE_SHAKE_PX) : 0;
    return {
      x: l.x - l.dx * (1 - alpha) + shake,
      y: l.y - l.dy * (1 - alpha),
      w: l.w,
      h: l.h,
      color: l.belt !== 0 ? BELT : l.crumbleTicks > 0 ? BRASS_DARK : BRASS,
      alpha: present ? 1 : 0,
      art:
        l.belt !== 0
          ? art('belt', 'tile', false, -world.tickCount * l.belt)
          : l.crumbleTicks > 0
            ? art('grate', 'tile')
            : art('lift', 'stretch'),
    };
  });
}

const DRONE = 0x4f6d8a;
const FOREMAN: Record<ForemanMode, number> = {
  walk: 0x5a3b2a,
  // The telegraph is the loudest colour on screen: it is the cue to jump.
  windup: 0xff9a2e,
  charge: 0xd4382c,
  // Dazed: cold and dull, the "hit me now" colour.
  stunned: 0x8a9bb0,
};
const BAR_BACK = 0x1a1410;
const BAR_FILL = 0xd4382c;
export const FOREMAN_BAR_W = 600;

/**
 * Phase 14B foes. A drone is one rect (alpha 0 once destroyed). The Foreman is his body, coloured by
 * what he is about to do, plus a health bar over his head — three rects whenever the level has him.
 */
export function foeDraws(world: World): PieceDraw[] {
  const out: PieceDraw[] = world.drones.map((d) => {
    const r = toWorld(DRONE_BOX, d.x, d.y, 1, world.scale);
    return { ...r, color: DRONE, alpha: d.hp > 0 ? 1 : 0, art: art('drone', 'centre', false, 0, DRONE_ANIM) };
  });
  const f = world.foreman;
  if (f !== null) {
    const r = toWorld(FOREMAN_BOX, f.x, f.y, 1, world.scale);
    const shown = f.hp > 0 ? 1 : 0;
    // The walk clip only while he is really stepping: held at the arena wall, or level with the
    // player, a walk cycle on the spot read as stuck. Then he stands in his walk still.
    const clip = f.mode === 'walk' && !f.moved ? undefined : FOREMAN_ANIM[f.mode];
    out.push({
      ...r,
      color: FOREMAN[f.mode],
      alpha: shown,
      art: { ...art(FOREMAN_ART[f.mode], 'stand', f.facing === 1, 0, clip), sinkY: FOREMAN_SINK_PX },
    });
    const barX = f.x - FOREMAN_BAR_W / 2;
    const barY = r.y - 48;
    out.push({ x: barX, y: barY, w: FOREMAN_BAR_W, h: 20, color: BAR_BACK, alpha: shown * 0.85 });
    out.push({ x: barX, y: barY, w: Math.max(1, (FOREMAN_BAR_W * f.hp) / FOREMAN_HP), h: 20, color: BAR_FILL, alpha: shown });
  }
  return out;
}

/** Every piece, in draw order. One list so the layer and its test cannot disagree on the count. */
export function pieceDraws(world: World, alpha = 1): PieceDraw[] {
  return [...ventDraws(world), ...ledgeDraws(world, alpha), ...checkpointDraws(world), ...foeDraws(world)];
}
