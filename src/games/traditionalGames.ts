import type { Action, Difficulty, Outcome, Player } from './boardGames.ts';

export type TraditionalGame = 'dama' | 'dokuz-tas';

export interface TraditionalState {
  cells: number[];
  turn: Player;
  outcome: Outcome;
  reserves: [number, number];
  removal: boolean;
  forced: number | null;
  direction: number | null;
}

export const isTraditional = (game: string): game is TraditionalGame => game === 'dama' || game === 'dokuz-tas';
const opponent = (side: Player): Player => side === 0 ? 1 : 0;
const owner = (piece: number) => piece ? (piece - 1) % 2 : -1;
const indexes = (cells: number[], side: Player) => cells.flatMap((piece, i) => owner(piece) === side ? [i] : []);
const actionFor = (from: number, to: number) => `${from}:${to}`;

export const morrisPoints = [
  [0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2],
  [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4],
  [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6],
] as const;

export const mills = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17],
  [18, 19, 20], [21, 22, 23], [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7],
  [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
];
const neighbors = morrisPoints.map((_, i) => mills.flatMap((line) => {
  const index = line.indexOf(i);
  return index < 0 ? [] : [line[index - 1], line[index + 1]].filter((cell) => cell !== undefined);
}));

function inMill(cells: number[], i: number) {
  return cells[i] !== 0 && mills.some((line) => line.includes(i) && line.every((j) => cells[j] === cells[i]));
}

function initial(game: TraditionalGame): TraditionalState {
  const cells = game === 'dokuz-tas' ? Array(24).fill(0) : Array.from({ length: 64 }, (_, i) => {
    const row = Math.floor(i / 8);
    return row === 1 || row === 2 ? 2 : row === 5 || row === 6 ? 1 : 0;
  });
  return { cells, turn: 0, outcome: null, reserves: [9, 9], removal: false, forced: null, direction: null };
}

function morrisActions(state: TraditionalState): Action[] {
  const { cells, turn, reserves, removal } = state;
  if (removal) {
    const rivals = indexes(cells, opponent(turn));
    const exposed = rivals.filter((i) => !inMill(cells, i));
    return exposed.length ? exposed : rivals;
  }
  const empty = cells.flatMap((piece, i) => !piece ? [i] : []);
  if (reserves[turn]) return empty;
  const own = indexes(cells, turn);
  if (own.length < 3) return [];
  return own.flatMap((from) => (own.length === 3 ? empty : neighbors[from].filter((to) => !cells[to]))
    .map((to) => actionFor(from, to)));
}

interface Jump { to: number; taken: number; direction: number }

const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const oppositeDirections = [1, 0, 3, 2];

function ray(from: number, direction: number, distance: number) {
  const [dr, dc] = directions[direction];
  const row = Math.floor(from / 8) + dr * distance;
  const col = from % 8 + dc * distance;
  return row >= 0 && row < 8 && col >= 0 && col < 8 ? row * 8 + col : -1;
}

function allowedDirections(piece: number) {
  if (piece >= 3) return [0, 1, 2, 3];
  return [owner(piece) === 0 ? 0 : 1, 2, 3];
}

function jumps(cells: number[], from: number, previous: number | null): Jump[] {
  const piece = cells[from];
  return allowedDirections(piece).flatMap((direction) => {
    if (previous !== null && direction === oppositeDirections[previous]) return [];
    const moves: Jump[] = [];
    let taken = -1;
    for (let n = 1; n <= (piece >= 3 ? 7 : 2); n++) {
      const to = ray(from, direction, n);
      if (to < 0) break;
      if (cells[to]) {
        if (taken >= 0 || owner(cells[to]) === owner(piece)) break;
        taken = to;
      } else if (taken >= 0) {
        moves.push({ to, taken, direction });
      } else if (piece < 3) {
        break;
      }
    }
    return moves;
  });
}

function afterJump(cells: number[], from: number, jump: Jump) {
  const next = cells.slice();
  next[jump.to] = next[from];
  next[from] = next[jump.taken] = 0;
  return next;
}

function chainLength(cells: number[], from: number, jump: Jump): number {
  const next = afterJump(cells, from, jump);
  return 1 + Math.max(0, ...jumps(next, jump.to, jump.direction).map((later) => chainLength(next, jump.to, later)));
}

function damaActions(state: TraditionalState): Action[] {
  const { cells, turn, forced, direction } = state;
  const own = forced === null ? indexes(cells, turn) : [forced];
  const captures = own.flatMap((from) => jumps(cells, from, direction)
    .map((jump) => ({ action: actionFor(from, jump.to), score: chainLength(cells, from, jump) })));
  if (captures.length) {
    const most = Math.max(...captures.map(({ score }) => score));
    return captures.filter(({ score }) => score === most).map(({ action }) => action);
  }

  return own.flatMap((from) => allowedDirections(cells[from]).flatMap((direction) => {
    const moves: string[] = [];
    for (let n = 1; n <= (cells[from] >= 3 ? 7 : 1); n++) {
      const to = ray(from, direction, n);
      if (to < 0 || cells[to]) break;
      moves.push(actionFor(from, to));
    }
    return moves;
  }));
}

export function traditionalActions(game: TraditionalGame, state: TraditionalState): Action[] {
  return state.outcome !== null ? [] : game === 'dama' ? damaActions(state) : morrisActions(state);
}

function advance(game: TraditionalGame, previous: TraditionalState, action: Action): TraditionalState {
  const state: TraditionalState = { ...previous, cells: previous.cells.slice(), reserves: [...previous.reserves] };
  const { cells, turn } = state;
  const [from, to] = String(action).split(':').map(Number);
  if (game === 'dama') {
    const jump = jumps(cells, from, state.direction).find((candidate) => candidate.to === to);
    if (jump) {
      state.cells = afterJump(cells, from, jump);
      if (jumps(state.cells, to, jump.direction).length) {
        state.forced = to;
        state.direction = jump.direction;
        return state;
      }
    } else {
      cells[to] = cells[from];
      cells[from] = 0;
    }
    state.forced = state.direction = null;
    if (state.cells[to] < 3 && Math.floor(to / 8) === (turn === 0 ? 0 : 7)) {
      state.cells[to] += 2;
    }
  } else if (state.removal) {
    cells[from] = 0;
    state.removal = false;
  } else {
    const target = typeof action === 'number' ? from : to;
    cells[target] = turn + 1;
    if (typeof action === 'number') state.reserves[turn]--;
    else {
      cells[from] = 0;
    }
    if (inMill(cells, target) && indexes(cells, opponent(turn)).length) {
      state.removal = true;
      return state;
    }
  }

  state.turn = opponent(turn);
  if (game === 'dama' && indexes(state.cells, 0).length === 1 && indexes(state.cells, 1).length === 1) {
    const canCaptureNow = indexes(state.cells, state.turn).some((i) => jumps(state.cells, i, null).length > 0);
    if (!canCaptureNow) state.outcome = 'draw';
  }
  if (state.outcome === null && traditionalActions(game, state).length === 0) state.outcome = turn;
  return state;
}

function signature(state: TraditionalState) {
  return `${state.cells.join('')}/${state.turn}/${state.reserves.join(',')}`;
}

export function traditionalPosition(game: TraditionalGame, history: Action[]) {
  let state = initial(game);
  const positions = new Map([[signature(state), 1]]);
  for (const move of history) {
    state = advance(game, state, move);
    if (state.outcome !== null || state.removal || state.forced !== null) continue;
    const key = signature(state);
    const count = (positions.get(key) ?? 0) + 1;
    positions.set(key, count);
    if (count >= 3) state.outcome = 'draw';
  }
  return state;
}

function evaluation(game: TraditionalGame, state: TraditionalState, side: Player) {
  if (state.outcome !== null) return state.outcome === 'draw' ? 0 : state.outcome === side ? 5000 : -5000;
  if (game === 'dokuz-tas') {
    const formations = (player: Player) => mills.filter((line) => line.filter((i) => owner(state.cells[i]) === player).length === 2 &&
      line.some((i) => state.cells[i] === 0)).length;
    return 20 * (indexes(state.cells, side).length - indexes(state.cells, opponent(side)).length) +
      4 * (formations(side) - formations(opponent(side))) + (state.removal ? state.turn === side ? 16 : -16 : 0);
  }
  return state.cells.reduce((score, piece, i) => {
    if (!piece) return score;
    const rank = Math.floor(i / 8);
    const value = piece >= 3 ? 30 : 10 + (owner(piece) === 0 ? 7 - rank : rank) * .55;
    return score + (owner(piece) === side ? value : -value);
  }, 0);
}

export function traditionalComputer(game: TraditionalGame, state: TraditionalState, difficulty: Difficulty) {
  const actions = traditionalActions(game, state);
  if (difficulty === 'easy') return actions[Math.floor(Math.random() * actions.length)];
  let best = -Infinity;
  let chosen: Action | undefined;
  for (const action of actions) {
    const next = advance(game, state, action);
    let score = evaluation(game, next, state.turn);
    if (difficulty === 'hard' && next.outcome === null) {
      const replies = traditionalActions(game, next);
      const values = replies.map((reply) => evaluation(game, advance(game, next, reply), state.turn));
      if (values.length) score = next.turn === state.turn ? Math.max(...values) : Math.min(...values);
    }
    if (score > best) { best = score; chosen = action; }
  }
  return chosen;
}
