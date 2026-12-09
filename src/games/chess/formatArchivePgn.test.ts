import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Chess} from 'chess.js';
import {prepareArchiveNotation} from './formatArchivePgn';

const date=Date.parse('2026-12-09T22:03:00Z');

test('old placeholder tags and unfinished marker are corrected from the stored match result',()=>{
  const original=[
    '[Event "?"]','[Site "?"]','[Date "????.??.??"]','[Round "?"]','[White "?"]','[Black "?"]','[Result "*"]',
    '', '1. f3 e5 2. g4 Qh4# *',
  ].join('\n');
  const score=prepareArchiveNotation({pgn:original,at:date,mode:'solo',outcome:'black'});
  assert.match(score.download,/\[Date "2026\.12\.10"\]/u);
  assert.match(score.download,/\[White "Oyuncu"\]/u);
  assert.match(score.download,/\[Black "Bilgisayar"\]/u);
  assert.match(score.download,/\[Result "0-1"\]/u);
  assert.match(score.download,/Qh4# 0-1\s*$/u);
  assert.equal(score.rows.length,2);
  assert.deepEqual(score.rows[1],{number:2,white:'g4',black:'Vh4#'});
  assert.doesNotMatch(score.movetext,/\[Event/);
  const chess=new Chess();
  chess.loadPgn(score.download);
  assert.equal(chess.history().length,4);
});

test('playable archived FEN and valid metadata survive export without invented results',()=>{
  const original='[Event "Analysis"]\n[Date "2024.04.03"]\n[SetUp "1"]\n[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 7"]\n\n7... Nf6 *';
  const score=prepareArchiveNotation({pgn:original,at:date,mode:'local',outcome:'unfinished'});
  assert.match(score.download,/\[Event "Analysis"\]/u);
  assert.match(score.download,/\[Date "2024\.04\.03"\]/u);
  assert.match(score.download,/\[FEN "/u);
  assert.match(score.download,/\[Result "\*"\]/u);
  assert.deepEqual(score.rows,[{number:7,black:'Af6'}]);
});

test('unparseable score still exposes raw moves without leaking the PGN technical headers into the preview',()=>{
  const score=prepareArchiveNotation({pgn:'[Event "?"]\n\nunreadable past move *',at:date,mode:'online',outcome:'win'});
  assert.deepEqual(score.rows,[]);
  assert.equal(score.movetext,'unreadable past move');
  assert.match(score.download,/\[Result "\*"\]/u);
});
