import { describe, expect, it } from 'vitest';

import { emptyProgress, readProgress, recordCompletion, resetProgressCache, starMarks, starsFor, writeProgress } from '../../src/game/save';
import { createWorld, tick } from '../../src/sim/tick';
import { createSnapshot } from '../../src/sim/input';

function memoryStorage() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k), map };
}

const raw = import.meta.glob(['../../src/scenes/gameComplete.ts', '../../src/scenes/LevelSelectScene.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const source = (name: string) => Object.entries(raw).find(([k]) => k.endsWith(name))![1];
const hostile = { getItem: () => null, setItem: () => { throw new DOMException('QuotaExceededError'); } };

describe('14.9 star ranks', () => {
  it("the scenes hand the run's deaths to the save and print the rank (menu row and completion panel)", () => {
    expect(source('gameComplete.ts')).toContain('world.gearsCollected, total, world.deaths)');
    expect(source('gameComplete.ts')).toContain('starsFor(save, levelId, total)');
    expect(source('LevelSelectScene.ts')).toContain('starMarks(starsFor(save, id, total))');
  });

  it('the flawless star survives the in-memory fallback (cloneSave) and its merge with disk (mergeSaves)', () => {
    resetProgressCache();
    writeProgress(null, recordCompletion(emptyProgress(), 'level-03', 0, 5, 0));
    expect(readProgress(null).levels['level-03']?.flawless, 'cloneSave dropped it').toBe(true);
    resetProgressCache();
    writeProgress(hostile as never, recordCompletion(emptyProgress(), 'level-03', 0, 5, 0));
    const disk = memoryStorage();
    disk.setItem('steampunk.progress', JSON.stringify({ version: 1, lastLevel: null, levels: { 'level-03': { completed: true, bestGears: 2 } } }));
    expect(readProgress(disk).levels['level-03'], 'mergeSaves dropped it').toEqual({ completed: true, bestGears: 2, flawless: true });
    resetProgressCache();
  });

  it('one for finishing, one for every gear, one for no death — each kept once earned', () => {
    const save = emptyProgress();
    expect(starsFor(save, 'level-06', 10)).toBe(0);
    recordCompletion(save, 'level-06', 4, 10, 2);
    expect(starsFor(save, 'level-06', 10)).toBe(1);
    recordCompletion(save, 'level-06', 10, 10, 3);
    expect(starsFor(save, 'level-06', 10)).toBe(2);
    recordCompletion(save, 'level-06', 0, 10, 0);
    expect(starsFor(save, 'level-06', 10)).toBe(3);
    recordCompletion(save, 'level-06', 0, 10, 5);
    expect(starsFor(save, 'level-06', 10), 'a worse replay never takes a star away').toBe(3);
    expect(starMarks(2)).toBe('★★☆');
  });

  it('a pre-Phase-14 version-1 save still reads, and the new field survives a round trip', () => {
    resetProgressCache();
    const storage = memoryStorage();
    storage.setItem('steampunk.progress', JSON.stringify({ version: 1, lastLevel: 'level-01', levels: { 'level-01': { completed: true, bestGears: 3 } } }));
    const old = readProgress(storage);
    expect(old.levels['level-01']).toEqual({ completed: true, bestGears: 3 });
    recordCompletion(old, 'level-02', 1, 5, 0);
    writeProgress(storage, old);
    resetProgressCache();
    const back = readProgress(storage);
    expect(back.levels['level-02']).toEqual({ completed: true, bestGears: 1, flawless: true });
    expect(back.levels['level-01']).toEqual({ completed: true, bestGears: 3 });
  });

  it('the sim counts deaths: a fall out of the world is one, and a respawn does not reset the count', () => {
    const w = createWorld({ seed: 1, scale: 1, solids: [], bounds: { widthPx: 1000, heightPx: 500 }, spawn: { x: 100, y: 100 } });
    const input = createSnapshot();
    for (let i = 0; i < 400 && w.deaths === 0; i++) tick(w, input);
    expect(w.deaths).toBe(1);
  });
});
