// A drawing written as short text: run lengths, 'o' alive, 'b' dead, '_' next row (as in RLE files).
import type { Cell, Life } from './life.ts';

export interface Drawing {
  /** Top-left corner, counted from the middle of the field. */
  x: number;
  y: number;
  code: string;
}

/** No run in a real drawing is longer than the field. */
const MAX_RUN = 512;

export function encodeCells(life: Life): Drawing {
  const rows: number[][] = [];
  let left = life.width;
  let top = -1;
  for (let y = 0; y < life.height; y++) {
    const row: number[] = [];
    for (let x = 0; x < life.width; x++) if (life.cells[y * life.width + x]) row.push(x);
    if (row.length && top < 0) top = y;
    if (row.length) left = Math.min(left, row[0]);
    if (top >= 0) rows.push(row);
  }
  if (top < 0) return { x: 0, y: 0, code: '' };

  const run = (count: number, tag: string) => (count > 1 ? `${count}${tag}` : count === 1 ? tag : '');
  let code = '';
  let breaks = 0;
  for (const row of rows) {
    if (row.length) {
      code += run(breaks, '_');
      breaks = 0;
      let x = left;
      for (let i = 0; i < row.length;) {
        let end = i + 1;
        while (end < row.length && row[end] === row[end - 1] + 1) end++;
        code += run(row[i] - x, 'b') + run(end - i, 'o');
        x = row[end - 1] + 1;
        i = end;
      }
    }
    breaks++;
  }
  return { x: left - life.width / 2, y: top - life.height / 2, code };
}

export function decodeCells(code: string): Cell[] {
  const cells: Cell[] = [];
  let x = 0;
  let y = 0;
  for (const [, digits, tag] of code.matchAll(/(\d*)([bo_])/g)) {
    const count = Math.min(Number(digits || 1), MAX_RUN);
    if (tag === '_') {
      y += count;
      x = 0;
    } else {
      if (tag === 'o') for (let i = 0; i < count; i++) cells.push([x + i, y]);
      x += count;
    }
  }
  return cells;
}

export function drawingSize(drawing: Drawing): [width: number, height: number] {
  let width = 0;
  let height = 0;
  for (const [x, y] of decodeCells(drawing.code)) {
    width = Math.max(width, x + 1);
    height = Math.max(height, y + 1);
  }
  return [width, height];
}

/** Every cell on the way between two cells, both included (Bresenham). */
export function* line([x0, y0]: Cell, [x1, y1]: Cell): Generator<Cell> {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let x = x0;
  let y = y0;
  let error = dx + dy;
  while (true) {
    yield [x, y];
    if (x === x1 && y === y1) return;
    const twice = 2 * error;
    if (twice >= dy) { error += dy; x += sx; }
    if (twice <= dx) { error += dx; y += sy; }
  }
}
