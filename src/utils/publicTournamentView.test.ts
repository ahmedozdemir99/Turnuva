import test from 'node:test';
import assert from 'node:assert/strict';
import type { Tournament } from '../types/tournament';
import { createPublicTournament, decodePublicTournament, encodePublicTournament, publicPlayerCode } from './publicTournamentView';

const testTournament: Tournament = {
  id:'PRIVATE_TOURNAMENT_ID',
  title:'PRIVATE_EVENT_TITLE',
  schoolOrClass:'PRIVATE_SCHOOL',
  customGameName:'PRIVATE_CUSTOM_NAME',
  gameType:'satranc',format:'swiss',status:'active',totalRounds:3,currentRound:1,
  scoring:{win:1,draw:.5,loss:0,allowDraw:true},
  players:[
    {id:'PRIVATE_PLAYER_1',name:'PRIVATE_NAME_1',classroom:'PRIVATE_CLASS_1',seed:1},
    {id:'PRIVATE_PLAYER_2',name:'PRIVATE_NAME_2',classroom:'PRIVATE_CLASS_2',seed:2},
  ],
  rounds:[{roundNumber:1,name:'PRIVATE_ROUND_NAME',createdAt:'2026-02-02T00:00:00.000Z',matches:[
    {id:'PRIVATE_MATCH_ID',roundNumber:1,boardNumber:1,player1Id:'PRIVATE_PLAYER_1',player2Id:'PRIVATE_PLAYER_2',status:'completed',
      result:{winnerId:'PRIVATE_PLAYER_1',isDraw:false,isBye:false,scoreP1:3,scoreP2:1,recordedAt:'2026-02-02T12:00:00.000Z'}},
  ]}],
  createdAt:'2026-02-02T00:00:00.000Z',winnerId:null,podium:[],
};
const date=new Date('2026-02-03T00:00:00.000Z');
const snapshot = () => createPublicTournament(testTournament,date);
const arbitraryHash = (data: unknown) => 't1.'+Buffer.from(JSON.stringify(data)).toString('base64url');

test('public snapshot contains code-based fixture, scores and standings but excludes every private text/identifier',()=>{
  const data=snapshot();
  const token=encodePublicTournament(data);
  assert.deepEqual(decodePublicTournament('#'+token),data);
  assert.doesNotMatch(Buffer.from(token.slice(3),'base64url').toString('utf8'),/PRIVATE_/);
  assert.deepEqual(data.rounds[0][1][0],[1,1,2,'first',3,1]);
  assert.equal(data.standings[0][1],1);
  assert.equal(data.standings[0][6],1);
  assert.equal(publicPlayerCode(1),'OY-01');
  assert.equal(publicPlayerCode(0),'—');
});

test('public links reject oversized or malformed input and cannot inject record fields',()=>{
  for(const token of ['', '#t2.abcd', 't1.____', 't1.'+'a'.repeat(28_001), arbitraryHash({...snapshot(),game:'__proto__'}), arbitraryHash({...snapshot(),rounds:[[1,[[1,99,1,'first']]]]}), arbitraryHash({...snapshot(),standings:[[1,1,0,0,0,0,'evil']]})]){
    assert.equal(decodePublicTournament(token),null);
  }
  assert.deepEqual(decodePublicTournament(arbitraryHash({...snapshot(),schoolOrClass:'unexpected'})),snapshot());
});

test('the snapshot is independent of subsequent score editing',()=>{
  const before=snapshot();
  const updated=structuredClone(testTournament);
  updated.rounds[0].matches[0].result!.winnerId='PRIVATE_PLAYER_2';
  assert.equal(before.rounds[0][1][0][3],'first');
  assert.equal(createPublicTournament(updated,date).rounds[0][1][0][3],'second');
});

test('student page renders fixtures and standings without private names or edit controls', async()=>{
  const { createElement }=await import('react');
  const { renderToStaticMarkup }=await import('react-dom/server');
  const { PublicTournamentPage }=await import('../components/PublicTournamentPage');
  const oldLocation=Object.getOwnPropertyDescriptor(globalThis,'location');
  try{
    Object.defineProperty(globalThis,'location',{configurable:true,value:{hash:'#'+encodePublicTournament(snapshot())}});
    const html=renderToStaticMarkup(createElement(PublicTournamentPage));
    assert.match(html,/Salt okunur turnuva bilgileri/);
    assert.match(html,/Fikstür ve sonuçlar/);
    assert.match(html,/Puan durumu/);
    assert.match(html,/OY-01 kazandı/);
    assert.doesNotMatch(html,/PRIVATE_|<button|<input|<form/);
  }finally{
    if(oldLocation)Object.defineProperty(globalThis,'location',oldLocation);
    else Reflect.deleteProperty(globalThis,'location');
  }
});
