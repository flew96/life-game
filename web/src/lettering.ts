import type { Cell } from './life.ts';

const GLYPH_WIDTH = 5;
export const TEXT_HEIGHT = 7;
export const MAX_TEXT = 20;

// 5x7 letters: seven rows of five bits, two hex digits each.
const GLYPHS: Record<string, string> = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e',
  E: '1f10101e10101f', F: '1f10101e101010', G: '0e11101711110f', H: '1111111f111111',
  I: '0e04040404040e', J: '0702020202120c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '11111915131111', O: '0e11111111110e', P: '1e11111e101010',
  Q: '0e11111115120d', R: '1e11111e141211', S: '0f10100e01011e', T: '1f040404040404',
  U: '1111111111110e', V: '11111111110a04', W: '1111111515150a', X: '11110a040a1111',
  Y: '1111110a040404', Z: '1f01020408101f',
  0: '0e11131519110e', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e',
  4: '02060a121f0202', 5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808',
  8: '0e11110e11110e', 9: '0e11110f01020c',
  '!': '04040404000004', '?': '0e110102040004', '.': '00000000000c0c', '-': '0000001f000000',
  '+': '0004041f040400',
  Б: '1f10101e11111e', Г: '1f101010101010', Д: '060a0a0a0a1f11', Ё: '0a001f101e101f',
  Ж: '15150e040e1515', З: '0e11010601110e', И: '11111315191111', Й: '0a041113151911',
  Л: '07090909090911', П: '1f111111111111', У: '1111110f01010e', Ф: '040e1515150e04',
  Ц: '12121212121f01', Ч: '1111110f010101', Ш: '1515151515151f', Щ: '15151515151f01',
  Ъ: '1808080e09090e', Ы: '11111119151519', Ь: '1010101e11111e', Э: '0e11010701110e',
  Ю: '1215151d151512', Я: '0f11110f050911',
};

// Cyrillic letters that look the same as Latin ones.
const LOOKALIKES: Record<string, string> = {
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X',
};

/** Upper-cases the text and drops characters that have no letter shape. */
export function cleanText(text: string): string {
  return [...text.toUpperCase()]
    .filter((c) => c === ' ' || Object.hasOwn(GLYPHS, c) || Object.hasOwn(LOOKALIKES, c))
    .join('')
    .replace(/ +/g, ' ')
    .slice(0, MAX_TEXT)
    .trim();
}

export function textWidth(text: string): number {
  return Math.max(0, text.length * (GLYPH_WIDTH + 1) - 1);
}

/** Cells that spell a text already passed through cleanText. */
export function textCells(text: string): Cell[] {
  const cells: Cell[] = [];
  [...text].forEach((char, index) => {
    const glyph = GLYPHS[LOOKALIKES[char] ?? char];
    if (!glyph) return;
    for (let y = 0; y < TEXT_HEIGHT; y++) {
      const bits = parseInt(glyph.slice(y * 2, y * 2 + 2), 16);
      for (let x = 0; x < GLYPH_WIDTH; x++) {
        if (bits & (1 << (GLYPH_WIDTH - 1 - x))) cells.push([index * (GLYPH_WIDTH + 1) + x, y]);
      }
    }
  });
  return cells;
}
