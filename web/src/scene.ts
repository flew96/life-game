// What is on the field at generation 0, and how it is written in a link.
import { Life, createRandom, type Cell } from './life.ts';
import { PATTERNS, parseRows, type Pattern } from './patterns.ts';
import { TEXT_HEIGHT, cleanText, textCells, textWidth } from './lettering.ts';

export type Start =
  | { kind: 'pattern'; pattern: Pattern }
  | { kind: 'text'; text: string }
  | { kind: 'random'; seed: number };

export interface Scene {
  start: Start;
  wrap: boolean;
}

/** The wrapped field, the same size as the board of the Windows version. */
export const BOARD = { width: 120, height: 80 };
/** The open field. Its size does not depend on the screen, so a link plays out the same everywhere. */
export const OPEN = { width: 512, height: 512 };

const DENSITY = 0.3;

export const DEFAULT_SCENE: Scene = { start: { kind: 'pattern', pattern: PATTERNS[0] }, wrap: false };

export function patternScene(pattern: Pattern): Scene {
  return { start: { kind: 'pattern', pattern }, wrap: pattern.wrap ?? false };
}

export function createLife({ start, wrap }: Scene): Life {
  const field = wrap ? BOARD : OPEN;
  const [cells, width, height] = startCells(start);
  const left = Math.floor((field.width - width) / 2);
  const top = Math.floor((field.height - height) / 2);
  return new Life(field.width, field.height, wrap, cells.map(([x, y]) => [x + left, y + top] as const));
}

/** How many cells should fit on screen. */
export function sceneView({ start, wrap }: Scene): readonly [width: number, height: number] {
  if (wrap) return [BOARD.width + 4, BOARD.height + 4];
  if (start.kind === 'pattern') return start.pattern.view;
  if (start.kind === 'text') return [textWidth(start.text) + 12, TEXT_HEIGHT + 34];
  return [BOARD.width, BOARD.height];
}

function startCells(start: Start): [cells: Cell[], width: number, height: number] {
  if (start.kind === 'pattern') {
    const { rows } = start.pattern;
    return [parseRows(rows), rows[0].length, rows.length];
  }
  if (start.kind === 'text') return [textCells(start.text), textWidth(start.text), TEXT_HEIGHT];

  const random = createRandom(start.seed);
  const cells: Cell[] = [];
  for (let y = 0; y < BOARD.height; y++) {
    for (let x = 0; x < BOARD.width; x++) if (random() < DENSITY) cells.push([x, y]);
  }
  return [cells, BOARD.width, BOARD.height];
}

export function sceneToHash({ start, wrap }: Scene): string {
  const params = new URLSearchParams();
  if (start.kind === 'pattern') params.set('pattern', start.pattern.id);
  else if (start.kind === 'text') params.set('text', start.text);
  else params.set('seed', String(start.seed));
  params.set('wrap', wrap ? '1' : '0');
  return `#${params}`;
}

/** Reads a link; returns null when it does not describe a field. */
export function sceneFromHash(hash: string): Scene | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const wrap = params.get('wrap');
  const withWrap = (scene: Scene): Scene => (wrap === null ? scene : { ...scene, wrap: wrap === '1' });

  const pattern = PATTERNS.find((p) => p.id === params.get('pattern'));
  if (pattern) return withWrap(patternScene(pattern));

  const text = cleanText(params.get('text') ?? '');
  if (text) return withWrap({ start: { kind: 'text', text }, wrap: false });

  const seed = params.get('seed');
  if (seed && /^\d{1,10}$/.test(seed)) {
    return withWrap({ start: { kind: 'random', seed: Number(seed) >>> 0 }, wrap: false });
  }
  return null;
}
