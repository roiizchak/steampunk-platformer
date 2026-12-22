import { describe, expect, it } from 'vitest';

import { touchMenuLayout, touchTargetsFit } from '../../src/render/touchLayout';
import { MENU_PAGE_SIZE, pageArrowBoxes, pageCount, pageOf, pageTitle, turnPage } from '../../src/scenes/menuPages';

describe('14.10 the level menu pages by world', () => {
  it('five levels a page, one page per world', () => {
    expect(MENU_PAGE_SIZE).toBe(5);
    expect(pageCount(5)).toBe(1);
    expect(pageCount(10)).toBe(2);
    expect(pageCount(15)).toBe(3);
    expect([0, 4, 5, 9, 10, 14].map(pageOf)).toEqual([0, 0, 1, 1, 2, 2]);
    expect(pageTitle(1)).toBe('WORLD 2 · THE ROOFTOPS');
  });

  it('turning keeps the row, clamps at the ends, and never points past the last level', () => {
    expect(turnPage(2, 1, 15)).toBe(7);
    expect(turnPage(7, -1, 15)).toBe(2);
    expect(turnPage(12, 1, 15)).toBe(12);
    expect(turnPage(1, -1, 15)).toBe(1);
    expect(turnPage(4, 1, 7)).toBe(6);
  });

  it('the page-turn targets sit in the margins beside the rows and overlap none of them', () => {
    const band = touchMenuLayout(MENU_PAGE_SIZE, 1920, 1080);
    const [prev, next] = pageArrowBoxes(band, 1920);
    expect(prev!.w).toBeGreaterThan(300);
    expect(next!.w).toBeGreaterThan(300);
    for (const row of band) {
      expect(prev!.x + prev!.w).toBeLessThanOrEqual(row.x);
      expect(next!.x).toBeGreaterThanOrEqual(row.x + row.w);
    }
  });

  // 🔴 The arrows once sat flush against the rows. Each box was big enough, but the pair failed the
  // spacing half of `touchTargetsFit`, and `attachTapRoutes` runs that predicate over its targets:
  // every tap on the menu was dead on a phone, with no rotate prompt to say why.
  it.each([1920, 2400])('rows and arrows together pass the touch floor at the worst phone scale (width %i)', (width) => {
    const band = touchMenuLayout(MENU_PAGE_SIZE, width, 1080);
    expect(touchTargetsFit([...band, ...pageArrowBoxes(band, width)], 0.347)).toBe(true);
  });
});
