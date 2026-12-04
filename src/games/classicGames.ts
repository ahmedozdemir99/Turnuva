import type { Action, Difficulty, Outcome, Player } from './boardGames.ts';

export const classicTitles = { nim: 'Nim', reversi: 'Reversi', 'uc-tas': 'Üç Taş', 'nokta-kutu': 'Nokta ve Kutu' } as const;
export type ClassicGame = keyof typeof classicTitles;
type Base = { turn: Player; outcome: Outcome };
type NimState = Base & { kind: 'nim'; piles: number[] };
type ReversiState = Base & { kind: 'reversi'; discs: number[]; passed: Player | null };
type ThreeState = Base & { kind: 'uc-tas'; stones: number[]; placed: number };
type BoxesState = Base & { kind: 'nokta-kutu'; edges: number[]; boxes: number[] };
export type ClassicState = NimState | ReversiState | ThreeState | BoxesState;

export function isClassic(game: string): game is ClassicGame { return Object.hasOwn(classicTitles, game); }
const other = (player: Player): Player => player === 0 ? 1 : 0;
const winner = (first: number, second: number): Outcome => first === second ? 'draw' : first > second ? 0 : 1;
const opposite = (piece: number) => piece === 1 ? 2 : 1;

function initial(kind: ClassicGame): ClassicState {
  const base: Base = { turn: 0, outcome: null };
  switch (kind) {
    case 'nim': return { ...base, kind, piles: [3, 5, 7] };
    case 'uc-tas': return { ...base, kind, stones: Array(9).fill(0), placed: 0 };
    case 'nokta-kutu': return { ...base, kind, edges: Array(24).fill(0), boxes: Array(9).fill(0) };
    case 'reversi': {
      const discs = Array<number>(64).fill(0);
      discs[28] = discs[35] = 1;
      discs[27] = discs[36] = 2;
      return { ...base, kind, discs, passed: null };
    }
  }
}

const squareLines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const adjacentThree = squareLines.reduce<number[][]>((neighbors, line) => {
  for (let i = 0; i < 2; i++) {
    neighbors[line[i]].push(line[i + 1]);
    neighbors[line[i + 1]].push(line[i]);
  }
  return neighbors;
}, Array.from({ length: 9 }, () => []));
const directions = [-1, 0, 1].flatMap(row => [-1, 0, 1].flatMap(col => row || col ? [[row, col]] : []));
const reversiRays = Array.from({ length: 64 }, (_, index) => directions.map(([dr, dc]) => {
  const ray: number[] = [];
  let r = Math.floor(index / 8) + dr, c = index % 8 + dc;
  while (r >= 0 && r < 8 && c >= 0 && c < 8) { ray.push(r * 8 + c); r += dr; c += dc; }
  return ray;
}));

function flips(discs: number[], tile: number, piece: number, stopEarly = false): number[] {
  if (discs[tile] !== 0 || !reversiRays[tile]) return [];
  const captures: number[] = [];
  for (const ray of reversiRays[tile]) {
    let count = 0;
    while (count < ray.length && discs[ray[count]] === opposite(piece)) count++;
    if (!count || discs[ray[count]] !== piece) continue;
    if (stopEarly) return [ray[0]];
    captures.push(...ray.slice(0, count));
  }
  return captures;
}

const canFlip = (discs: number[], turn: Player, tile: number) => flips(discs, tile, turn + 1, true).length > 0;
export const boxEdges = Array.from({ length: 9 }, (_, cell) => {
  const row = Math.floor(cell / 3), col = cell % 3;
  return [row * 3 + col, (row + 1) * 3 + col, 12 + row * 4 + col, 13 + row * 4 + col];
});
const count = (values: number[], piece: number) => values.filter(value => value === piece).length;

export function classicActions(state: ClassicState): Action[] {
  if (state.outcome !== null) return [];
  switch (state.kind) {
    case 'nim': return state.piles.flatMap((size, pile) => Array.from({ length: size }, (_, index) => pile * 8 + index + 1));
    case 'reversi': return state.discs.flatMap((_, tile) => canFlip(state.discs, state.turn, tile) ? [tile] : []);
    case 'nokta-kutu': return state.edges.flatMap((value, index) => value ? [] : [index]);
    case 'uc-tas': return state.placed < 6
      ? state.stones.flatMap((value, index) => value ? [] : [index])
      : state.stones.flatMap((value, index) => value === state.turn + 1 ? adjacentThree[index]
          .filter(tile => !state.stones[tile]).map(tile => `${index}:${tile}`) : []);
  }
}

function advance(state: ClassicState, action: Action): ClassicState {
  const turn = other(state.turn), piece = state.turn + 1;
  switch (state.kind) {
    case 'nim': {
      const piles = state.piles.slice();
      piles[Math.floor(Number(action) / 8)] -= Number(action) % 8;
      return { ...state, piles, turn, outcome: piles.some(Boolean) ? null : state.turn };
    }
    case 'reversi': {
      const tile = Number(action);
      const discs = state.discs.slice();
      for (const changed of flips(discs, tile, piece)) discs[changed] = piece;
      discs[tile] = piece;
      if (discs.some((_, i) => canFlip(discs, turn, i))) return { ...state, discs, turn, passed: null };
      if (discs.some((_, i) => canFlip(discs, state.turn, i))) return { ...state, discs, passed: turn };
      return { ...state, discs, turn, passed: null, outcome: winner(count(discs, 1), count(discs, 2)) };
    }
    case 'uc-tas': {
      const stones = state.stones.slice();
      const [from, to] = String(action).split(':').map(Number);
      stones[to ?? from] = piece;
      if (to !== undefined) stones[from] = 0;
      const placed = state.placed + Number(to === undefined);
      const next = { ...state, stones, placed, turn };
      if (squareLines.some(line => line.every(index => stones[index] === piece))) next.outcome = state.turn;
      else if (!classicActions(next).length) next.outcome = 'draw';
      return next;
    }
    case 'nokta-kutu': {
      const edges = state.edges.slice();
      edges[Number(action)] = piece;
      let gained = 0;
      const boxes = state.boxes.map((owner, index) => {
        if (owner || !boxEdges[index].every(edge => edges[edge])) return owner;
        gained++;
        return piece;
      });
      return { ...state, edges, boxes, turn: gained ? state.turn : turn,
        outcome: boxes.every(Boolean) ? winner(count(boxes, 1), count(boxes, 2)) : null };
    }
  }
}

export function classicPosition(game: ClassicGame, history: Action[]): ClassicState {
  let state = initial(game);
  const seen = new Map<string, number>();
  for (const move of history) {
    state = advance(state, move);
    if (state.kind === 'uc-tas' && state.placed === 6 && state.outcome === null) {
      const key = `${state.turn}:${state.stones.join('')}`;
      const repetitions = (seen.get(key) ?? 0) + 1;
      seen.set(key, repetitions);
      if (repetitions === 3) state.outcome = 'draw';
    }
  }
  return state;
}

function rate(state: ClassicState, side: Player): number {
  if (state.outcome !== null) return state.outcome === 'draw' ? 0 : state.outcome === side ? 10_000 : -10_000;
  const piece = side + 1, rival = opposite(piece);
  switch (state.kind) {
    case 'nim': return state.piles.reduce((xor, pile) => xor ^ pile, 0) !== 0
      ? (state.turn === side ? 1 : -1) : (state.turn === side ? -1 : 1);
    case 'reversi': {
      const corner = [0, 7, 56, 63].reduce((score, i) => score + (state.discs[i] === piece ? 1 : state.discs[i] === rival ? -1 : 0), 0);
      const options = state.discs.reduce((score, _, i) => score + Number(canFlip(state.discs, side, i)) - Number(canFlip(state.discs, other(side), i)), 0);
      const fullness = count(state.discs, 0);
      return corner * 24 + options * (fullness > 18 ? 3 : 1)
        + (count(state.discs, piece) - count(state.discs, rival)) * (fullness > 18 ? .15 : 2);
    }
    case 'uc-tas': {
      const lines = (player: number) => squareLines.filter(line => line.filter(i => state.stones[i] === player).length === 2 &&
        line.some(i => !state.stones[i])).length;
      return (lines(piece) - lines(rival)) * 8 + (state.stones[4] === piece ? 2 : state.stones[4] === rival ? -2 : 0);
    }
    case 'nokta-kutu': {
      const exposed = boxEdges.filter((edges, i) => !state.boxes[i] && edges.filter(edge => state.edges[edge]).length === 3).length;
      return (count(state.boxes, piece) - count(state.boxes, rival)) * 16 + (state.turn === side ? exposed : -exposed) * 5;
    }
  }
}

export function classicComputer(state: ClassicState, difficulty: Difficulty, timeLimit = 120): Action | undefined {
  const actions = classicActions(state);
  if (!actions.length || difficulty === 'easy') return actions[Math.floor(Math.random() * actions.length)];
  if (state.kind === 'nim') {
    const winning = actions.filter(action => rate(advance(state, action), state.turn) > 0);
    if (winning.length && (difficulty === 'hard' || Math.random() < .65)) return winning[Math.floor(Math.random() * winning.length)];
    return actions[Math.floor(Math.random() * actions.length)];
  }
  const side = state.turn;
  const start = Date.now();
  const deadline = start + timeLimit;
  function search(position: ClassicState, depth: number, alpha: number, beta: number): number {
    if (!depth || position.outcome !== null || Date.now() >= deadline) return rate(position, side);
    const maximizing = position.turn === side;
    let best = maximizing ? -Infinity : Infinity;
    for (const move of classicActions(position)) {
      const value = search(advance(position, move), depth - 1, alpha, beta);
      if (maximizing) { best = Math.max(best, value); alpha = Math.max(alpha, best); }
      else { best = Math.min(best, value); beta = Math.min(beta, best); }
      if (alpha >= beta || Date.now() >= deadline) break;
    }
    return Number.isFinite(best) ? best : rate(position, side);
  }
  const ordered = actions.map(action => ({ action, position: advance(state, action) }))
    .map(item => ({ ...item, rating: rate(item.position, side) })).sort((a, b) => b.rating - a.rating);
  if (difficulty === 'normal' || Date.now() >= deadline) return ordered[0].action;
  let best = -Infinity, chosen = ordered[0].action;
  for (const { action, position } of ordered) {
    const value = search(position, state.kind === 'reversi' ? 2 : 3, best, Infinity);
    if (Date.now() >= deadline) break;
    if (value > best) { best = value; chosen = action; }
  }
  return chosen;
}
