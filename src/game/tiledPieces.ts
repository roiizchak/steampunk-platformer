/**
 * Phase 14 level pieces and the `abilities` map property, Tiled → plain data.
 *
 * Pure, like `tilemap.ts`: an already-parsed object in, data out, no I/O and no Phaser. Each piece is
 * an object carrying a boolean marker property (`checkpoint`, `vent` or `ledge`) plus integer tuning
 * properties. Anything missing defaults to the static, harmless value; anything malformed is a
 * one-line reason, so BootScene refuses to route rather than shipping a lift that never moves.
 */

import { type Abilities, parseAbilities } from '../sim/pieces';
import type { DroneSpec, ForemanSpec } from '../sim/foes';
import type { Rect } from '../sim/types';
import type { LedgeSpec, VentSpec } from '../sim/world';
import { type TiledObject, boolProperty, isRecord, rawProperty } from './tiledObjects';

export interface LevelPieces {
  abilities: Abilities;
  checkpoints: Rect[];
  vents: VentSpec[];
  ledges: LedgeSpec[];
  /** Phase 14: the sign at the spawn that names this level's new move or piece. `null` for none. */
  intro: string | null;
  /** Phase 14B foes. A drone rect's bottom-centre is its start; a foreman rect is his arena floor. */
  drones: DroneSpec[];
  foreman: ForemanSpec | null;
}

const VENT_INTS = ['launch', 'period', 'onTicks', 'offset'] as const;
const LEDGE_INTS = ['travelX', 'travelY', 'period', 'offset', 'belt', 'crumbleTicks', 'respawnTicks'] as const;
const DRONE_INTS = ['travelX', 'travelY', 'period', 'offset'] as const;

function mapAbilities(map: unknown): string | null {
  if (!isRecord(map) || !Array.isArray(map.properties)) return null;
  const value = rawProperty(map as TiledObject, 'abilities');
  return typeof value === 'string' ? value : null;
}

function rectOf(object: TiledObject): Rect {
  return { x: object.x as number, y: object.y as number, w: object.width as number, h: object.height as number };
}

function intProp(object: TiledObject, name: string): number | undefined | 'bad' {
  const v = rawProperty(object, name);
  if (v === undefined) return undefined;
  return typeof v === 'number' && Number.isInteger(v) ? v : 'bad';
}

/** `null` when every piece and the abilities property are well formed, otherwise a one-line reason. */
export function describePiecesProblem(map: unknown, objects: TiledObject[]): string | null {
  try {
    parseAbilities(mapAbilities(map));
  } catch (error) {
    return (error as Error).message;
  }
  for (const [kind, ints] of [['checkpoint', []], ['vent', VENT_INTS], ['ledge', LEDGE_INTS], ['drone', DRONE_INTS], ['foreman', []]] as const) {
    for (const [index, o] of objects.filter((x) => boolProperty(x, kind)).entries()) {
      if (typeof o.x !== 'number' || typeof o.y !== 'number' || typeof o.width !== 'number' || typeof o.height !== 'number') {
        return `${kind} #${index} has a non-numeric position or size`;
      }
      if (!(o.width > 0) || !(o.height > 0)) return `${kind} #${index} has a non-positive size`;
      for (const name of ints) {
        if (intProp(o, name) === 'bad') return `${kind} #${index} property ${name} must be an integer`;
      }
    }
  }
  if (objects.filter((x) => boolProperty(x, 'foreman')).length > 1) return 'a level has at most one foreman';
  for (const [index, o] of objects.filter((x) => boolProperty(x, 'vent')).entries()) {
    const launch = intProp(o, 'launch');
    if (typeof launch !== 'number' || launch <= 0) return `vent #${index} needs a positive integer launch`;
  }
  return null;
}

/** Parse the pieces. Call only after `describePiecesProblem` returned null. */
export function parsePieces(map: unknown, objects: TiledObject[]): LevelPieces {
  const num = (o: TiledObject, name: string): number => {
    const v = intProp(o, name);
    return typeof v === 'number' ? v : 0;
  };
  return {
    abilities: parseAbilities(mapAbilities(map)),
    intro: mapIntro(map),
    drones: objects.filter((o) => boolProperty(o, 'drone')).map((o) => {
      const r = rectOf(o);
      return { x: r.x + r.w / 2, y: r.y + r.h, travelX: num(o, 'travelX'), travelY: num(o, 'travelY'), period: num(o, 'period'), offset: num(o, 'offset') };
    }),
    foreman: ((o) => {
      if (o === undefined) return null;
      const r = rectOf(o);
      return { x: r.x + r.w / 2, y: r.y + r.h, arenaMin: r.x, arenaMax: r.x + r.w };
    })(objects.find((o) => boolProperty(o, 'foreman'))),
    checkpoints: objects.filter((o) => boolProperty(o, 'checkpoint')).map(rectOf),
    vents: objects.filter((o) => boolProperty(o, 'vent')).map((o) => ({
      ...rectOf(o),
      launch: num(o, 'launch'),
      period: num(o, 'period'),
      onTicks: num(o, 'onTicks'),
      offset: num(o, 'offset'),
    })),
    ledges: objects.filter((o) => boolProperty(o, 'ledge')).map((o) => ({
      ...rectOf(o),
      travelX: num(o, 'travelX'),
      travelY: num(o, 'travelY'),
      period: num(o, 'period'),
      offset: num(o, 'offset'),
      belt: num(o, 'belt'),
      crumbleTicks: num(o, 'crumbleTicks'),
      respawnTicks: num(o, 'respawnTicks'),
    })),
  };
}

/** The `intro` map property: a plain string, trimmed; anything else reads as no sign. */
function mapIntro(map: unknown): string | null {
  const value = rawProperty(map as TiledObject, 'intro');
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}
