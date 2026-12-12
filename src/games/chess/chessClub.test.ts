import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { checkPuzzleMove, clubPuzzles, dailyPuzzle, localDay, playCode, seedAnalysis } from './chessClubData';

test('the daily challenge changes at the local calendar boundary', () => {
  const a = new Date(2026, 11, 9, 0, 10);
  assert.equal(localDay(a), '2026-12-09');
  assert.equal(dailyPuzzle(a).id, dailyPuzzle(new Date(2026, 11, 9, 23, 59)).id);
  assert.notEqual(dailyPuzzle(a).id, dailyPuzzle(new Date(2026, 11, 10)).id);
});

for (const p of clubPuzzles) {
  test(`puzzle plays a legal solution: ${p.id}`, () => {
    const board = new Chess(p.fen);
    p.solution.forEach((move, i) => {
      assert.ok(checkPuzzleMove(p, i, move));
      assert.ok(playCode(board, move));
    });
    if (p.theme === 'Mat') assert.ok(board.isCheckmate());
  });
}

test('a legal PGN and FEN load; malformed records do not', () => {
  assert.equal(seedAnalysis('1. e4 e5 2. Nf3', false).history().length, 3);
  assert.equal(seedAnalysis(new Chess().fen(), true).fen(), new Chess().fen());
  assert.throws(() => seedAnalysis('1. e5', false));
  assert.throws(() => seedAnalysis('incorrect FEN', true));
});

test('all new study lines have legal moves and preserve the 27 original lessons', async()=>{
  const {buildStudy, studyLines,centerGroups}=await import('./chessCenterData');
  const {buildAcademyLessons,lessons,lessonPosition}=await import('./chessLessons');
  const all=buildAcademyLessons();
  assert.equal(lessons.length,27);
  assert.equal(all.length,65);
  assert.deepEqual(all.slice(0,27),lessons);
  assert.equal(new Set(all.map(x=>x.id)).size,65);
  assert.deepEqual(new Set(studyLines.map(x=>x.group)),new Set(centerGroups));
  for(const row of studyLines){
    const board=buildStudy(row);
    const practice=all.find(l=>l.id===row.id)!;
    assert.ok(practice.line.length%2===1,row.id);
    assert.equal(practice.prompts.length,Math.ceil(practice.line.length/2),row.id);
    assert.equal(lessonPosition(practice,practice.line.length).fen(),buildStudy(row,(row.start??0)+practice.line.length).fen(),row.id);
    if(row.mate)assert.ok(board.isCheckmate(),row.id);
    const reload=new Chess();reload.loadPgn(board.pgn());
    assert.equal(board.fen(),reload.fen(),row.id);
  }
  const lucena=buildStudy(studyLines.find(x=>x.id==='lucena-kopru')!);
  assert.equal(lucena.get('g8')?.type,'q');
  const altTerfi=studyLines.find(x=>x.id==='pat-alt-terfi')!;
  const stalemate=new Chess(altTerfi.fen);stalemate.move('c8=Q');
  assert.ok(stalemate.isStalemate());
  assert.ok(!buildStudy(altTerfi).isStalemate());
});
