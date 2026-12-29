import type { Cell } from './life.ts';

export interface Pattern {
  id: string;
  name: string;
  note: string;
  rows: readonly string[];
  /** Cells to fit on screen, so there is room for what grows out of the pattern. */
  view: readonly [width: number, height: number];
  /** Spaceships start on a wrapped field; on an open one they would leave at once. */
  wrap?: boolean;
}

// The same figures as in the Windows version (src/GameOfLife/Pattern.cs).
export const PATTERNS: readonly Pattern[] = [
  {
    id: 'gosper-glider-gun',
    name: 'Gosper glider gun',
    note: 'Fires a new glider every 30 generations.',
    view: [50, 40],
    rows: [
      '........................O...........',
      '......................O.O...........',
      '............OO......OO............OO',
      '...........O...O....OO............OO',
      'OO........O.....O...OO..............',
      'OO........O...O.OO....O.O...........',
      '..........O.....O.......O...........',
      '...........O...O....................',
      '............OO......................',
    ],
  },
  {
    id: 'glider',
    name: 'Glider',
    note: 'Moves one cell diagonally every 4 generations.',
    view: [120, 80],
    wrap: true,
    rows: ['.O.', '..O', 'OOO'],
  },
  {
    id: 'lightweight-spaceship',
    name: 'Lightweight spaceship',
    note: 'Moves two cells sideways every 4 generations.',
    view: [120, 80],
    wrap: true,
    rows: ['.O..O', 'O....', 'O...O', 'OOOO.'],
  },
  {
    id: 'blinker',
    name: 'Blinker',
    note: 'Three cells that flip back and forth.',
    view: [21, 15],
    rows: ['OOO'],
  },
  {
    id: 'pulsar',
    name: 'Pulsar',
    note: 'Returns to its shape every 3 generations.',
    view: [29, 23],
    rows: [
      '..OOO...OOO..',
      '.............',
      'O....O.O....O',
      'O....O.O....O',
      'O....O.O....O',
      '..OOO...OOO..',
      '.............',
      '..OOO...OOO..',
      'O....O.O....O',
      'O....O.O....O',
      'O....O.O....O',
      '.............',
      '..OOO...OOO..',
    ],
  },
  {
    id: 'pentadecathlon',
    name: 'Pentadecathlon',
    note: 'Returns to its shape every 15 generations.',
    view: [29, 23],
    rows: ['..O....O..', 'OO.OOOO.OO', '..O....O..'],
  },
  {
    id: 'r-pentomino',
    name: 'R-pentomino',
    note: 'Five cells that take 1,103 generations to calm down.',
    view: [90, 90],
    rows: ['.OO', 'OO.', '.O.'],
  },
  {
    id: 'acorn',
    name: 'Acorn',
    note: 'Seven cells that keep growing for 5,206 generations.',
    view: [120, 100],
    rows: ['.O.....', '...O...', 'OO..OOO'],
  },
  {
    id: 'diehard',
    name: 'Diehard',
    note: 'Dies out completely after exactly 130 generations.',
    view: [50, 40],
    rows: ['......O.', 'OO......', '.O...OOO'],
  },
];

export function parseRows(rows: readonly string[]): Cell[] {
  return rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === 'O' ? [[x, y] as const] : [])));
}
