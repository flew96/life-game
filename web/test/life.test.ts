import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Life, createRandom, type Cell } from '../src/life.ts';
import { PATTERNS } from '../src/patterns.ts';
import { cleanText, textCells } from '../src/lettering.ts';
import { createLife, patternScene, sceneFromHash, sceneToHash, type Scene } from '../src/scene.ts';

function run(life: Life, generations: number): Life {
  for (let i = 0; i < generations; i++) life.step();
  return life;
}

function live(life: Life): string[] {
  const out: string[] = [];
  life.cells.forEach((c, i) => { if (c) out.push(`${i % life.width},${Math.floor(i / life.width)}`); });
  return out.sort();
}

/** Slow, obviously correct Life on an unbounded plane (or a torus), to check the engine against. */
function reference(cells: Iterable<Cell>, generations: number, torus?: [number, number]): string[] {
  let alive = new Set([...cells].map(([x, y]) => `${x},${y}`));
  for (let g = 0; g < generations; g++) {
    const counts = new Map<string, number>();
    for (const cell of alive) {
      const [x, y] = cell.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          let nx = x + dx, ny = y + dy;
          if (torus) { nx = (nx + torus[0]) % torus[0]; ny = (ny + torus[1]) % torus[1]; }
          counts.set(`${nx},${ny}`, (counts.get(`${nx},${ny}`) ?? 0) + 1);
        }
      }
    }
    alive = new Set([...counts].filter(([c, n]) => n === 3 || (n === 2 && alive.has(c))).map(([c]) => c));
  }
  return [...alive].sort();
}

function soup(seed: number, width: number, height: number, offset = 0): Cell[] {
  const random = createRandom(seed);
  const cells: Cell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (random() < 0.35) cells.push([x + offset, y + offset]);
  }
  return cells;
}

const pattern = (id: string, wrap?: boolean): Life => {
  const scene = patternScene(PATTERNS.find((p) => p.id === id)!);
  return createLife(wrap === undefined ? scene : { ...scene, wrap });
};

test('random fields match a simple reference on a torus', () => {
  for (const seed of [1, 2, 3]) {
    const cells = soup(seed, 24, 17);
    assert.deepEqual(live(run(new Life(24, 17, true, cells), 40)), reference(cells, 40, [24, 17]));
  }
});

test('random fields match a simple reference on an open field', () => {
  for (const seed of [4, 5, 6]) {
    const cells = soup(seed, 20, 20, 60);
    const life = run(new Life(140, 140, false, cells), 50);
    assert.equal(life.escaped, false);
    assert.deepEqual(live(life), reference(cells, 50));
  }
});

test('population is counted correctly', () => {
  const life = run(new Life(60, 40, true, soup(7, 60, 40)), 25);
  assert.equal(life.population, live(life).length);
});

test('oscillators report their period', () => {
  for (const [id, period] of [['blinker', 2], ['pulsar', 3], ['pentadecathlon', 15]] as const) {
    const life = run(pattern(id), 60);
    assert.equal(life.state, 'oscillating', id);
    assert.equal(life.period, period, id);
  }
});

test('a block is stable', () => {
  const life = run(new Life(10, 10, false, [[4, 4], [5, 4], [4, 5], [5, 5]]), 1);
  assert.equal(life.state, 'stable');
  assert.equal(life.period, 1);
});

test('spaceships cross a wrapped field and come back', () => {
  const glider = run(pattern('glider'), 960);
  assert.equal(glider.state, 'oscillating');
  assert.equal(glider.period, 960);
  assert.equal(run(pattern('lightweight-spaceship'), 240).period, 240);
});

test('spaceships leave an open field without a trace', () => {
  for (const id of ['glider', 'lightweight-spaceship']) {
    const life = run(pattern(id, false), 1100);
    assert.equal(life.population, 0, id);
    assert.equal(life.escaped, true, id);
    assert.equal(life.state, 'extinct', id);
  }
});

test('the gun keeps firing forever and its field repeats every 30 generations', () => {
  const life = run(pattern('gosper-glider-gun'), 5000);
  assert.equal(life.state, 'oscillating');
  assert.equal(life.period, 30);
});

test('diehard dies at generation 130, not earlier', () => {
  const life = run(pattern('diehard'), 129);
  assert.ok(life.population > 0);
  assert.equal(life.step(), 'extinct');
  assert.equal(life.escaped, false);
});

// 1,103 and 5,206 are the published ages; what is left then is the ash without the gliders.
for (const [id, age, ash] of [['r-pentomino', 1103, 116 - 6 * 5], ['acorn', 5206, 633 - 13 * 5]] as const) {
  test(`${id} calms down at generation ${age.toLocaleString('en')}`, () => {
    const life = run(pattern(id), age + 1100);
    assert.equal(life.population, ash);
    assert.equal(life.period, 2);
  });
}

test('text keeps only what can be spelled', () => {
  assert.equal(cleanText('  hello,   мир! '), 'HELLO МИР!');
  assert.equal(cleanText('漢字'), '');
  assert.equal(cleanText('x'.repeat(50)).length, 20);
  assert.equal(textCells('I').length, 3 + 5 + 3);
  assert.deepEqual(textCells('РОТ'), textCells('POT'));
});

test('links restore the same field', () => {
  const scenes: Scene[] = [
    ...PATTERNS.flatMap((p) => [true, false].map((wrap): Scene => ({ start: { kind: 'pattern', pattern: p }, wrap }))),
    { start: { kind: 'text', text: 'БАГРАТ + 96' }, wrap: true },
    { start: { kind: 'random', seed: 4294967295 }, wrap: false },
  ];
  for (const scene of scenes) assert.deepEqual(sceneFromHash(sceneToHash(scene)), scene);
});

test('broken links are ignored', () => {
  for (const hash of ['', '#', '#pattern=nope', '#seed=abc', '#seed=-1', '#text=', '#%E0%A4%A']) {
    assert.equal(sceneFromHash(hash), null, hash);
  }
});
