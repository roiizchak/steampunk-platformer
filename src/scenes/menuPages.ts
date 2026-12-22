/**
 * Phase 14 — the level menu pages by WORLD, five levels a page. Pure (no Phaser), so it is unit-tested
 * directly; `LevelSelectScene` applies it.
 *
 * Why pages and not one long band: `touchMenuLayout` shares one band between every row, and fifteen
 * rows in it are 41 game px tall — under the 44 CSS px touch floor on every phone. Five rows a page keep
 * the Phase 12 row size, and a page is a world, so the menu also tells the player where they are.
 */
import { TOUCH_MENU_GAP_PX, type HitBox } from '../render/touchLayout';

export const MENU_PAGE_SIZE = 5;

export const WORLD_NAMES = ['THE FOUNDRY', 'THE ROOFTOPS', 'THE CLOCKTOWER'] as const;

export function pageOf(index: number): number {
  return Math.floor(index / MENU_PAGE_SIZE);
}

export function pageCount(levels: number): number {
  return Math.max(1, Math.ceil(levels / MENU_PAGE_SIZE));
}

/** The zero-based world a level key belongs to (`level-12` → 2). A key with no number is World 1. */
export function worldOfLevel(key: string): number {
  const n = /level-(\d+)/.exec(key);
  return n === null ? 0 : pageOf(Number(n[1]) - 1);
}

/** The heading for a page: its world's number and name. */
export function pageTitle(page: number): string {
  const name = WORLD_NAMES[page];
  return name === undefined ? `WORLD ${page + 1}` : `WORLD ${page + 1} · ${name}`;
}

/**
 * The cursor after turning `dir` pages: the same row on the next world, or that world's last level
 * when it is shorter. Clamped at both ends rather than wrapping — wrapping from World 3 back to
 * World 1 reads as the menu resetting.
 */
export function turnPage(cursor: number, dir: -1 | 1, levels: number): number {
  const page = Math.min(Math.max(pageOf(cursor) + dir, 0), pageCount(levels) - 1);
  const row = cursor % MENU_PAGE_SIZE;
  return Math.min(page * MENU_PAGE_SIZE + row, levels - 1);
}

/**
 * The two page-turn targets: the empty margins either side of the row band, full band height. That
 * is ~365 game px wide at 1920, far past the touch floor, and never overlaps a row because the band
 * is `TOUCH_MENU_WIDTH_FRAC` of the width and centred.
 */
export function pageArrowBoxes(band: readonly HitBox[], viewWidth: number): HitBox[] {
  const first = band[0];
  const last = band[band.length - 1];
  if (first === undefined || last === undefined) return [];
  const y = first.y;
  const h = last.y + last.h - first.y;
  // 🔴 Inset by the menu's own row gap. Flush against the rows, `touchTargetsFit` reads the pair as
  // jammed edge to edge, and `attachTapRoutes` then kills EVERY tap on the menu — rows included —
  // while the rotate prompt stays down. Found by the chromium-touch menu specs, not by a unit test.
  const gap = TOUCH_MENU_GAP_PX;
  const right = first.x + first.w + gap;
  return [
    { id: 'page-prev', x: 0, y, w: first.x - gap, h },
    { id: 'page-next', x: right, y, w: viewWidth - right, h },
  ];
}
