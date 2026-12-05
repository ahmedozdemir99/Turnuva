import { Chess } from 'chess.js';
import { lessonPosition, lessons } from './chess/chessLessons';
import { chessLessonVideos } from './chess/chessLessonVideos';
import { searchChess } from './chess/chessComputer';
import { analyzeChessMatch, detectChessOpening, detectMoveTactics } from './chess/chessAnalysis';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  boardActions, boardPosition, chessOutcome, chessPosition, computerAction, validTurn,
  type Action, type Difficulty,
} from './boardGames';
import { classicActions, classicPosition } from './classicGames';
import { newPuzzle, validCell } from './puzzles';
import { matchesRebusAnswer, normalizeAnswer, rebusSource, rebuses } from './rebuses';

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

test('Mangala starts with four stones per pit (48 total) and supports another move after reaching the treasury', () => {
  assert.deepEqual(boardPosition('mangala', []).cells, [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
  assert.equal(boardPosition('mangala', [3]).turn, 0);
  assert.equal(boardPosition('mangala', [3]).cells[6], 1);
  assert.equal(boardPosition('mangala', [1], 6).turn, 0);
  assert.equal(boardPosition('mangala', [1], 6).cells[6], 1);
  const history: Action[] = [];
  for (let i = 0; i < 300; i++) {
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

test('online rooms authorize two players, enforce timed chess and reject stale moves', async (t) => {
  const { default: gateway, GameRoom } = await import('../../worker/gameRooms');
  const rooms = new Map<string, InstanceType<typeof GameRoom>>();
  const legacyCode = 'A1B2C3D4E5';
  const legacyToken = 'a'.repeat(32);
  const env = {
    GAME_ROOMS: {
      getByName(code: string) {
        if (!rooms.has(code)) {
          const values = new Map<string, unknown>();
          if (code === legacyCode) values.set('room', {
            code, game: 'mangala', ready: true, moves: [1], tokens: [legacyToken, 'b'.repeat(32)],
          });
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

  assert.equal(state.room.clock, undefined);
  const mangala = await (await call('', { game: 'mangala' })).json();
  assert.equal(mangala.room.mangalaStones, 4);
  const mangalaPath = '/' + mangala.room.code;
  await call(mangalaPath + '/join', {});
  for (const [revision, move] of [3, 2].entries()) {
    const response = await call(mangalaPath + '/move', { revision, move }, mangala.token);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).room.mangalaStones, 4);
  }
  const legacy = await (await call('/' + legacyCode, undefined, legacyToken)).json();
  assert.equal(legacy.room.mangalaStones, 6);
  const legacyMove = await call('/' + legacyCode + '/move', { revision: 1, move: 0 }, legacyToken);
  assert.equal(legacyMove.status, 200);
  assert.equal((await legacyMove.json()).room.mangalaStones, 6);

  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  assert.equal((await call('', { game: 'chess', timeControl: 'invalid' })).status, 400);
  assert.equal((await call('', { game: 'mangala', timeControl: 'rapid' })).status, 400);
  const timed = await (await call('', { game: 'chess', timeControl: 'blitz' })).json();
  assert.deepEqual(timed.room.clock.remaining, [180000, 180000]);
  assert.equal(timed.room.clock.runningSince, null);
  const timedPath = '/' + timed.room.code;
  const ready = await (await call(timedPath + '/join', {})).json();
  assert.equal(ready.room.clock.runningSince, now);
  now += 5000;
  const played = await (await call(timedPath + '/move', { revision: 0, move: 'e2e4' }, timed.token)).json();
  assert.deepEqual(played.room.clock.remaining, [177000, 180000]);
  assert.equal(played.room.clock.runningSince, now);
  now += 180000;
  const expired = await (await call(timedPath + '/move', { revision: 1, move: 'e7e5' }, ready.token)).json();
  assert.equal(expired.room.clock.flagged, 1);
  assert.equal(expired.room.clock.runningSince, null);
  assert.deepEqual(expired.room.moves, ['e2e4']);
  const confirmed = await (await call(timedPath, undefined, timed.token)).json();
  assert.deepEqual(confirmed.room.clock, expired.room.clock);
});

test('special chess moments follow legal moves and identify all effect squares', async () => {
  const { castleRook, capturedSquare, chessMoments } = await import('./chess/chessMoments');
  const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
  const castle = new Chess(castleFen);
  const short = castle.move('O-O');
  assert.deepEqual(castleRook(short), { from: 'h1', to: 'f1' });
  assert.deepEqual(chessMoments(castle, short).map((moment) => [moment.kind, moment.squares]), [
    ['castle', ['g1', 'f1']],
  ]);
  castle.undo();
  const long = castle.move('O-O-O');
  assert.deepEqual(castleRook(long), { from: 'a1', to: 'd1' });
  assert.deepEqual(chessMoments(castle, long)[0]?.squares, ['c1', 'd1']);

  const promoting = new Chess('8/1P5k/8/8/8/8/8/K7 w - - 0 1');
  const queen = promoting.move({ from: 'b7', to: 'b8', promotion: 'q' });
  assert.deepEqual(chessMoments(promoting, queen).map((moment) => [moment.kind, moment.squares]), [
    ['queen', ['b8']],
  ]);
  promoting.undo();
  promoting.move({ from: 'b7', to: 'b8', promotion: 'n' });
  assert.deepEqual(chessMoments(promoting, promoting.history({ verbose: true }).at(-1)).map(({ kind }) => kind), ['draw']);

  const passing = new Chess('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
  passing.move('d5');
  const capture = passing.move('exd6');
  assert.equal(capturedSquare(capture), 'd5');
  assert.deepEqual(chessMoments(passing, capture)[0]?.squares, ['d6', 'd5']);

  const mate = chessPosition(['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.deepEqual(chessMoments(mate, mate.history({ verbose: true }).at(-1)).map((moment) => [moment.kind, moment.squares]), [
    ['mate', ['e1']],
  ]);
});

test('draw effects distinguish stalemate and threefold repetition', async () => {
  const { chessMoments } = await import('./chess/chessMoments');
  const stalemate = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.deepEqual(chessMoments(stalemate, undefined).map(({ kind, detail }) => [kind, detail]), [['draw', 'Pat']]);
  const repeatedMoves = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  const repeated = chessPosition([...repeatedMoves, ...repeatedMoves]);
  const [draw] = chessMoments(repeated, repeated.history({ verbose: true }).at(-1));
  assert.equal(draw.kind, 'draw');
  assert.equal(draw.detail, 'Üç tekrar');
  assert.deepEqual(draw.squares.slice().sort(), ['e1', 'e8']);
});

test('Türk Daması requires captures and keeps the rules in online validation', async () => {
  const { traditionalActions, traditionalPosition } = await import('./traditionalGames');
  const state = traditionalPosition('dama', []);
  assert.equal(state.cells.filter(Boolean).length, 32);
  assert.equal(validTurn('dama', [], 0, '43:35'), true);
  assert.equal(validTurn('dama', [], 0, '43:34'), false);
  const history = ['43:35', '19:27'];
  assert.deepEqual(traditionalActions('dama', traditionalPosition('dama', history)), ['35:19']);
  assert.equal(validTurn('dama', history, 0, '44:36'), false);
  assert.equal(traditionalPosition('dama', [...history, '35:19']).cells[27], 0);
});

test('Dokuz Taş gives the player a separate capture after completing a mill', async () => {
  const { traditionalActions, traditionalPosition } = await import('./traditionalGames');
  const history = [0, 3, 1, 4, 2];
  const formed = traditionalPosition('dokuz-tas', history);
  assert.equal(formed.removal, true);
  assert.equal(formed.turn, 0);
  assert.deepEqual(traditionalActions('dokuz-tas', formed), [3, 4]);
  assert.equal(validTurn('dokuz-tas', history, 1, 3), false);
  const captured = traditionalPosition('dokuz-tas', [...history, 3]);
  assert.equal(captured.cells[3], 0);
  assert.equal(captured.turn, 1);
  assert.deepEqual(captured.reserves, [6, 7]);
});

test('every tournament branch has a local image and appears once', async () => {
  const { existsSync } = await import('node:fs');
  const { GAME_LIST, SCHOOL_GAME_IDS } = await import('../constants/games');
  assert.equal(new Set(GAME_LIST.map(({ id }) => id)).size, GAME_LIST.length);
  for (const id of ['mangala', 'pentago', 'abluka', 'kulami', 'kure']) {
    assert.ok(SCHOOL_GAME_IDS.some((branch) => branch === id));
  }
  for (const game of GAME_LIST) {
    const path = game.imagePath.slice(1);
    assert.ok(existsSync(path.startsWith('src/') ? path : 'public/' + path), game.label);
  }
});

test('published and original rebuses have real image files, distinct answers and accessible input matching', async () => {
  const { existsSync } = await import('node:fs');
  const cards = Object.values(rebuses).flat();
  assert.equal(cards.length, 23);
  assert.equal(cards.filter(card => card.page !== undefined).length, 11);
  assert.equal(new Set(cards.map(({ id }) => id)).size, cards.length);
  assert.equal(new Set(cards.map(({ answer }) => normalizeAnswer(answer))).size, cards.length);
  for (const card of cards) {
    assert.ok(existsSync(`public/games/resfebe/${card.id}.webp`), card.id);
    assert.ok(card.page === undefined || card.page === 6 || card.page === 7);
    assert.ok(card.alt && card.hint && card.approach && card.explanation);
    assert.ok(matchesRebusAnswer(card, card.answer));
    assert.equal(matchesRebusAnswer(card, ''), false);
  }
  assert.equal(matchesRebusAnswer(rebuses.hard[2], 'BILGISAYAR'), true);
  assert.equal(matchesRebusAnswer(rebuses.hard[3], 'Leptop'), true);
  assert.equal(matchesRebusAnswer(rebuses.hard[3], 'telefon'), false);
  assert.match(rebusSource.license, /by-nc\/4\.0/);
});

test('Nim takes from one pile and the last stone wins', () => {
  const moves: Action[] = [19, 10, 3, 20];
  for (const [index, move] of moves.entries()) {
    assert.ok(validTurn('nim', moves.slice(0, index), (index % 2) as 0 | 1, move));
  }
  assert.equal(validTurn('nim', [], 0, 4), false);
  assert.equal(validTurn('nim', [], 0, '1'), false);
  assert.equal(computerAction('nim', moves, 'hard'), 11);
  assert.equal(classicPosition('nim', [...moves, 11]).outcome, 0);
});

test('Reversi flips bracketed disks, skips blocked turns and determines the winner', () => {
  const opening = classicPosition('reversi', []);
  assert.deepEqual(classicActions(opening), [19, 26, 37, 44]);
  const played = classicPosition('reversi', [19]);
  if (played.kind !== 'reversi') assert.fail();
  assert.equal(played.discs[27], 1);
  const moves: Action[] = [];
  let passed = false;
  while (moves.length < 60) {
    const state = classicPosition('reversi', moves);
    if (state.kind !== 'reversi') assert.fail();
    passed ||= state.passed !== null;
    if (state.outcome !== null) break;
    const legal = classicActions(state);
    assert.ok(legal.length);
    moves.push(legal[0]);
  }
  assert.ok(passed);
  const final = classicPosition('reversi', moves);
  if (final.kind !== 'reversi') assert.fail();
  const scores = [1, 2].map(piece => final.discs.filter(disc => disc === piece).length);
  assert.equal(final.outcome, scores[0] === scores[1] ? 'draw' : scores[0] > scores[1] ? 0 : 1);
});

test('Üç Taş needs adjacent moves after placement and wins with three in line', () => {
  const moves = [0, 4, 1, 8, 6, 7];
  assert.equal(validTurn('uc-tas', moves, 0, 2), false);
  assert.equal(validTurn('uc-tas', moves, 0, '0:2'), false);
  assert.equal(validTurn('uc-tas', moves, 0, '1:2'), true);
  assert.equal(classicPosition('uc-tas', [0, 4, 1, 8, 2]).outcome, 0);
});

test('Nokta ve Kutu claims shared edges only once and allows an extra turn', () => {
  const moves = [0, 3, 12, 13];
  const state = classicPosition('nokta-kutu', moves);
  if (state.kind !== 'nokta-kutu') assert.fail();
  assert.equal(state.boxes[0], 2);
  assert.equal(state.turn, 1);
  assert.equal(validTurn('nokta-kutu', moves, 1, 13), false);
  assert.equal(validTurn('nokta-kutu', moves, 1, 14), true);
  const board = classicPosition('nokta-kutu', Array.from({ length: 24 }, (_, i) => i));
  assert.ok(board.outcome === 0 || board.outcome === 1);
});

test('every named game has illustrated instructions and a video source', async () => {
  const { readFileSync } = await import('node:fs');
  const { GAME_LIST } = await import('../constants/games');
  const { gameGuides } = await import('./gameGuides');
  const { guideVideos } = await import('./guideVideos');
  const expected = GAME_LIST.filter(({ id }) => id !== 'diger').map(({ id }) => id).sort();
  assert.deepEqual(Object.keys(gameGuides).sort(), expected);
  assert.deepEqual(Object.keys(guideVideos).sort(), expected);
  for (const [id, guide] of Object.entries(gameGuides)) {
    assert.equal(guide.steps.length, 3);
    assert.ok(guide.steps.every(Boolean));
    const video = guideVideos[id as keyof typeof guideVideos];
    if ('file' in video) assert.equal(readFileSync(`public${video.file}`).toString('ascii', 4, 8), 'ftyp');
    else {
      assert.match(video.id, /^[A-Za-z0-9_-]{11}$/);
      assert.ok(video.publisher);
    }
  }
});

test('every academy lesson has its own video source', () => {
  assert.deepEqual(Object.keys(chessLessonVideos).sort(), lessons.map(lesson => lesson.id).sort());
  const ids = new Set<string>();
  for (const { id } of lessons) {
    const video = chessLessonVideos[id];
    assert.ok(video, id);
    assert.match(video.id, /^[A-Za-z0-9_-]{11}$/);
    assert.ok(video.title.trim() && video.publisher.trim(), id);
    ids.add(video.id);
  }
  assert.equal(ids.size, lessons.length);
});

test('academy lessons progress through valid study positions and demonstrate their stated tactics', () => {
  assert.equal(lessons.length, 27);
  assert.equal(new Set(lessons.map(lesson => lesson.id)).size, lessons.length);
  for (const lesson of lessons) {
    assert.equal(lesson.line.length, lesson.prompts.length * 2 - 1);
    assert.ok(lesson.concept && lesson.takeaway);
    for (let cursor = 0; cursor <= lesson.line.length; cursor++) {
      const position = lessonPosition(lesson, cursor);
      assert.doesNotThrow(() => analyzeChessMatch(position, position.history().length), `${lesson.id} · ${cursor}`);
    }
  }
  const byId = (id: string) => lessons.find(lesson => lesson.id === id)!;
  const after = (id: string) => lessonPosition(byId(id), byId(id).line.length);
  for (const mate of ['sah-ve-mat', 'arka-sira', 'merdiven-mati', 'vezir-mati', 'kale-mati', 'pat']) {
    assert.ok(after(mate).isCheckmate(), mate);
  }
  const pawnCapture = after('piyon-hareketi');
  assert.deepEqual(pawnCapture.get('d5'), { type: 'p', color: 'w' });
  assert.equal(pawnCapture.history().at(-1), 'exd5');
  assert.equal(after('gecerek-alma').get('d5'), undefined);
  assert.equal(after('terfi').get('a8')?.type, 'q');
  assert.equal(after('rok').get('f1')?.type, 'r');
  assert.equal(lessonPosition(byId('sicilya')).turn(), 'b');
  const stalemate = lessonPosition(byId('pat'));
  stalemate.move('Qe6');
  assert.ok(stalemate.isStalemate());
});

test('chess analysis detects openings and tactical motifs accurately', () => {
  assert.equal(detectChessOpening(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'])?.name, 'İtalyan Açılışı (Giuoco Piano)');
  assert.equal(detectChessOpening(['e4', 'c5'])?.name, 'Sicilya Savunması');
  assert.equal(detectChessOpening(['d4', 'd5', 'c4', 'e6'])?.name, 'Kabul Edilmemiş Vezir Gambiti');

  const forkGame = new Chess('1r6/4k3/8/8/1N6/8/8/4K3 w - - 0 1');
  const forkMove = forkGame.move('Nc6+');
  assert.ok(detectMoveTactics(forkGame, forkMove).some((item) => item.kind === 'fork'));

  const pinGame = new Chess('4k3/4n3/8/8/8/8/8/R6K w - - 0 1');
  const pinMove = pinGame.move('Re1');
  assert.ok(detectMoveTactics(pinGame, pinMove).some((item) => item.kind === 'pin'));

  const skewerGame = new Chess('4q3/8/4k3/8/8/8/8/R6K w - - 0 1');
  const skewerMove = skewerGame.move('Re1+');
  assert.ok(detectMoveTactics(skewerGame, skewerMove).some((item) => item.kind === 'skewer'));

  const discoveredGame = new Chess('4k3/8/8/8/4B3/8/8/4R2K w - - 0 1');
  const discoveredMove = discoveredGame.move('Bb7+');
  assert.ok(detectMoveTactics(discoveredGame, discoveredMove).some((item) => item.kind === 'discovered-check'));

  const backRankGame = new Chess('6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1');
  const backRankMove = backRankGame.move('Re8#');
  assert.ok(detectMoveTactics(backRankGame, backRankMove).some((item) => item.kind === 'back-rank-mate'));

  const fullMatch = chessPosition(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1']);
  const insights = analyzeChessMatch(fullMatch, 7);
  assert.equal(insights.opening?.name, 'İtalyan Açılışı (Giuoco Piano)');
  assert.ok(insights.seenTactics.includes('Kısa rok'));

  const exercise = new Chess('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
  exercise.move('e4');
  assert.equal(analyzeChessMatch(exercise, 1).opening, null);
  assert.ok(analyzeChessMatch(forkGame, 1).currentTactics.some((item) => item.kind === 'fork'));
});
