import type { Difficulty } from './boardGames';

export type PuzzleKind = 'sudoku' | 'kendoku' | 'apartman';
type Op = '+' | '×' | '−' | '÷' | '=';
export interface Cage { cells: number[]; op: Op; goal: number }
export interface Puzzle {
  kind: PuzzleKind;
  size: number;
  givens: number[];
  solution: number[];
  cages: Cage[];
  clues: number[][];
}

function shuffled<T>(items: T[]): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const next = Math.floor(Math.random() * (i + 1));
    [result[i], result[next]] = [result[next], result[i]];
  }
  return result;
}

const sequence = (size: number) => Array.from({ length: size }, (_, i) => i);
const levels: Record<Difficulty, number> = { easy: 0, normal: 1, hard: 2 };
const rowOf = (cells: number[], size: number, i: number) => cells.slice(i * size, (i + 1) * size);
const columnOf = (cells: number[], size: number, i: number) => sequence(size).map((row) => cells[row * size + i]);

function visible(line: number[]) {
  let max = 0;
  let count = 0;
  for (const n of line) {
    if (n > max) { max = n; count++; }
  }
  return count;
}

function cagePossible(cage: Cage, cells: number[]) {
  const values = cage.cells.map((cell) => cells[cell]).filter(Boolean);
  if (values.length === 0) return true;
  const complete = values.length === cage.cells.length;
  const [a, b] = values;
  switch (cage.op) {
    case '=': return a === cage.goal;
    case '−': return !complete || Math.abs(a - b) === cage.goal;
    case '÷': return !complete || Math.max(a, b) === cage.goal * Math.min(a, b);
    case '+': {
      const total = values.reduce((x, y) => x + y, 0);
      return complete ? total === cage.goal : total < cage.goal;
    }
    case '×': {
      const total = values.reduce((x, y) => x * y, 1);
      return complete ? total === cage.goal : cage.goal % total === 0;
    }
  }
}

export function validCell(puzzle: Puzzle, cells: number[], i: number): boolean {
  const { kind, size, cages, clues } = puzzle;
  if (!cells[i]) return true;
  const row = Math.floor(i / size);
  const col = i % size;
  const value = cells[i];
  const horizontal = rowOf(cells, size, row);
  const vertical = columnOf(cells, size, col);
  if (horizontal.indexOf(value) !== horizontal.lastIndexOf(value) ||
      vertical.indexOf(value) !== vertical.lastIndexOf(value)) return false;
  if (kind === 'sudoku') {
    const r0 = Math.floor(row / 3) * 3;
    const c0 = Math.floor(col / 3) * 3;
    return sequence(9).filter((n) => cells[(r0 + Math.floor(n / 3)) * size + c0 + n % 3] === value).length === 1;
  }
  if (kind === 'kendoku') {
    const cage = cages.find(({ cells }) => cells.includes(i));
    return !cage || cagePossible(cage, cells);
  }
  const checks: [number[], number, number][] = [
    [horizontal, clues[3][row], clues[1][row]], [vertical, clues[0][col], clues[2][col]],
  ];
  return checks.every(([line, start, end]) => line.includes(0) ||
    ((!start || visible(line) === start) && (!end || visible(line.slice().reverse()) === end)));
}

function solutions(puzzle: Puzzle, budget = 20000) {
  const state = puzzle.givens.slice();
  const numbers = sequence(puzzle.size).map((i) => i + 1);
  let nodes = 0;
  function solve(): number {
    if (++nodes > budget) return 2;
    let cell = -1;
    let candidates: number[] = [];
    for (let i = 0; i < state.length; i++) {
      if (state[i]) continue;
      const available = numbers.filter((n) => {
        state[i] = n;
        return validCell(puzzle, state, i);
      });
      state[i] = 0;
      if (!available.length) return 0;
      if (cell < 0 || available.length < candidates.length) {
        cell = i;
        candidates = available;
      }
      if (candidates.length === 1) break;
    }
    if (cell < 0) return 1;
    let count = 0;
    for (const n of candidates) {
      state[cell] = n;
      count += solve();
      if (count >= 2) break;
    }
    state[cell] = 0;
    return count;
  }
  return solve();
}

function makeCages(size: number, solution: number[], level: number): Cage[] {
  const available = new Set(sequence(size * size));
  const cages: Cage[] = [];
  for (const first of shuffled([...available])) {
    if (!available.delete(first)) continue;
    const col = first % size;
    const adjacent = [first - size, first + size, col ? first - 1 : -1, col < size - 1 ? first + 1 : -1];
    const neighbor = shuffled(adjacent).find((next) => available.has(next));
    if (neighbor === undefined) {
      cages.push({ cells: [first], op: '=', goal: solution[first] });
      continue;
    }
    available.delete(neighbor);
    const a = solution[first];
    const b = solution[neighbor];
    const options: { op: Op; goal: number }[] = [{ op: '+', goal: a + b }, { op: '−', goal: Math.abs(a - b) }];
    if (level > 0) {
      options.push({ op: '×', goal: a * b });
      if (Math.max(a, b) % Math.min(a, b) === 0) options.push({ op: '÷', goal: Math.max(a, b) / Math.min(a, b) });
    }
    cages.push({ cells: [first, neighbor].sort((x, y) => x - y), ...shuffled(options)[0] });
  }
  return cages;
}

export function newPuzzle(kind: PuzzleKind, difficulty: Difficulty): Puzzle {
  const level = levels[difficulty];
  const size = kind === 'sudoku' ? 9 : 4 + level;
  const indexes = sequence(size);
  const ordered = () => kind === 'sudoku'
    ? shuffled([0, 1, 2]).flatMap((group) => shuffled([0, 1, 2]).map((i) => group * 3 + i))
    : shuffled(indexes);
  const numbers = shuffled(indexes).map((i) => i + 1);
  const cols = ordered();
  const solution = ordered().flatMap((row) => cols.map((col) =>
    numbers[((kind === 'sudoku' ? (row % 3) * 3 + Math.floor(row / 3) : row) + col) % size]));
  const puzzle: Puzzle = { kind, size, solution, givens: solution.slice(), cages: [], clues: [] };
  if (kind === 'kendoku') puzzle.cages = makeCages(size, solution, level);
  if (kind === 'apartman') {
    const rows = indexes.map((i) => rowOf(solution, size, i));
    const columns = indexes.map((i) => columnOf(solution, size, i));
    puzzle.clues = [columns.map(visible), rows.map((line) => visible(line.slice().reverse())),
      columns.map((line) => visible(line.slice().reverse())), rows.map(visible)];
    if (level > 0) {
      for (const i of shuffled(sequence(size * 4)).slice(0, level * 2)) puzzle.clues[Math.floor(i / size)][i % size] = 0;
    }
  }

  const maxBlanks = kind === 'sudoku' ? [34, 43, 52][level] : [size * size, size * size - 2, size * size - 4][level];
  let removed = 0;
  for (const i of shuffled(sequence(size * size))) {
    if (removed >= maxBlanks) break;
    puzzle.givens[i] = 0;
    if (solutions(puzzle) === 1) removed++;
    else puzzle.givens[i] = solution[i];
  }
  return puzzle;
}

export const rebuses: Record<Difficulty, { clue: string; hint: string; answer: string }[]> = {
  easy: [
    { clue: '🌹 + ÜMSE', hint: 'Yüzünde hafif bir sevinç belirsin.', answer: 'gülümse' },
    { clue: '🍯 + IK', hint: 'Suda yaşar.', answer: 'balık' },
    { clue: '🐝 + TMA', hint: 'Bir şeyi zararlı maddelerden temizleme.', answer: 'arıtma' },
    { clue: '🌙 + NA', hint: 'Yansımanızı gösterir.', answer: 'ayna' },
    { clue: '🧂 + LUK', hint: 'Sofrada kullanılan küçük bir kap.', answer: 'tuzluk' },
  ],
  normal: [
    { clue: '🥄 + LIK', hint: 'Mutfakta kaşıkları bir arada tutar.', answer: 'kaşıklık' },
    { clue: '🍯 + MUMU', hint: 'Arıların petek yaparken kullandığı madde.', answer: 'balmumu' },
    { clue: '🐎 + KI', hint: 'Boyna sarılan kışlık giysi.', answer: 'atkı' },
    { clue: '🌧️ + LUK', hint: 'Islanmamak için giyilir.', answer: 'yağmurluk' },
    { clue: '🧊 + DOLABI', hint: 'Yiyecekleri soğuk tutar.', answer: 'buzdolabı' },
  ],
  hard: [
    { clue: '🖐️ + Dİ + VEN', hint: 'Kışın elleri sıcak tutar.', answer: 'eldiven' },
    { clue: '🐦 + KON + MAZ', hint: 'Yenilebilir yeşil bir sebze.', answer: 'kuşkonmaz' },
    { clue: '🌙 + ÇİÇEĞİ', hint: 'Çekirdeği yenir, yağı da çıkarılır.', answer: 'ayçiçeği' },
    { clue: '👁️ + BEBEĞİ', hint: 'Işığa göre büyüyüp küçülen açıklık.', answer: 'gözbebeği' },
    { clue: '🦶 + KABI', hint: 'Bir çift olarak giyilir.', answer: 'ayakkabı' },
  ],
};

export function normalizeAnswer(answer: string) {
  return answer.normalize('NFC').toLocaleLowerCase('tr-TR').replace(/[^\p{L}]/gu, '');
}
