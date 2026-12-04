import { Chess } from 'chess.js';
import { searchChess } from './chess/chessComputer';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  boardActions, boardPosition, chessOutcome, chessPosition, computerAction, validTurn,
  type Action, type Difficulty,
} from './boardGames';
import { newPuzzle, normalizeAnswer, validCell } from './puzzles';

test('chess enforces turns, recognizes mate, and preserves repeated positions', () => {
  assert.equal(validTurn('chess', [], 0, 'e2e4'), true);
  assert.equal(validTurn('chess', [], 1, 'e2e4'), false);
  assert.equal(validTurn('chess', [], 0, 'e2e5'), false);
  assert.equal(chessOutcome(chessPosition(['f2f3', 'e7e5', 'g2g4', 'd8h4'])), 1);
  const repetition = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.equal(chessOutcome(chessPosition([...repetition, ...repetition])), 'draw');
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    const move = computerAction('chess', ['d2d4'], difficulty);
    assert.equal(validTurn('chess', ['d2d4'], 1, move), true);
  }
});

test('chess difficulty increases search depth and avoids a poisoned capture', () => {
  const fen = '4k3/3r4/8/8/8/8/3p4/3Q2K1 w - - 0 1';
  const position = new Chess(fen);
  assert.equal(position.move('Qxd2').san, 'Qxd2');
  assert.equal(position.move('Rxd2').captured, 'q');
  position.undo();
  position.undo();

  const easy = searchChess(position, 'easy', 1500, () => 0.5);
  const normal = searchChess(position, 'normal', 1500);
  const hard = searchChess(position, 'hard', 2400);
  assert.equal(easy.depth, 1);
  assert.ok(normal.depth >= 2);
  assert.ok(hard.depth >= normal.depth);
  assert.ok(hard.nodes > easy.nodes);
  assert.notEqual(normal.move, 'd1d2');
  assert.notEqual(hard.move, 'd1d2');
  assert.equal(position.fen(), fen);
});

test('Mangala keeps 48 stones and supports another move after reaching the treasury', () => {
  assert.equal(boardPosition('mangala', [3]).turn, 0);
  assert.equal(boardPosition('mangala', [3]).cells[6], 1);
  const history: Action[] = [];
  for (let i = 0; i < 200; i++) {
    const state = boardPosition('mangala', history);
    assert.equal(state.cells.reduce((sum, n) => sum + n, 0), 48);
    if (state.outcome !== null) return;
    const next = computerAction('mangala', history, 'normal');
    assert.equal(validTurn('mangala', history, state.turn, next), true);
    history.push(next!);
  }
  assert.fail('Mangala game did not finish');
});

test('original row-shift and path games move only legal actions', () => {
  const shifted = boardPosition('orbit', [6, 14]);
  assert.equal(shifted.cells[0], 1);
  assert.equal(shifted.cells[20], 2);
  assert.equal(validTurn('orbit', [6], 1, 0), false);
  let state = boardPosition('path', []);
  assert.equal(boardActions('path', state).includes(38), true);
  assert.equal(boardActions('path', state).includes(45), false);
  assert.equal(boardActions('path', state).includes(49 + 3), false);
  state = boardPosition('path', [49 + 17]);
  assert.equal(state.cells[17], 1);
  assert.deepEqual(state.walls, [5, 6]);
  assert.equal(validTurn('path', [49 + 17], 1, 49 + 17), false);
});

test('all generated puzzle types offer playable grids and valid answers', () => {
  const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];
  for (const kind of ['sudoku', 'kendoku', 'apartman'] as const) {
    for (const difficulty of difficulties) {
      const puzzle = newPuzzle(kind, difficulty);
      assert.ok(puzzle.givens.filter((n) => n === 0).length >= 5, `${kind} ${difficulty}`);
      assert.ok(puzzle.solution.every((value, i) => !puzzle.givens[i] || value === puzzle.givens[i]));
      assert.ok(puzzle.solution.every((_, i) => validCell(puzzle, puzzle.solution, i)), `${kind} ${difficulty}`);
    }
  }
  assert.equal(normalizeAnswer('  BALIK  '), 'balık');
  assert.equal(normalizeAnswer('Ay Çiçeği'), 'ayçiçeği');
});

test('online rooms authorize two players and reject simultaneous stale moves', async () => {
  const { default: gateway, GameRoom } = await import('../../worker/gameRooms');
  const rooms = new Map<string, InstanceType<typeof GameRoom>>();
  const env = {
    GAME_ROOMS: {
      getByName(code: string) {
        if (!rooms.has(code)) {
          const values = new Map<string, unknown>();
          const operations = {
            async get<T>(key: string) { return structuredClone(values.get(key)) as T | undefined; },
            async put<T>(key: string, value: T) { values.set(key, structuredClone(value)); },
            async setAlarm(time: number) { assert.ok(time > Date.now()); },
          };
          let pending = Promise.resolve();
          rooms.set(code, new GameRoom({
            storage: {
              ...operations,
              async transaction<T>(callback: (storage: typeof operations) => Promise<T>) {
                const result = pending.then(() => callback(operations));
                pending = result.then(() => {}, () => {});
                return result;
              },
              async deleteAll() { values.clear(); },
            },
          }));
        }
        return rooms.get(code)!;
      },
    },
    ASSETS: { async fetch() { return new Response('<h1>ZekaLig</h1>'); } },
  };
  const call = (path: string, body?: object, token?: string) => gateway.fetch(new Request('https://zekalig.example/api/game-rooms' + path, {
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
    headers: token ? { Authorization: 'Bearer ' + token } : undefined,
  }), env);
  const opened = await call('', { game: 'chess' });
  assert.equal(opened.status, 201);
  const first = await opened.json();
  const path = '/' + first.room.code;
  assert.equal((await call(path)).status, 403);
  assert.equal((await call(path + '/move', { revision: 0, move: 'e2e4' }, first.token)).status, 409);
  const second = await (await call(path + '/join', {})).json();
  assert.equal(second.side, 1);
  assert.equal((await call(path + '/join', {})).status, 409);
  assert.equal((await call(path + '/move', { revision: 0, move: 'e7e5' }, second.token)).status, 400);
  const moves = await Promise.all([
    call(path + '/move', { revision: 0, move: 'e2e4' }, first.token),
    call(path + '/move', { revision: 0, move: 'd2d4' }, first.token),
  ]);
  assert.deepEqual(moves.map((response) => response.status).sort(), [200, 409]);
  const state = await (await call(path, undefined, second.token)).json();
  assert.ok(state.room.ready);
  assert.equal(state.room.moves.length, 1);
  assert.equal('tokens' in state.room, false);
});
