/**
 * Phase 14 — World 2 boots in the real game, and the level menu pages to it.
 *
 * The unit suite proves the levels parse and can be finished in the sim; only a real boot proves
 * Phaser accepts the new pieces layer (its Rectangles, depths and per-frame updates) and that the
 * menu routes past the first page.
 */
import { expect, test, type Page } from '@playwright/test';

import { BOOT_TIMEOUT, bootToGame, readPlayer } from './gameHarness';

const PROGRESS_KEY = 'steampunk.progress';

const W1 = ['level-01', 'level-02', 'level-03', 'level-04', 'level-05'];

async function seedDone(page: Page, done: string[]): Promise<void> {
  const levels = Object.fromEntries(done.map((id) => [id, { completed: true, bestGears: 0 }]));
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify({ version: 1, lastLevel: done[done.length - 1], levels })] as const,
  );
}

const seedWorldOneDone = (page: Page) => seedDone(page, W1);

/** level-01 .. level-NN. */
const upTo = (n: number) => Array.from({ length: n }, (_, i) => `level-${String(i + 1).padStart(2, '0')}`);

const isActive = (page: Page, key: string) =>
  page.evaluate(
    (k) => (window as unknown as { __phaserGame: { scene: { isActive(s: string): boolean } } }).__phaserGame.scene.isActive(k),
    key,
  );

async function openMenu(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(() => isActive(page, 'LevelSelect'), { timeout: 10_000 }).toBe(true);
}

async function levelId(page: Page): Promise<string | null> {
  return page.evaluate(() => (window as unknown as { __game: { levelId: string | null } }).__game.levelId);
}

test.describe('Phase 14 — World 2', () => {
  test('14.10 the menu opens on level-06 (page 2), boots it, and the player runs', async ({ page }) => {
    await seedWorldOneDone(page);
    await bootToGame(page);
    await openMenu(page);

    await page.keyboard.press('Enter');
    await expect.poll(() => levelId(page), { timeout: BOOT_TIMEOUT }).toBe('level-06');
    const view = await page.evaluate(() => (window as unknown as { __game: { ready: boolean; bootError: unknown } }).__game);
    expect(typeof view.ready).toBe('boolean');
    expect(view.ready).toBe(true);
    expect(view.bootError).toBeNull();

    const before = await readPlayer(page);
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await readPlayer(page)).x - before.x, { timeout: 5_000 }).toBeGreaterThan(300);
    await page.keyboard.up('ArrowRight');
  });

  test('14.10 LEFT turns the menu back to World 1', async ({ page }) => {
    await seedWorldOneDone(page);
    await bootToGame(page);
    await openMenu(page);

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect.poll(() => levelId(page), { timeout: BOOT_TIMEOUT }).toBe('level-01');
  });
});

async function bootsClean(page: Page, expected: string): Promise<void> {
  await expect.poll(() => levelId(page), { timeout: BOOT_TIMEOUT }).toBe(expected);
  const view = await page.evaluate(() => (window as unknown as { __game: { ready: boolean; bootError: unknown } }).__game);
  expect(typeof view.ready).toBe('boolean');
  expect(view.ready).toBe(true);
  expect(view.bootError).toBeNull();
}

test.describe('Phase 14B — World 3', () => {
  test('14.17 level-11 boots, and E dashes a standing player forward', async ({ page }) => {
    await seedDone(page, upTo(10));
    await bootToGame(page);
    await openMenu(page);
    await page.keyboard.press('Enter');
    await bootsClean(page, 'level-11');

    // From a standstill nothing else moves the body: a 200 px advance is the dash (20 px x 12 ticks).
    const before = await readPlayer(page);
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await readPlayer(page)).x - before.x, { timeout: 5_000 }).toBeGreaterThan(200);
  });

  // Drones (level-12) and the Foreman (level-15) are new Rectangles in the pieces layer: only a real
  // boot proves Phaser draws them without a boot error.
  for (const [done, id] of [[11, 'level-12'], [14, 'level-15']] as const) {
    test(`14.6 ${id} boots clean`, async ({ page }) => {
      await seedDone(page, upTo(done));
      await bootToGame(page);
      await openMenu(page);
      await page.keyboard.press('Enter');
      await bootsClean(page, id);
    });
  }
});
