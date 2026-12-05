import { Chess, type Square } from 'chess.js';
import { searchChess } from './chess/chessComputer.ts';
import { isTraditional, traditionalActions, traditionalComputer, traditionalPosition, type TraditionalGame } from './traditionalGames.ts';

import { classicActions, classicComputer, classicPosition, classicTitles, isClassic, type ClassicGame } from './classicGames.ts';

type GridGame = 'mangala' | 'orbit' | 'path';
export type MangalaStones = 4 | 6;
export const mangalaStartingStones = 4;
export type BoardGame = 'chess' | GridGame | TraditionalGame | ClassicGame;
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Player = 0 | 1;
export type Outcome = Player | 'draw' | null;
export type Action = string | number;

export interface BoardState {
  cells: number[];
  turn: Player;
  outcome: Outcome;
  pawns: [number, number];
  walls: [number, number];
}

export const boardTitles: Record<BoardGame, string> = {
  chess: 'Satranç', mangala: 'Mangala', orbit: 'Döner Sıra', path: 'Yol Yarışı',
  dama: 'Türk Daması', 'dokuz-tas': 'Dokuz Taş', ...classicTitles,
};

export function isBoardGame(value: unknown): value is BoardGame {
  return typeof value === 'string' && Object.hasOwn(boardTitles, value);
}

export function chessPosition(history: Action[]) {
  const game = new Chess();
  for (const action of history) {
    const move = String(action);
    game.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
  }
  return game;
}

export function chessOutcome(game: Chess): Outcome {
  if (game.isCheckmate()) return game.turn() === 'w' ? 1 : 0;
  return game.isDraw() ? 'draw' : null;
}

export function chessActions(game: Chess, square?: Square): string[] {
  if (game.isGameOver()) return [];
  return game.moves({ verbose: true, square }).map(({ from, to, promotion }) => from + to + (promotion ?? ''));
}

function initialBoard(game: GridGame, stones: MangalaStones): BoardState {
  return {
    cells: game === 'mangala' ? Array.from({ length: 14 }, (_, i) => i % 7 === 6 ? 0 : stones) : Array(49).fill(0),
    turn: 0, outcome: null, pawns: [45, 3], walls: [6, 6],
  };
}

const opponent = (player: Player): Player => player === 0 ? 1 : 0;

function pits(player: Player) {
  return player === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
}

function advanceMangala(state: BoardState, action: number) {
  const { cells, turn } = state;
  const other = opponent(turn);
  const house = turn === 0 ? 6 : 13;
  const otherHouse = other === 0 ? 6 : 13;
  let stones = cells[action];
  cells[action] = 0;
  let cursor = stones === 1 ? action : (action + 13) % 14;
  while (stones > 0) {
    cursor = (cursor + 1) % 14;
    if (cursor === otherHouse) continue;
    cells[cursor]++;
    stones--;
  }
  if (pits(other).includes(cursor) && cells[cursor] % 2 === 0) {
    cells[house] += cells[cursor];
    cells[cursor] = 0;
  } else if (pits(turn).includes(cursor) && cells[cursor] === 1 && cells[12 - cursor] > 0) {
    cells[house] += 1 + cells[12 - cursor];
    cells[12 - cursor] = cells[cursor] = 0;
  }
  const emptied = ([turn, other] as const).find((player) => pits(player).every((i) => cells[i] === 0));
  if (emptied !== undefined) {
    const treasury = emptied === 0 ? 6 : 13;
    for (const i of pits(opponent(emptied))) {
      cells[treasury] += cells[i];
      cells[i] = 0;
    }
    state.outcome = cells[6] === cells[13] ? 'draw' : cells[6] > cells[13] ? 0 : 1;
  }
  if (cursor !== house) state.turn = other;
}

function adjacent(cell: number) {
  const col = cell % 7;
  return [cell >= 7 ? cell - 7 : -1, cell < 42 ? cell + 7 : -1,
    col > 0 ? cell - 1 : -1, col < 6 ? cell + 1 : -1].filter((i) => i >= 0);
}

function distance(cells: number[], start: number, player: Player) {
  const target = player === 0 ? 0 : 6;
  const queue = [start];
  const distances = new Map([[start, 0]]);
  for (const cell of queue) {
    const moves = distances.get(cell)!;
    if (Math.floor(cell / 7) === target) return moves;
    for (const next of adjacent(cell)) {
      if (cells[next] || distances.has(next)) continue;
      queue.push(next);
      distances.set(next, moves + 1);
    }
  }
  return Infinity;
}

function five(cells: number[], side: number) {
  return cells.some((cell, i) => {
    if (cell !== side) return false;
    const row = Math.floor(i / 7);
    const col = i % 7;
    return [[0, 1], [1, 0], [1, 1], [1, -1]].some(([dr, dc]) => {
      const r = row + dr * 4;
      const c = col + dc * 4;
      if (r >= 7 || c < 0 || c >= 7) return false;
      return [1, 2, 3, 4].every((step) => cells[(row + step * dr) * 7 + col + step * dc] === side);
    });
  });
}

export function boardActions(game: GridGame, state: BoardState): number[] {
  if (state.outcome !== null) return [];
  const { cells, turn, pawns, walls } = state;
  if (game === 'mangala') return pits(turn).filter((i) => cells[i] > 0);
  if (game === 'orbit') return cells.flatMap((value, i) => value === 0 ? [i] : []);
  const near = adjacent(pawns[turn]);
  const rival = pawns[opponent(turn)];
  const steps = near.filter((i) => !cells[i] && i !== rival);
  if (near.includes(rival)) {
    const beyond = adjacent(rival).filter((i) => !cells[i] && i !== pawns[turn]);
    const straight = rival + (rival - pawns[turn]);
    if (beyond.includes(straight)) steps.push(straight);
    else steps.push(...beyond);
  }
  if (!walls[turn]) return steps;
  return steps.concat(cells.flatMap((value, i) => {
    if (value || pawns.includes(i)) return [];
    const blocked = cells.slice();
    blocked[i] = 1;
    return Number.isFinite(distance(blocked, pawns[0], 0)) && Number.isFinite(distance(blocked, pawns[1], 1)) ? [49 + i] : [];
  }));
}

function advanceBoard(game: GridGame, previous: BoardState, action: number): BoardState {
  const state = { ...previous, cells: previous.cells.slice(),
    pawns: [...previous.pawns] as [number, number], walls: [...previous.walls] as [number, number] };
  const { cells, turn, pawns, walls } = state;
  if (game === 'mangala') {
    advanceMangala(state, action);
    return state;
  }
  if (game === 'orbit') {
    cells[action] = turn + 1;
    const rowStart = action - action % 7;
    const row = cells.slice(rowStart, rowStart + 7);
    if (turn === 0) row.unshift(row.pop()!);
    else row.push(row.shift()!);
    cells.splice(rowStart, 7, ...row);
    const wins = [five(cells, 1), five(cells, 2)];
    if (wins[0] && wins[1]) state.outcome = 'draw';
    else if (wins[0] || wins[1]) state.outcome = wins[0] ? 0 : 1;
    else if (cells.every(Boolean)) state.outcome = 'draw';
  } else if (action >= 49) {
    cells[action - 49] = 1;
    walls[turn]--;
  } else {
    pawns[turn] = action;
    if (Math.floor(action / 7) === (turn === 0 ? 0 : 6)) state.outcome = turn;
  }
  state.turn = opponent(turn);
  if (state.outcome === null && boardActions(game, state).length === 0) state.outcome = turn;
  return state;
}

export function boardPosition(game: GridGame, history: Action[], stones: MangalaStones = mangalaStartingStones) {
  return history.reduce<BoardState>((state, action) => advanceBoard(game, state, Number(action)), initialBoard(game, stones));
}

export function gamePosition(game: BoardGame, history: Action[], mangalaStones?: MangalaStones) {
  if (game === 'chess') return chessPosition(history);
  if (isClassic(game)) return classicPosition(game, history);
  if (isTraditional(game)) return traditionalPosition(game, history);
  return boardPosition(game, history, mangalaStones);
}

export function validTurn(game: BoardGame, history: Action[], player: Player, action: unknown, mangalaStones?: MangalaStones) {
  if (game === 'chess') {
    const position = chessPosition(history);
    return player === (position.turn() === 'w' ? 0 : 1) &&
      typeof action === 'string' && chessActions(position).includes(action);
  }
  if (isTraditional(game)) {
    const position = traditionalPosition(game, history);
    return position.turn === player && traditionalActions(game, position).includes(action as Action);
  }
  if (isClassic(game)) {
    const state = classicPosition(game, history);
    return state.turn === player && classicActions(state).includes(action as Action);
  }
  const position = boardPosition(game, history, mangalaStones);
  return position.turn === player && typeof action === 'number' && boardActions(game, position).includes(action);
}

function scoreBoard(game: GridGame, state: BoardState, player: Player) {
  if (state.outcome !== null) return state.outcome === 'draw' ? 0 : state.outcome === player ? 10000 : -10000;
  if (game === 'mangala') return (state.cells[6] - state.cells[13]) * (player === 0 ? 1 : -1);
  if (game === 'path') return distance(state.cells, state.pawns[opponent(player)], opponent(player)) -
    distance(state.cells, state.pawns[player], player);
  return state.cells.reduce((score, cell, i) => {
    const density = adjacent(i).filter((next) => state.cells[next] === cell).length;
    return score + (cell === player + 1 ? density : cell ? -density : 0);
  }, 0);
}

const random = <T,>(items: T[]): T | undefined => items[Math.floor(Math.random() * items.length)];
export function computerAction(game: BoardGame, history: Action[], difficulty: Difficulty, timeLimit?: number): Action | undefined {
  if (game === 'chess') return searchChess(chessPosition(history), difficulty, timeLimit).move;

  if (isClassic(game)) return classicComputer(classicPosition(game, history), difficulty, timeLimit);
  if (isTraditional(game)) return traditionalComputer(game, traditionalPosition(game, history), difficulty);
  const state = boardPosition(game, history);
  const moves = boardActions(game, state);
  if (difficulty === 'easy') return random(moves);
  let best = -Infinity;
  let choice: number | undefined;
  for (const move of moves) {
    const next = advanceBoard(game, state, move);
    let score = scoreBoard(game, next, state.turn);
    if (difficulty === 'hard' && next.turn !== state.turn && next.outcome === null) {
      const replies = boardActions(game, next);
      if (replies.length) score = Math.min(...replies.map((reply) => scoreBoard(game, advanceBoard(game, next, reply), state.turn)));
    }
    if (score > best) { best = score; choice = move; }
  }
  return choice;
}
