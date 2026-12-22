/**
 * **The mark drawn on each grey-box control plate.**
 *
 * Split out of `touchControlsLayer.ts` when the two-ink repair took that file past the 400-line
 * ceiling. The seam is a real one rather than a line-count dodge: this is the only part of the
 * layer that is about *appearance*, and it needs no contact map, no binding and no lifecycle.
 *
 * No Phaser import, for the reason `touchControlsLayer.ts`'s header gives.
 */

import { COUNTER_STROKE_PX } from '../render/hud';
import type { TouchTarget } from '../render/touchLayout';
import { TOUCH_FACE_DEPTH, type TouchFaceLike, type TouchSceneLike } from './touchControlsLayer';

/**
 * **The marks are DRAWN, not typed, and that is a correctness decision rather than a style one.**
 *
 * 🔴 The first version set five monospace characters — `<` `>` `A` `^` `||` — at 64 px. The
 * UI/UX gate parsed the actual outlines out of `cour.ttf` and `consola.ttf` (what iOS Safari and
 * Chrome/Windows resolve `monospace` to) and measured what reaches the glass at the worst
 * in-scope scale of 0.347:
 *
 * | mark | ink, CSS px | share of the 55.6 px plate |
 * |---|---|---|
 * | `<` `>` | 10.7 x 11.2 | 3.9 % of plate AREA |
 * | `A` | 13.0 x 12.7 | 5.5 % |
 * | `^` | **8.4 x 5.9** | **1.2 %**, and floating 5.0 CSS px above centre |
 * | `\|\|` | two **0.9 px** hairlines, 26.7 px apart | reads as two pipes, not as pause |
 *
 * `^` is the jump button. `setOrigin(0.5, 0.5)` centres a text object's BOX, and the circumflex
 * sits up between x-height and cap height, so the mark floated in the top half of an otherwise
 * empty plate. Under a thumb that is a smudge.
 *
 * Two independent problems, one root: **a character is whatever the device's font says it is.**
 * Scaling the font fixes the size and not the shape, and swapping in `<U+25B2>` or `<U+2694>`
 * trades a small mark for a possible tofu box, on phone fonts this project cannot test. A drawn
 * shape has neither failure: it is the size we ask for, on every device, forever.
 *
 * So each control draws its own mark from the primitives the plate already uses. The marks are
 * sized as a fraction of the box, so they follow `TOUCH_BOX_PX` rather than restating it.
 */
const MARK_FRAC = 0.46;
const MARK_BAR_FRAC = 0.15;

/**
 * **The plate and the glyph, and why each carries TWO inks.**
 *
 * 🔴 The accessibility gate measured the first version and it failed. The plate was a single
 * `0x6b4b21` fill at alpha **0.55** over a live, scrolling level, and the glyph was `#f7e3b8` with
 * no stroke. Composited, that gives **2.65:1** plate-to-background over `far.png`'s brightest pixel
 * and **1.00:1** over a mid-grey — against WCAG 1.4.11's 3:1 for a component boundary. The glyph
 * reached **2.13:1** over the same bright background, and at 64 game px it is **22.2 CSS px** at
 * the worst in-scope viewport, which is *under* the 24 px large-text threshold, so its bar is 4.5:1
 * rather than 3:1.
 *
 * A single ink cannot pass. Any fixed colour has some background luminance it disappears against,
 * and a control drawn over a scrolling world meets all of them. `src/render/hud.ts:55-100` already
 * worked this out for the gear counter and wrote the method down: give the mark **two inks of
 * opposite luminance** and read `max(fill:bg, stroke:bg)`, because a reader distinguishes it by
 * whichever of the two is contrasting. The worst case is then the mid-luminance background where
 * the two cross, not the extremes.
 *
 * So each drawn mark reuses the counter's own pair verbatim — `#f7e3b8` over a `#1a1410` shadow
 * offset by `COUNTER_STROKE_PX`, whose worst case over every possible background is measured at
 * **3.80:1** — and the plate gets
 * the same treatment: brass fill for a bright background, a pale keyline for a dark one.
 *
 * ⚠️ **The occlusion measurement, and why the alpha no longer honours it.** The UI/UX gate's
 * adversarial brief measured what an opaque plate costs, from the shipped level data rather than
 * from a screenshot: sampling the player standing on every solid surface in all five `.tmj` files
 * at 96 px intervals, **175 of 878 positions (19.9 %) have a hazard, an enemy or the goal drawn
 * underneath a control plate.** On `level-01` a `brass-sentry` that is actively shooting sits
 * behind the pause plate for nine consecutive positions; on `level-04` the goal sits under the
 * jump plate for nine more. Two values were measured: at **0.55** that content is dim but
 * readable; at **0.86** it is gone.
 *
 * 🔴 **`PLATE_ALPHA` is 0.9 as of 2026-09-01, on owner instruction, and that ABANDONS the bound
 * rather than weakening it.** Say it plainly, because the first draft of this change did not: the
 * rule was *a plate keeps at least 60 % of the resting state's residual transparency*. At 0.9 the
 * residual is 0.10 against the measured-readable 0.45 — **22 %, not 60 %** — and 0.9 is past the
 * 0.86 that was measured to erase the content outright. The owner was shown the measurement and
 * chose a solid-looking control anyway; that is their call to make.
 *
 * The measurement stays in this file because it is the evidence, and the evidence did not change.
 * What replaces the bound is a **hands-on hazard-visibility pass** on a real device — the level-01
 * sentry behind the pause plate, the level-04 goal under the jump plate. If either is unplayable,
 * this number comes back down.
 *
 * The plate's CONTRAST never came from the fill anyway. It comes from the keyline and the marks'
 * two inks, all opaque, all covering a small fraction of the plate — which is why raising the fill
 * buys legibility nothing and costs occlusion everything.
 *
 * ⚠️ Reusing `COUNTER_*` is deliberate and not laziness: two independent legibility constants that
 * are supposed to mean the same thing drift, and `contrast-floor.test.ts` already holds this pair
 * against the shipped PNGs.
 */
export const PLATE_FILL = 0x6b4b21;
export const PLATE_ALPHA = 0.9;
export const PLATE_STROKE = 0xf7e3b8;
export const PLATE_STROKE_PX = 6;
/**
 * The plate under a thumb: **dimmer** than rest, since 2026-09-01.
 *
 * 🔴 The direction inverted when `PLATE_ALPHA` went to 0.9. The press used to brighten 0.55 -> 0.72;
 * now it dims 0.9 -> 0.72, which is the same 0.18 step and the same purpose — a control that does
 * not visibly answer a thumb reads as a broken app. The value did not move; only the value it is
 * compared against did. Note that a press now IMPROVES occlusion rather than worsening it, which
 * is the one consolation in the 0.9 decision.
 *
 * The paragraphs below are the original derivation, kept because the number is still 0.72 and its
 * reasoning is still why:
 *
 * 🔴 It was 1, and the Codex implementation review caught what that undid. The whole reason the
 * resting alpha is 0.55 is that 19.9 % of standing positions have a hazard, an enemy or the goal
 * behind a plate — and a fully opaque pressed state hides exactly that content at exactly the
 * moment the player is moving through it. The pressed state has to be *visibly different*, not
 * *opaque*.
 *
 * ⚠️ **The number is bounded by a measurement, and the first repair's 0.78 was not.** The re-review was right that
 * a bound of "< 0.9" still admitted **0.86** — the exact value measured to erase the content
 * underneath — and that nothing established 0.78 as safe either. What a plate leaves visible is its
 * residual transparency `1 - alpha`, and the resting value's is the measured-readable one: 0.45.
 * The rule is therefore stated against that measurement rather than against a taste: **a pressed
 * plate keeps at least 60 % of the resting state's residual transparency**, `1 - a >= 0.6 * 0.45`,
 * so `a <= 0.73`. 0.72 clears it, is a plain step up from 0.55, and reds at 0.78 and at 0.86 alike.
 *
 * ⚠️ **60 % is a stated margin, not a measurement.** The two measured anchors are 0.55 (dim but
 * readable) and 0.86 (gone); nothing was measured between them, and pretending otherwise would be
 * the same move as the `<0.9` bound this replaced. `touch-plate-ink.test.ts` pins the measured 0.55
 * as a literal and derives the bound from THAT — not from the live `PLATE_ALPHA`, which the Codex
 * round-3 review pointed out is an active oracle that would validate any pair of unmeasured
 * numbers.
 */
export const PLATE_ALPHA_PRESSED = 0.72;

/**
 * 🔴 **The generated face rests at `PLATE_ALPHA` now, and the bytes are no longer pre-faded.**
 *
 * One flat alpha over a flat image could not be both see-through enough for the level behind it and
 * opaque enough for the mark on it, so `touchInk.mjs` used to multiply the BRASS pixels' alpha by
 * `PLATE_ALPHA / ART_ALPHA` and leave the ink alone; drawn at 0.85 the plate landed back on exactly
 * `PLATE_ALPHA` while the mark read at 3.32:1.
 *
 * That pass is deleted. It found the engraving with a luminance threshold inside the central half,
 * which held while the button was a pale disc whose glyph was the only dark thing on it — the
 * redesign has verdigris in every recess, so the detector read 12 to 37 "strokes" per face and drew
 * keylines across the scrollwork. Owner decision 2026-08-31.
 *
 * So there is one alpha pair for every control, art or greybox, and it is the measured one: 0.55 at
 * rest, 0.72 pressed. The face is no longer faded in its bytes, so drawing it at 0.85 would put the
 * whole plate at 0.85 — past the 0.73 the occlusion argument allows — and the redesign carries its
 * own contrast without needing the extra brightness.
 *
 * ⚠️ **This is the one number to look at first on a phone.** It is a measurement about occlusion,
 * not about legibility of the new art, and the new art has never been read at 0.55 by a person.
 */

/**
 * The one alpha pair every control draws with.
 *
 * 🔴 This used to take `(scene, id)` and branch on `textures.exists`, with **both arms returning
 * the identical pair** — a decision function that decided nothing, and whose `textures.exists`
 * call read as a live dependency it was not. Deleted 2026-09-01. If the art and grey-box arms ever
 * genuinely need different numbers, the branch comes back with two different values in it, and a
 * test that can tell them apart.
 */
export function alphasFor(): { rest: number; lit: number } {
  return { rest: PLATE_ALPHA, lit: PLATE_ALPHA_PRESSED };
}

/**
 * Draw one plate at `a`, through whichever opacity that face actually has.
 *
 * 🔴 **A `Shape`'s fill and a `Shape`'s object alpha are different numbers, and using the wrong
 * one dims the keyline.** `drawPlate` sets translucency through `add.rectangle`'s 6th argument —
 * `fillAlpha` (`Shape.js:119`, *"only used when `isFilled`"*) — which leaves the stroke fully
 * opaque. That stroke is where the plate's WCAG 1.4.11 contrast comes from: the fill is a tint and
 * was never load-bearing. Pressing with `setAlpha` multiplied BOTH, so the effective fill became
 * `rest x pressed` and the keyline dropped with it — the one element the contrast argument rests
 * on, dimmed by the feedback. At the old 0.55/0.72 that was a quiet wrongness; at 0.9 it is
 * visible.
 *
 * The art arm is an `Image`. It has no fill, so `setAlpha` is exactly right there, and
 * `setFillStyle` is absent from it — which is what this feature-detect reads. Found while applying
 * the Codex round-2 finding about the level-select plate; the same confusion was already shipped
 * here.
 */
export function paintPlate(face: TouchFaceLike | undefined, a: number): void {
  if (!face) return;
  if (face.setFillStyle) face.setFillStyle(PLATE_FILL, a);
  else face.setAlpha(a);
}

/**
 * One control's drawn objects: the generated brass face if it shipped, the grey box if it did not.
 *
 * ✅ `textures.exists` is the same greybox-or-sprite decision `gearLayer.addGearObject` makes, in
 * one place, so a half-landed art path cannot become two different answers on one screen. The plate
 * PNGs come from `tools/gen/buildTouchAtlas.mjs`; `tests/unit/shipped-touch.test.ts` measures them.
 *
 * 🔴 **The art carries the same EFFECTIVE plate alpha, by a different route.** Every
 * measurement this phase made about a plate is a measurement of how much of the level a thumb-sized
 * opaque disc hides — 19.9 % of standing positions have a hazard, an enemy or the goal behind one
 * — and that is a property of the BOX, not of what is drawn in it.
 *
 * The drawn grey box gets `PLATE_ALPHA` / `PLATE_ALPHA_PRESSED` on the object. The generated face
 * cannot: one flat alpha over a flat image fades the MARK with the brass, and measured over a swept
 * background the ink then reaches only 2.43-2.47:1 against WCAG's 3:1. So its plate is faded in the
 * BYTES and every control is drawn at `PLATE_ALPHA` / `PLATE_ALPHA_PRESSED`.
 * `alphasFor` is the one place that chooses, and it chooses per control.
 *
 * ⚠️ `setDisplaySize`, not a scale factor: `touchLayout` sizes the box off the VIEW, so the face
 * is told the box's size rather than a ratio to the source PNG's 160 px.
 */
export function drawFace(
  scene: TouchSceneLike,
  target: TouchTarget,
  cx: number,
  cy: number,
): TouchFaceLike[] {
  const artKey = `touch-${target.id}`;
  if (scene.textures.exists(artKey)) {
    // ⚠️ No `setDisplaySize` here. `drawFace`'s only caller is `TouchControlsLayer`, and a
    // face cannot become visible before `refresh()` has run — `placedFor` starts at -1 x -1, so the
    // first `refresh()` always takes the size branch. A second call here is a line no mutation can
    // redden, the same defect as a decision function with no consumer. Measured: deleting it left
    // every gate green (M39). Sizing lives in `refresh()`, where M39 now reds two cases.
    const face = scene.add.image(cx, cy, artKey).setName(target.id).setDepth(TOUCH_FACE_DEPTH);
    face.setAlpha(PLATE_ALPHA);
    return [face];
  }
  return [drawPlate(scene, target, cx, cy), ...drawMarks(scene, target, cx, cy)];
}

/** The plate itself: brass fill for a bright background, a pale keyline for a dark one. */
export function drawPlate(
  scene: TouchSceneLike,
  target: TouchTarget,
  cx: number,
  cy: number,
): TouchFaceLike {
  const plate = scene.add
    .rectangle(cx, cy, target.w, target.h, PLATE_FILL, PLATE_ALPHA)
    .setName(target.id)
    .setDepth(TOUCH_FACE_DEPTH);
  plate.setStrokeStyle?.(PLATE_STROKE_PX, PLATE_STROKE);
  return plate;
}

const MARK_INK = 0xf7e3b8;
const SHADOW_INK = 0x1a1410;

/**
 * The drawn mark for one control, already named and depth-sorted.
 *
 * Ink first: every mark is `COUNTER_FILL` over a `COUNTER_STROKE` shadow offset by the stroke
 * width. That is `hud.ts`'s two-ink method in the only form a shape can carry it — a light mark
 * for a dark background, a dark one for a light background, and the reader takes whichever is
 * contrasting. `contrast-floor.test.ts` measures the pair at 3.80:1 over every possible
 * background, and reusing the pair is what makes that measurement apply here too.
 */
export function drawMarks(
  scene: TouchSceneLike,
  target: TouchTarget,
  cx: number,
  cy: number,
): TouchFaceLike[] {
  const r = (target.w * MARK_FRAC) / 2;
  const bar = target.w * MARK_BAR_FRAC;
  const out: TouchFaceLike[] = [];

  const tri = (dx: number, dy: number, ink: number, alpha: number): void => {
    // Point in the travel direction; `dx`/`dy` is the unit heading, so one expression covers all
    // three of left, right and jump.
    const tipX = cx + dx * r + dx * 0;
    const tipY = cy + dy * r;
    const bx = cx - dx * r * 0.7;
    const by = cy - dy * r * 0.7;
    out.push(
      scene.add
        .triangle(0, 0, tipX, tipY, bx - dy * r, by - dx * r, bx + dy * r, by + dx * r, ink, alpha)
        .setName(target.id)
        .setDepth(TOUCH_FACE_DEPTH),
    );
  };
  const rect = (x: number, y: number, w: number, h: number, ink: number, angle: number): void => {
    const face = scene.add
      .rectangle(x, y, w, h, ink, 1)
      .setName(target.id)
      .setDepth(TOUCH_FACE_DEPTH);
    if (angle !== 0) face.setAngle?.(angle);
    out.push(face);
  };

  const disc = (x: number, y: number, radius: number, fill: number): void => {
    out.push(
      scene.add
        .circle(x, y, radius, fill, 1)
        .setName(target.id)
        .setDepth(TOUCH_FACE_DEPTH),
    );
  };

  const o = COUNTER_STROKE_PX;
  const shadow = SHADOW_INK;
  const ink = MARK_INK;
  if (target.id === 'left' || target.id === 'right' || target.id === 'jump') {
    const dx = target.id === 'left' ? -1 : target.id === 'right' ? 1 : 0;
    const dy = target.id === 'jump' ? -1 : 0;
    tri(dx, dy, shadow, 1);
    tri(dx, dy, ink, 1);
    // The shadow copy is drawn first and nudged, so the light mark sits inside a dark keyline.
    out[0].setPosition(o, o);
  } else if (target.id === 'attack') {
    // ✅ **A wrench — the courier's own tool**, at the owner's request. It was two crossed bars,
    // which reads as "attack" and as nothing in this game in particular; the character carries a
    // wrench, so the button carries the same wrench.
    //
    // Drawn along the up-right diagonal from unit heading `d`, in the two inks the plate needs:
    // handle, open jaw with a notch cut out of it in the counter ink, and a ring at the other end.
    // At the worst in-scope scale the plate is 55.6 CSS px, so the shapes are deliberately few and
    // fat — a finely detailed wrench is a smudge at that size.
    const d = Math.SQRT1_2;
    for (const [ox, tone] of [
      [o, shadow],
      [0, ink],
    ] as const) {
      rect(cx + ox, cy + ox, r * 1.9, bar, tone, -45);
      // The open jaw: a fat block at the head end.
      rect(cx + d * r * 0.9 + ox, cy - d * r * 0.9 + ox, bar * 2, bar * 1.9, tone, -45);
      // The ring at the handle end.
      disc(cx - d * r * 0.9 + ox, cy + d * r * 0.9 + ox, bar * 0.95, tone);
    }
    // The two holes, cut in the counter ink so the shape reads as a WRENCH and not as a mallet:
    // the notch between the jaws, and the eye of the ring.
    rect(cx + d * r * 1.25, cy - d * r * 1.25, bar * 1.35, bar * 0.85, shadow, -45);
    disc(cx - d * r * 0.9, cy + d * r * 0.9, bar * 0.42, shadow);
  } else if (target.id === 'dash') {
    // Two chevrons, `>>`: the drawn stand-in until 14C ships a face.
    for (const [ox, tone] of [
      [o, shadow],
      [0, ink],
    ] as const) {
      for (const dx of [-0.45, 0.45]) {
        const x = cx + dx * r + ox;
        const y = cy + ox;
        out.push(
          scene.add
            .triangle(0, 0, x + r * 0.5, y, x - r * 0.4, y - r * 0.8, x - r * 0.4, y + r * 0.8, tone, 1)
            .setName(target.id)
            .setDepth(TOUCH_FACE_DEPTH),
        );
      }
    }
  } else if (target.id === 'pause') {
    // ✅ **A gear**, at the owner's request — it was two bars, the universal pause glyph, on a
    // button that opens the level menu rather than pausing. A gear is what this game's settings
    // look like and it is the one shape in the whole style guide that needs no explaining.
    const teeth = 6;
    for (const [ox, tone] of [
      [o, shadow],
      [0, ink],
    ] as const) {
      disc(cx + ox, cy + ox, r * 0.72, tone);
      for (let i = 0; i < teeth; i += 1) {
        const a = (i * 180) / teeth;
        rect(cx + ox, cy + ox, r * 1.9, bar * 1.15, tone, a);
      }
    }
    // The hub, in the counter ink: without it a toothed disc reads as a sun.
    disc(cx, cy, r * 0.3, shadow);
  } else {
    // The walk/run latch. Two bars, short over long — a gait selector rather than a glyph, because
    // the STATE is carried by the plate staying lit and the mark only has to name the control.
    for (const [ox, tone] of [
      [o, shadow],
      [0, ink],
    ] as const) {
      rect(cx + ox, cy - bar * 0.9 + ox, r * 0.9, bar, tone, 0);
      rect(cx + ox, cy + bar * 0.9 + ox, r * 1.8, bar, tone, 0);
    }
  }
  return out;
}
