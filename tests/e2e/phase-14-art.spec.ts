/**
 * Phase 14C — the generated art draws in the real engine. The unit gates drive `PiecesLayer` against a
 * fake scene; only a real boot proves Phaser loaded the textures and the layer chose them over the
 * grey-box rects, and that a World 3 level scrolls its own far backdrop.
 */
import { expect, test, type Page } from '@playwright/test';

import { BOOT_TIMEOUT, bootToGame } from './gameHarness';

const PROGRESS_KEY = 'steampunk.progress';
const upTo = (n: number) => Array.from({ length: n }, (_, i) => `level-${String(i + 1).padStart(2, '0')}`);

async function seedDone(page: Page, done: string[]): Promise<void> {
  const levels = Object.fromEntries(done.map((id) => [id, { completed: true, bestGears: 0 }]));
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify({ version: 1, lastLevel: done[done.length - 1], levels })] as const,
  );
}

/** Texture keys of everything the Game scene is drawing right now, visible or not. */
const drawnKeys = (page: Page) =>
  page.evaluate(() => {
    type Obj = { texture?: { key: string }; visible: boolean };
    const game = (window as unknown as { __phaserGame: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__phaserGame;
    return game.scene.getScene('Game').children.list.filter((o) => o.visible && o.texture).map((o) => o.texture!.key);
  });

const levelId = (page: Page) => page.evaluate(() => (window as unknown as { __game: { levelId: string | null } }).__game.levelId);

for (const [n, expected, clip] of [
  // `drone-fly` and `foreman-stride` are the clip sheets: a playing Sprite's texture is its sheet.
  [13, ['belt', 'grate', 'drone-fly', 'bg-w3-far'], ['drone-fly']],
  // The Foreman waits at his post, in his walk STILL, until the player steps onto his floor (foes.ts),
  // and the player starts outside it: no clip here. His clips' playing is gated in phase14-art.test.ts.
  [15, ['foreman-walk', 'bg-w3-far'], []],
] as const) {
  const id = `level-${n}`;
  test(`14C ${id} draws its pieces as art, over the World 3 backdrop`, async ({ page }) => {
    await seedDone(page, upTo(n - 1));
    await bootToGame(page);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await expect.poll(() => levelId(page), { timeout: BOOT_TIMEOUT }).toBe(id);
    const bootError = await page.evaluate(() => (window as unknown as { __game: { bootError: unknown } }).__game.bootError);
    expect(bootError).toBeNull();
    await expect.poll(() => drawnKeys(page), { timeout: 10_000 }).toEqual(expect.arrayContaining([...expected]));
    const keys = await drawnKeys(page);
    expect(keys, 'World 3 must not also draw World 1\'s far layer').not.toContain('bg-far');
    // The clip ADVANCES: distinct frames of its sheets, sampled once per animation frame in the page,
    // over 90 SIM TICKS rather than 90 animation frames (90 frames at 240 Hz is only 3-4 frames of a
    // 10 fps clip).
    const frames = await page.evaluate(
      (keys) =>
        new Promise<number>((done) => {
          type Obj = { texture?: { key: string }; frame?: { name: string | number } };
          const game = (window as unknown as { __phaserGame: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__phaserGame;
          const seen = new Set<string>();
          const tick = () => (window as unknown as { __game: { tick: number } }).__game.tick;
          const until = tick() + 90;
          const step = () => {
            for (const o of game.scene.getScene('Game').children.list) {
              if (o.texture && (keys as readonly string[]).includes(o.texture.key)) seen.add(`${o.texture.key}#${String(o.frame?.name)}`);
            }
            if (tick() < until) requestAnimationFrame(step);
            else done(seen.size);
          };
          requestAnimationFrame(step);
        }),
      clip,
    );
    expect(typeof frames).toBe('number');
    if (clip.length > 0) expect(frames, `${clip.join('/')} shows more than two frames over 90 sim ticks`).toBeGreaterThan(2);
    await page.screenshot({ path: `docs/evidence/phase-14/${id}-art.png` });
  });
}
