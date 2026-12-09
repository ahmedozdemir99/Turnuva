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


test('fixture directory renders a direct viewer link without an invitation, sign-in or edit controls', async()=>{
  const { createElement }=await import('react');
  const { renderToStaticMarkup }=await import('react-dom/server');
  const { PublicFixtureDirectory }=await import('../components/PublicTournamentPage');
  const id='R'.repeat(22);
  const html=renderToStaticMarkup(createElement(PublicFixtureDirectory,{state:{state:'ready',
    fixtures:[{id,game:'chess',status:'active',createdAt:date.getTime(),playerCount:4}],
  }}));
  assert.match(html,/Satranç Turnuvası/);
  assert.match(html,/Oynanıyor/);
  assert.match(html,/4 oyuncu/);
  assert.match(html,new RegExp('href="/\\?turnuva=canli&amp;id='+id+'"'));
  assert.doesNotMatch(html,/<form|<input|<button|token=|davet=|kip=/);
});


test('remembered student fixture storage keeps a bounded list of opaque IDs and ignores invalid values', async()=>{
  const { rememberStudentFixture, readRememberedStudentFixtures, normalizeStudentFixtureIds, STUDENT_FIXTURE_LIMIT } = await import('../live/publicFixtures');
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const items=new Map<string,string>();
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:(key:string)=>items.get(key)??null,
      setItem:(key:string,value:string)=>items.set(key,value),
    }});
    const id='S'.repeat(22);
    assert.deepEqual(normalizeStudentFixtureIds([id,id,'1234',{name:'PRIVATE_NAME'},'A'.repeat(22)]),[id,'A'.repeat(22)]);
    for(let i=0;i<25;i++)rememberStudentFixture(String(i).padStart(22,'0'));
    rememberStudentFixture(id);
    rememberStudentFixture(id);
    rememberStudentFixture('incorrect-token-123');
    const saved=readRememberedStudentFixtures();
    assert.equal(saved.length,STUDENT_FIXTURE_LIMIT);
    assert.equal(saved[0],id);
    assert.equal(new Set(saved).size,STUDENT_FIXTURE_LIMIT);
    assert.doesNotMatch([...items.values()].join(),/PRIVATE_NAME|incorrect-token/);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});

test('remembered student results are visually separate from school fixtures', async()=>{
  const { createElement }=await import('react');
  const { renderToStaticMarkup }=await import('react-dom/server');
  const { PublicFixtureDirectory }=await import('../components/PublicTournamentPage');
  const id='S'.repeat(22);
  const state={state:'ready' as const,fixtures:[],ownFixtures:[
    {id,game:'mangala' as const,status:'finished' as const,createdAt:date.getTime(),playerCount:2},
  ]};
  const own=renderToStaticMarkup(createElement(PublicFixtureDirectory,{state,own:true}));
  assert.match(own,/Bu cihazdaki öğrenci turnuvaları/);
  assert.match(own,/Mangala Turnuvası/);
  assert.match(own,new RegExp('href="/\\?turnuva=canli&amp;id='+id+'"'));
  assert.doesNotMatch(renderToStaticMarkup(createElement(PublicFixtureDirectory,{state})),new RegExp(id));
});

test('the same fixture list exposes a manage link only for an authenticated teacher projection', async()=>{
  const { createElement }=await import('react');
  const { renderToStaticMarkup }=await import('react-dom/server');
  const { PublicFixtureDirectory }=await import('../components/PublicTournamentPage');
  const id='T'.repeat(22);
  const html=renderToStaticMarkup(createElement(PublicFixtureDirectory,{state:{state:'ready',fixtures:[],
    managedFixtures:[{id,game:'chess',status:'waiting',createdAt:date.getTime(),playerCount:0,title:'Sınıf Ligi',hidden:false}],
  }}));
  assert.match(html,/Okul ve sınıf turnuvaları/);
  assert.match(html,/Sınıf Ligi/);
  assert.match(html,/Yönet/);
  assert.match(html,/kip=ogretmen/);
  assert.doesNotMatch(html,/token=/);
});

test('physical fixture exports actual rounds, escaped names, scores and printable results',async()=>{
  const { exportFixtureCsv, fixtureSheet }=await import('./fixtureSheet');
  const tournament=structuredClone(testTournament);
  tournament.players[0].name='=Deneme "Adı";';
  const [row]=fixtureSheet(tournament);
  assert.match(row.first,/Deneme "Adı"/);
  assert.match(row.result,/kazandı/);
  const csv=exportFixtureCsv(tournament);
  assert.match(csv,/^\uFEFF"Tur";"Masa";"Oyuncu 1"/);
  assert.match(csv,/"'=Deneme ""Adı"";/);
  assert.equal(csv.split('\r\n').length,fixtureSheet(tournament).length+1);
});
