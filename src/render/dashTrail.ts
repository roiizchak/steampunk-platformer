/**
 * Phase 14 — the dash's after-images. The dash had no drawing of its own: the body slid at 20 px a tick
 * in whatever pose its state held, and in the air that is the one-shot jump or fall clip parked on its
 * last frame (owner, 2026-12-22: "just looks like jumping, not moving"). `playerView.ts` plays the run
 * cycle for the dash; this decides the trail behind it.
 *
 * Engine-free. `dashTrailLayer.ts` applies it, and `dash-trail.test.ts` is its draw-path gate.
 */
import type { Point } from './interpolate';

/** Each ghost: where the body was `lag` SIM TICKS ago, and how opaque. Ticks, so 60 Hz and 240 Hz agree. */
export const DASH_GHOSTS: readonly { lag: number; alpha: number }[] = [
  { lag: 2, alpha: 0.5 },
  { lag: 4, alpha: 0.32 },
  { lag: 6, alpha: 0.16 },
];

/** Positions kept: one past the oldest ghost's lag. */
export const TRAIL_LENGTH = DASH_GHOSTS[DASH_GHOSTS.length - 1]!.lag + 1;

/** `history` is newest first, one entry per sim tick. Nothing is drawn when the dash is over. */
export function dashGhosts(dashTicks: number, history: readonly Point[]): { x: number; y: number; alpha: number }[] {
  if (dashTicks <= 0) return [];
  return DASH_GHOSTS.flatMap((g) => {
    const p = history[g.lag];
    return p === undefined ? [] : [{ x: p.x, y: p.y, alpha: g.alpha }];
  });
}

/**
 * Record the body's position for every tick that ran since the last call, newest first.
 *
 * A frame can run several ticks (two at 30 fps, up to `MAX_TICKS_PER_FRAME`), and only the end
 * position is known, so the skipped ticks are filled on the straight line from the last record —
 * otherwise the ghosts would bunch up on a slow display and spread out on a fast one.
 */
export function recordTicks(history: Point[], lastTick: number, tick: number, at: Point): void {
  const ran = lastTick < 0 || tick < lastTick ? 1 : tick - lastTick;
  if (ran === 0) return;
  const from = history[0] ?? at;
  for (let j = 1; j <= ran; j += 1) {
    const t = j / ran;
    history.unshift({ x: from.x + (at.x - from.x) * t, y: from.y + (at.y - from.y) * t });
  }
  history.length = Math.min(history.length, TRAIL_LENGTH);
}
