// Conway's Game of Life (B3/S23). Knows nothing about the page, so it is tested in Node.

export type State = 'running' | 'extinct' | 'stable' | 'oscillating';

export type Cell = readonly [x: number, y: number];

/** How many past generations are remembered to notice a repeat. */
const MAX_HISTORY = 4096;

/** Without wrapping, whatever comes this close to the edge has left the field. */
const EDGE = 2;

export class Life {
  readonly width: number;
  readonly height: number;
  /** When true the field is a torus. Otherwise figures that reach the edge fly away. */
  readonly wrap: boolean;

  cells: Uint8Array;
  /** Generations each live cell has survived, capped at 255. */
  readonly ages: Uint8Array;
  generation = 0;
  population = 0;
  state: State = 'extinct';
  /** Length of the cycle once the field repeats itself, otherwise 0. */
  period = 0;
  /** True once something has flown off an open field. */
  escaped = false;

  private next: Uint8Array;
  private readonly keysA: Uint32Array;
  private readonly keysB: Uint32Array;
  private hashA = 0;
  private hashB = 0;
  private readonly seen = new Map<number, number>();
  // Smallest rectangle that holds every live cell; only it and its rim are computed.
  private minX = 0;
  private minY = 0;
  private maxX = -1;
  private maxY = -1;

  constructor(width: number, height: number, wrap: boolean, live: Iterable<Cell>) {
    this.width = width;
    this.height = height;
    this.wrap = wrap;
    const size = width * height;
    this.cells = new Uint8Array(size);
    this.next = new Uint8Array(size);
    this.ages = new Uint8Array(size);
    this.keysA = new Uint32Array(size);
    this.keysB = new Uint32Array(size);
    const random = createRandom(96);
    for (let i = 0; i < size; i++) {
      this.keysA[i] = random() * 2 ** 32;
      this.keysB[i] = random() * 2 ** 32;
    }

    this.minX = width;
    this.minY = height;
    for (const [x, y] of live) this.set(x, y, true);
  }

  /**
   * Changes one cell by hand; the field starts over from what it looks like now.
   * Returns false when there was nothing to change.
   */
  set(x: number, y: number, alive: boolean): boolean {
    // The rim of an open field stays empty: whatever gets there has left.
    if (this.wrap ? x < 0 || y < 0 || x >= this.width || y >= this.height : this.outside(x, y)) return false;
    const i = y * this.width + x;
    if (this.cells[i] === Number(alive)) return false;
    this.cells[i] = Number(alive);
    this.ages[i] = 0;
    this.population += alive ? 1 : -1;
    this.flip(i);
    if (alive) this.include(x, y);

    this.generation = 0;
    this.period = 0;
    this.escaped = false;
    this.seen.clear();
    this.state = this.population ? 'running' : 'extinct';
    return true;
  }

  step(): State {
    if (!this.population) return this.state;
    if (!this.seen.size) this.seen.set(this.key(), this.generation);

    const { width, height, cells, next, ages, wrap } = this;
    const x0 = wrap ? 0 : this.minX - 1;
    const x1 = wrap ? width - 1 : this.maxX + 1;
    const y0 = wrap ? 0 : this.minY - 1;
    const y1 = wrap ? height - 1 : this.maxY + 1;

    this.minX = width;
    this.minY = height;
    this.maxX = -1;
    this.maxY = -1;
    let population = 0;

    for (let y = y0; y <= y1; y++) {
      const row = y * width;
      const up = (y === 0 ? height - 1 : y - 1) * width;
      const down = (y === height - 1 ? 0 : y + 1) * width;
      for (let x = x0; x <= x1; x++) {
        const left = x === 0 ? width - 1 : x - 1;
        const right = x === width - 1 ? 0 : x + 1;
        const n = cells[up + left] + cells[up + x] + cells[up + right]
          + cells[row + left] + cells[row + right]
          + cells[down + left] + cells[down + x] + cells[down + right];
        const i = row + x;
        const was = cells[i];
        const alive = n === 3 || (n === 2 && was) ? 1 : 0;
        next[i] = alive;
        if (alive !== was) this.flip(i);
        if (alive) {
          population++;
          this.include(x, y);
          ages[i] = was ? Math.min(ages[i] + 1, 255) : 0;
        }
      }
    }

    this.cells = next;
    this.next = cells;
    for (let y = y0; y <= y1; y++) cells.fill(0, y * width + x0, y * width + x1 + 1);

    this.generation++;
    this.population = population;
    if (!wrap) this.releaseEscaped();
    this.detectRepeat();
    return this.state;
  }

  /** Removes whole figures that touch the edge, so gliders leave without crashing into it. */
  private releaseEscaped(): void {
    const { width, height, cells } = this;
    if (!this.population || !(this.outside(this.minX, this.minY) || this.outside(this.maxX, this.maxY))) return;

    const stack: number[] = [];
    const remove = (x: number, y: number) => {
      const i = y * width + x;
      if (!cells[i]) return;
      cells[i] = 0;
      this.flip(i);
      this.population--;
      stack.push(x, y);
    };

    for (let y = this.minY; y <= this.maxY; y++) {
      for (let x = this.minX; x <= this.maxX; x++) {
        if (this.outside(x, y)) remove(x, y);
      }
    }
    this.escaped = true;
    // Spaceships are not always in one piece, so a gap of one cell still counts as connected.
    while (stack.length) {
      const cy = stack.pop()!;
      const cx = stack.pop()!;
      for (let y = Math.max(0, cy - 2); y <= Math.min(height - 1, cy + 2); y++) {
        for (let x = Math.max(0, cx - 2); x <= Math.min(width - 1, cx + 2); x++) remove(x, y);
      }
    }
    this.shrink();
  }

  private outside(x: number, y: number): boolean {
    return x < EDGE || y < EDGE || x >= this.width - EDGE || y >= this.height - EDGE;
  }

  private shrink(): void {
    const { minX, minY, maxX, maxY, width, height } = this;
    this.minX = width;
    this.minY = height;
    this.maxX = -1;
    this.maxY = -1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) if (this.cells[y * width + x]) this.include(x, y);
    }
  }

  private detectRepeat(): void {
    if (!this.population) {
      this.state = 'extinct';
      this.period = 0;
      return;
    }
    const key = this.key();
    const before = this.seen.get(key);
    this.period = before === undefined ? 0 : this.generation - before;
    this.state = before === undefined ? 'running' : this.period === 1 ? 'stable' : 'oscillating';
    this.seen.delete(key); // re-insert, so the oldest generation is always first
    this.seen.set(key, this.generation);
    if (this.seen.size > MAX_HISTORY) this.seen.delete(this.seen.keys().next().value!);
  }

  private include(x: number, y: number): void {
    if (x < this.minX) this.minX = x;
    if (x > this.maxX) this.maxX = x;
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
  }

  private flip(i: number): void {
    this.hashA ^= this.keysA[i];
    this.hashB ^= this.keysB[i];
  }

  /** The two hashes packed into the 53 bits a number holds exactly. */
  private key(): number {
    return (this.hashA >>> 0) * 2 ** 21 + (this.hashB >>> 11);
  }
}

/** Small seeded generator (mulberry32): the same seed gives the same field everywhere. */
export function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
