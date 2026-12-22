/**
 * Criterion 14.17's touch half: the dash button, on a dash level, moves the player — tapped with a
 * finger on the drawn control, through the real UI scene and the real sim.
 *
 * Routed to `chromium-touch` by `specRouting.ts` (`phase-14-touch*`).
 */
import { expect, test } from '@playwright/test';

import { PROGRESS_KEY } from '../../src/game/save';
import { readPlayer } from './gameHarness';
import { bootToTouchPlay, canvasRect, centreOf, contactDown, contactUp, drawnZones, installTouchDriver, liftEveryContact, tapControl } from './touchHarness';

test.beforeEach(async ({ page }) => {
  await installTouchDriver(page);
});

test.afterEach(async ({ page }) => {
  await liftEveryContact(page).catch(() => {});
});

test('14.17 the touch dash button dashes a standing player on level-11', async ({ page }) => {
  const levels = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [`level-${String(i + 1).padStart(2, '0')}`, { completed: true, bestGears: 0 }]),
  );
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify({ version: 1, lastLevel: 'level-10', levels })] as const,
  );
  await bootToTouchPlay(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game?.sceneKey === 'LevelSelect', undefined, { timeout: 10_000 });

  // The menu opens on the furthest playable level, level-11, whose page puts it in slot 0.
  const rect = await canvasRect(page);
  const row = (await drawnZones(page, 'LevelSelect')).find((z) => z.name === 'row-0');
  expect(row, 'no first row on the World 3 page').toBeDefined();
  const at = centreOf(rect, row!);
  await contactDown(page, 41, at.x, at.y);
  await contactUp(page, 41);
  await page.waitForFunction(() => window.__game?.levelId === 'level-11' && window.__game.ready, undefined, { timeout: 20_000 });

  const dash = (await drawnZones(page, 'UI')).filter((z) => z.name === 'dash');
  expect(dash, 'level-11 grants the dash and drew no dash control').toHaveLength(1);
  // Let the spawn settle, then a standing player: only the dash moves the body 200 px (20 px x 12).
  await expect.poll(async () => (await readPlayer(page)).vy, { timeout: 5_000 }).toBe(0);
  const before = await readPlayer(page);
  await tapControl(page, 'UI', 'dash');
  await expect.poll(async () => Math.abs((await readPlayer(page)).x - before.x), { timeout: 5_000 }).toBeGreaterThan(200);
});
