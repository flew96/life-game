// Draws the field, centred, in whole device pixels so that cells stay sharp.
import type { Cell, Life } from './life.ts';

const BACKGROUND = '#0b1c17';
const BOARD = '#15332a';
// Newborn cells are bright and settle into the green of the page as they age.
const SHADES = [
  { age: 0, color: '#f0ead8' },
  { age: 1, color: '#bdd0bd' },
  { age: 3, color: '#8fbaa4' },
  { age: 8, color: '#6fa48d' },
  { age: 30, color: '#4f8570' },
];
const SHADE_BY_AGE = Uint8Array.from({ length: 256 }, (_, age) => SHADES.findLastIndex((s) => age >= s.age));
const ZOOM_STEP = 1.3;
const MAX_CELL = 32;

export class View {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private zoom = 0;
  private fit: readonly [width: number, height: number] = [1, 1];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  /** Chooses the scale at which this many cells are visible. */
  show(fit: readonly [width: number, height: number]): void {
    this.fit = fit;
    this.zoom = 0;
  }

  zoomBy(steps: number): void {
    const before = this.cellSize();
    this.zoom += steps;
    // Rounding or the limits can swallow a step; do not let it pile up.
    if (this.cellSize() === before) this.zoom -= steps;
  }

  private ratio(): number {
    return Math.min(window.devicePixelRatio || 1, 3);
  }

  private cellSize(): number {
    const { width, height } = this.canvas;
    const base = Math.min(width / this.fit[0], height / this.fit[1], 18 * this.ratio());
    const size = Math.floor(base * ZOOM_STEP ** this.zoom);
    return Math.max(2, Math.min(size, MAX_CELL * this.ratio()));
  }

  private place(life: Life): { size: number; left: number; top: number } {
    const { width, height } = this.canvas;
    const size = Math.floor(this.cellSize());
    return {
      size,
      left: Math.round((width - life.width * size) / 2),
      top: Math.round((height - life.height * size) / 2),
    };
  }

  /** The cell under a point of the window; a point past the edge counts as the edge. */
  cellAt(life: Life, clientX: number, clientY: number): Cell {
    const box = this.canvas.getBoundingClientRect();
    const { size, left, top } = this.place(life);
    const at = (point: number, start: number, length: number, pixels: number, offset: number) =>
      Math.floor((Math.max(0, Math.min((point - start) / length, 1)) * (pixels - 1) - offset) / size);
    return [
      at(clientX, box.left, box.width, this.canvas.width, left),
      at(clientY, box.top, box.height, this.canvas.height, top),
    ];
  }

  draw(life: Life): void {
    const { canvas, ctx } = this;
    const width = Math.round(canvas.clientWidth * this.ratio());
    const height = Math.round(canvas.clientHeight * this.ratio());
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const { size, left, top } = this.place(life);
    const gap = size >= 12 ? 2 : size >= 4 ? 1 : 0;

    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);
    if (life.wrap) {
      ctx.fillStyle = BOARD;
      ctx.fillRect(left, top, life.width * size, life.height * size);
    }

    const x0 = Math.max(0, Math.floor(-left / size));
    const y0 = Math.max(0, Math.floor(-top / size));
    const x1 = Math.min(life.width, Math.ceil((width - left) / size));
    const y1 = Math.min(life.height, Math.ceil((height - top) / size));
    const shades: number[][] = SHADES.map(() => []);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * life.width + x;
        if (life.cells[i]) shades[SHADE_BY_AGE[life.ages[i]]].push(left + x * size, top + y * size);
      }
    }
    shades.forEach((points, shade) => {
      ctx.fillStyle = SHADES[shade].color;
      for (let i = 0; i < points.length; i += 2) ctx.fillRect(points[i], points[i + 1], size - gap, size - gap);
    });
  }
}
