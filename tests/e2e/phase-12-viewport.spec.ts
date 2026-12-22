import { expect, test } from '@playwright/test';

import { TOUCH_IDS, TOUCH_MIN_CSS_PX, TOUCH_MIN_GAP_CSS_PX } from '../../src/render/touchLayout';
import {
  bootToTouchPlay,
  canvasRect,
  cssSeparation,
  drawnFaces,
  drawnZones,
  installTouchDriver,
  measuredTargets,
  rotateCopyBoxes,
  rotatePromptVisible,
} from './touchHarness';

/**
 * **Criteria 12.8, 12.9 and 12.10 — measured, never computed.**
 *
 * 🔴 The Codex plan review's round-1 finding 7: a layout predicate used as its own oracle cannot
 * fail. `touchTargetsFit(touchLayout(1920, 1080), 0.347)` is true whether or not a single object was
 * drawn, and true with every control four hundred pixels off the canvas. So every number here comes
 * from `getBounds()`-equivalent live object geometry and the canvas's own `getBoundingClientRect`,
 * measured independently inside the page, with the two floors imported only as the FIGURES to
 * compare against.
 *
 * The floors themselves are cited, not invented: `ui-ux-pro-max`'s `ux-guidelines.csv`, Touch ->
 * *Touch Target Size* (*"Minimum 44x44px touch targets"*, severity High) and Touch -> *Touch
 * Spacing* (*"Minimum 8px gap between touch targets"*, severity Medium).
 */

interface Viewport {
  name: string;
  width: number;
  height: number;
  /** Portrait phones, where the controls cannot be made big enough. */
  expectPrompt?: boolean;
}

/**
 * The whole in-scope matrix, plus the two the rotate prompt exists for.
 *
 * 🔴 The first three rows are SCREEN sizes; the three marked `chrome` are what a real mobile
 * browser actually hands the page. `page.setViewportSize()` gives the test the whole screen, and
 * the accessibility gate's adversarial brief pointed out that no phone ever does: Safari and
 * Chrome keep a URL bar, and `index.html`'s `#game { height: 100% }` means the page never scrolls,
 * so **that bar never collapses** — the reduced viewport is the permanent one, not a transient.
 *
 * With the old 128 px menu row (44.4 CSS px at the tested 667x375, a margin of 1.0 %) all three of
 * these were under the floor and live, with no prompt, because everything asked `touchTargetsFit`
 * about the 160 px play CONTROLS. Two floors, one blind band between them. They are here so the
 * one-floor repair cannot be undone quietly.
 */
const VIEWPORTS: Viewport[] = [
  { name: 'iPhone SE landscape', width: 667, height: 375 },
  { name: 'iPhone 14 landscape', width: 844, height: 390 },
  { name: 'Pixel 7 landscape', width: 892, height: 412 },
  { name: 'iPhone SE landscape, Safari chrome', width: 667, height: 325 },
  { name: 'iPhone 14 landscape, safe area + chrome', width: 750, height: 325 },
  { name: 'Pixel 7 landscape, Chrome chrome', width: 892, height: 356 },
  { name: 'declared minimum', width: 852, height: 480 },
  { name: 'iPad landscape', width: 1024, height: 768 },
  { name: 'iPad portrait', width: 768, height: 1024 },
  { name: 'desktop', width: 1920, height: 1080 },
  { name: 'iPhone 14 portrait', width: 390, height: 844, expectPrompt: true },
  { name: 'Pixel 7 portrait', width: 412, height: 892, expectPrompt: true },
  /**
   * 🔴 **HELD OUT — added 2026-09-01 with the filled view, and none of them had a say in the
   * bounds above.** Every viewport before this line was chosen while the bounds were being set, so
   * all of them are in-sample: they cannot tell us the floors hold anywhere the author did not
   * already look *(the held-out rule, CLAUDE.md §5)*. These three are the aspects the fill newly makes
   * reachable, and they are here to be measured against bounds that were fixed without them.
   *
   *   - **21:9 landscape** — inside the ceiling, so the view widens to its aspect and fills.
   *   - **just past the ceiling** — 2.60, wider than `MAX_GAME_WIDTH / GAME_HEIGHT` = 2.37, so it
   *     clamps and pillarboxes. The behaviour there is chosen rather than discovered.
   *
   * ⚠️ A narrower-than-16:9 case is NOT added here: `iPad landscape` above is already 4:3, and
   * copying it under a "held out" label would be a duplicate presented as new evidence. The height
   * clamp it exercises is proved instead by the `letterboxed` case in `phase-06-chrome.spec.ts`.
   */
  { name: '21:9 landscape (held out)', width: 1008, height: 432 },
  { name: 'past the aspect ceiling (held out)', width: 1040, height: 400 },
];

test.beforeEach(async ({ page }) => {
  await installTouchDriver(page);
});

for (const vp of VIEWPORTS) {
  test(`12.8/12.9/12.10 ${vp.name} ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await bootToTouchPlay(page);

    const rect = await canvasRect(page);
    const zones = await drawnZones(page, 'UI');
    expect(zones.length, 'the controls were never built on a touch device').toBe(TOUCH_IDS.length);

    if (vp.expectPrompt) {
      // 12.10 — the prompt appears IFF a live target would fall under the floor, and the controls
      // underneath it go non-interactive. A prompt that only hides them would leave a tap meant for
      // "turn your phone" moving the player.
      expect(await rotatePromptVisible(page), 'no rotate prompt on a phone held upright').toBe(
        true,
      );
      for (const z of zones) {
        expect(z.interactive, `${z.name} is still live under the rotate prompt`).toBe(false);
      }
      // ⚠️ Visibility is read off the FACES. A Zone renders nothing, so its own visible flag stays
      // true whatever the controls are doing — asserting on it measured the wrong object.
      const faces = await drawnFaces(page, 'UI');
      expect(faces.length, 'the controls have no faces to hide').toBeGreaterThan(0);
      for (const f of faces) {
        expect(f.visible, `${f.name} is still drawn under the rotate prompt`).toBe(false);
      }
      return;
    }

    expect(
      await rotatePromptVisible(page),
      'a rotate prompt on a viewport whose controls fit',
    ).toBe(false);

    const targets = await measuredTargets(page, 'UI');
    expect(targets.length, 'no live target survived to be measured').toBe(TOUCH_IDS.length);

    for (const t of targets) {
      // Type before value, every field, every time.
      expect(typeof t.w).toBe('number');
      expect(typeof t.h).toBe('number');

      // 12.9 — the size floor, in the units it is written in.
      expect(t.w, `${t.name} is ${t.w.toFixed(1)} CSS px wide`).toBeGreaterThanOrEqual(
        TOUCH_MIN_CSS_PX,
      );
      expect(t.h, `${t.name} is ${t.h.toFixed(1)} CSS px tall`).toBeGreaterThanOrEqual(
        TOUCH_MIN_CSS_PX,
      );

      // 12.8 — fully inside the canvas the browser actually laid out. A half-pixel of slack for the
      // ScaleManager's `autoRound`, and no more.
      expect(t.x, `${t.name} runs off the left of the canvas`).toBeGreaterThanOrEqual(rect.left - 0.5);
      expect(t.y, `${t.name} runs off the top of the canvas`).toBeGreaterThanOrEqual(rect.top - 0.5);
      expect(t.x + t.w, `${t.name} runs off the right of the canvas`).toBeLessThanOrEqual(
        rect.left + rect.width + 0.5,
      );
      expect(t.y + t.h, `${t.name} runs off the bottom of the canvas`).toBeLessThanOrEqual(
        rect.top + rect.height + 0.5,
      );
    }

    // 12.8 — pairwise non-overlapping, and 12.9 — pairwise far enough apart.
    for (let i = 0; i < targets.length; i += 1) {
      for (let j = i + 1; j < targets.length; j += 1) {
        const gap = cssSeparation(targets[i], targets[j]);
        expect(
          gap,
          `${targets[i].name} and ${targets[j].name} are ${gap.toFixed(1)} CSS px apart`,
        ).toBeGreaterThanOrEqual(TOUCH_MIN_GAP_CSS_PX);
      }
    }
  });
}

test('12.10 rotating out of portrait clears the prompt without a reload', async ({ page }) => {
  // A phone in a pocket is portrait; the player turns it and expects to play. The prompt is polled
  // from the same predicate the controls are gated on, so both must move together.
  await page.setViewportSize({ width: 390, height: 844 });
  await bootToTouchPlay(page);
  expect(await rotatePromptVisible(page)).toBe(true);

  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(
    () => {
      type Obj = { type: string; text?: string; visible: boolean };
      type Handle = { scene: { getScene(k: string): { children?: { list: Obj[] } } | null } };
      const scene = (window as unknown as { __phaserGame?: Handle }).__phaserGame?.scene.getScene('UI');
      return !(scene?.children?.list ?? []).some(
        (o) => o.type === 'Text' && typeof o.text === 'string' && o.text.includes('ROTATE') && o.visible,
      );
    },
    undefined,
    { timeout: 10_000 },
  );

  for (const z of await drawnZones(page, 'UI')) {
    expect(z.interactive, `${z.name} did not come back when the phone was turned`).toBe(true);
  }
});

test('12.8/12.9 the level menu rows clear the same floors', async ({ page }) => {
  // 🔴 The menu is measured too, and it is the screen that needed a new layout to pass: its keyboard
  // `ROW_HEIGHT` of 68 game px is 23.6 CSS px at the worst in-scope scale.
  await page.setViewportSize({ width: 667, height: 375 });
  await bootToTouchPlay(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game?.sceneKey === 'LevelSelect', undefined, {
    timeout: 10_000,
  });

  const rect = await canvasRect(page);
  // Derived from the shipped catalog, never a literal: a sixth level must move this number, not
  // silently pass a gate pinned at five.
  const catalogLevels = await page.evaluate(
    () =>
      (window as unknown as { __phaserGame: { scene: { getScene(k: string): { children: { list: { type: string; name: string }[] } } } } })
        .__phaserGame.scene.getScene('LevelSelect')
        .children.list.filter((o) => o.type === 'Zone' && o.name.startsWith('row-')).length,
  );
  expect(catalogLevels, 'the level menu drew no rows at all').toBeGreaterThan(1);
  const rows = await measuredTargets(page, 'LevelSelect');
  // 🔴 The COUNT, not `> 0`. `measuredTargets` drops non-interactive zones, so a build where four
  // of the five rows lost interactivity passed this half of 12.9 — the *detect greenness
  // positively, including the count* rule applied on the controls branch and not on this one.
  // Phase 14: the page-turn arrows are live targets too. They are held to the same floors below, but
  // the COUNT is of level rows: one per row slot on the page.
  const levelRows = rows.filter((r) => r.name.startsWith('row-'));
  expect(
    levelRows.length,
    `the level menu measured ${levelRows.length} live rows, not one per shipped level`,
  ).toBe(catalogLevels);

  for (const r of rows) {
    expect(r.h, `${r.name} is ${r.h.toFixed(1)} CSS px tall`).toBeGreaterThanOrEqual(TOUCH_MIN_CSS_PX);
    expect(r.w, `${r.name} is ${r.w.toFixed(1)} CSS px wide`).toBeGreaterThanOrEqual(TOUCH_MIN_CSS_PX);
    expect(r.y, `${r.name} runs off the top`).toBeGreaterThanOrEqual(rect.top - 0.5);
    expect(r.y + r.h, `${r.name} runs off the bottom`).toBeLessThanOrEqual(rect.top + rect.height + 0.5);
  }
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      expect(
        cssSeparation(rows[i], rows[j]),
        `${rows[i].name} and ${rows[j].name} are too close to tell apart`,
      ).toBeGreaterThanOrEqual(TOUCH_MIN_GAP_CSS_PX);
    }
  }
});

test('12.8/12.9 the title zone is a real target, and it covers the canvas', async ({ page }) => {
  // 🔴 Codex's implementation review, verified: 12.8/12.9 name the TITLE and COMPLETION zones as
  // well as the six controls and the menu rows, and only the last two were being measured. The
  // measurement is here rather than a verdict correction, because it is one navigation.
  //
  // ⚠️ **Coverage, not containment, and that is deliberate.** A full-screen route zone is sized to
  // the view or DELIBERATELY BEYOND it — `gameComplete.ts:164-168` oversizes by 64 px because
  // `GameScene`'s camera is displaced for shake headroom, so a zone sized exactly to the view
  // leaves a live strip along two edges. Asserting `inside the canvas` on such a zone would fail a
  // correct implementation. What matters for a whole-screen target is that no part of the canvas
  // is unreachable, which is what this asserts.
  await page.setViewportSize({ width: 667, height: 375 });
  await installTouchDriver(page);
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.ready === true, undefined, { timeout: 30_000 });
  // ⚠️ `isActive`, not `__game.sceneKey`. The title plate is a PARALLEL scene over `Game`, so
  // `sceneKey` reads 'Game' the whole time it is up — the same reading `phase-12-journey.spec.ts:83`
  // takes, for the same reason. A `sceneKey === 'Title'` wait simply times out.
  await page.waitForFunction(
    () =>
      (window as unknown as { __phaserGame?: { scene: { isActive(k: string): boolean } } }).__phaserGame?.scene.isActive(
        'Title',
      ) === true,
    undefined,
    { timeout: 20_000 },
  );

  const rect = await canvasRect(page);
  const targets = await measuredTargets(page, 'Title');
  expect(
    targets.map((t) => t.name),
    'the title screen has no live tap route, so a phone player cannot start the game',
  ).toEqual(['title']);
  const zone = targets[0]!;
  expect(zone.w, `the title zone is ${zone.w.toFixed(1)} CSS px wide`).toBeGreaterThanOrEqual(TOUCH_MIN_CSS_PX);
  expect(zone.h, `the title zone is ${zone.h.toFixed(1)} CSS px tall`).toBeGreaterThanOrEqual(TOUCH_MIN_CSS_PX);
  expect(zone.x, 'a live strip of canvas is left of the title zone').toBeLessThanOrEqual(rect.left + 0.5);
  expect(zone.y, 'a live strip of canvas is above the title zone').toBeLessThanOrEqual(rect.top + 0.5);
  expect(zone.x + zone.w, 'a live strip of canvas is right of the title zone').toBeGreaterThanOrEqual(
    rect.left + rect.width - 0.5,
  );
  expect(zone.y + zone.h, 'a live strip of canvas is below the title zone').toBeGreaterThanOrEqual(
    rect.top + rect.height - 0.5,
  );
});

/**
 * **The two defects the owner found on a phone, on the page, in a browser.**
 *
 * 🔴 Both were reported twice. The first repair to each was written from arithmetic and shipped
 * without reproduction, and both times the owner had to report the same thing again. These are the
 * reproductions — the ones that should have existed before either fix was deployed.
 */
test.describe('the rotate overlay, on a real page', () => {
  test('CLEARS when the viewport turns to landscape', async ({ page }) => {
    // 🔴 The decision used to come from `Phaser.ScaleManager.displaySize`, which the engine caches
    // and which is stale exactly when the device has just been turned. The overlay stayed up. It
    // reads `window.innerWidth`/`innerHeight` now, which cannot be.
    await page.setViewportSize({ width: 390, height: 844 });
    await bootToTouchPlay(page);
    expect(await rotatePromptVisible(page), 'the fixture is not the failing viewport').toBe(true);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect
      .poll(() => rotatePromptVisible(page), {
        message: 'the overlay survived a rotation into landscape',
        timeout: 4000,
      })
      .toBe(false);

    // And back, because a gate that only proves one direction proves half a predicate.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => rotatePromptVisible(page), {
        message: 'the overlay did not come back in portrait',
        timeout: 4000,
      })
      .toBe(true);
  });

  test('fits its copy on the narrowest phone in scope, with no line overlapping another', async ({
    page,
  }) => {
    // 🔴 The second defect, and the one that was reported, "fixed", and reported again — the repair
    // turned clipping into an overlap because the copy was sized in CSS px and positioned in game
    // px. 320 CSS px is narrower than any phone in the viewport table, so a pass here is a pass on
    // all of them.
    await page.setViewportSize({ width: 320, height: 700 });
    await bootToTouchPlay(page);
    expect(await rotatePromptVisible(page)).toBe(true);

    const boxes = await rotateCopyBoxes(page);
    expect(boxes.length, 'the overlay has no copy in it at all').toBeGreaterThanOrEqual(2);
    for (const b of boxes) {
      expect(typeof b.x).toBe('number');
      expect(typeof b.w).toBe('number');
      expect(b.w, `"${b.text}" is not rendered at all`).toBeGreaterThan(0);
      expect(b.x, `"${b.text}" is cut off the LEFT edge at ${b.x.toFixed(1)}`).toBeGreaterThanOrEqual(0);
      expect(
        b.x + b.w,
        `"${b.text}" runs ${(b.x + b.w - 320).toFixed(1)} px off the RIGHT edge`,
      ).toBeLessThanOrEqual(320);
    }
    for (let i = 1; i < boxes.length; i += 1) {
      const above = boxes[i - 1]!;
      const below = boxes[i]!;
      expect(
        below.y,
        `"${below.text}" overlaps "${above.text}" — it starts at ${below.y.toFixed(1)} and the line above ends at ${(above.y + above.h).toFixed(1)}`,
      ).toBeGreaterThanOrEqual(above.y + above.h);
    }
  });
});
