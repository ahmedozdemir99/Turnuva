import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveTournament, LIVE_GAMES, LIVE_TTL_MS, LiveError, mutateLive, projectLive } from './liveTournamentRules.ts';
import type { LiveState } from './liveTournamentRules.ts';

const firstMat = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
const repetition = ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'];

function game(state:LiveState, matchId:string, tokens:string[], moves:string[]) {
  for (let i=0;i<moves.length;i++) {
    const m = state.matches.find(x=>x.id===matchId)!;
    state = mutateLive(state, { kind:'move', token:tokens[m.players[i%2]-1], matchId, revision:i, move:moves[i] });
  }
  return state;
}

test('only bounded game types and integer rosters are allowed',()=>{
  assert.equal(LIVE_GAMES.length,10);
  for (const count of [1,17,2.1,NaN])
    assert.throws(()=>createLiveTournament('chess',count), { name:'LiveError',status:400 });
  assert.throws(()=>createLiveTournament('sudoku' as never,2), { name:'LiveError',status:400 });
  const {state}=createLiveTournament('chess',2,1000);
  assert.equal(state.expiresAt,1000+LIVE_TTL_MS);
});

test('4 to 16 and odd rosters produce each pair once with one game per player per round',()=>{
  for (let n=2;n<=16;n++) {
    const {state}=createLiveTournament('chess',n);
    const view=projectLive(state);
    assert.equal(view.status,'waiting');
    assert.equal(view.role,'viewer');
    assert.equal(view.matches.length,n*(n-1)/2);
    const keys = new Set(view.matches.map(m=>m.players.slice().sort((a,b)=>a-b).join('/')));
    assert.equal(keys.size,view.matches.length);
    for (let seat=1;seat<=n;seat++){
      const home=view.matches.filter(m=>m.players[0]===seat).length;
      const away=view.matches.filter(m=>m.players[1]===seat).length;
      assert.ok(Math.abs(home-away)<=1);
    }
    for(const rnd of new Set(view.matches.map(m=>m.round))){
      const seats=view.matches.filter(m=>m.round===rnd).flatMap(m=>m.players);
      assert.equal(seats.length,n-n%2);
      assert.equal(new Set(seats).size,seats.length);
      assert.ok(seats.every(p=>p>=1&&p<=n));
    }
  }
});

test('role/capability checks, revision conflicts, no plaintext credentials and no visitor moves',()=>{
  const created=createLiveTournament('chess',4);
  const {state,hostToken,playerTokens}=created;
  assert.ok(![hostToken,...playerTokens].some(t=>JSON.stringify(state).includes(t)));
  assert.equal(projectLive(state,hostToken).role,'host');
  assert.equal(projectLive(state,playerTokens[0]).player,1);
  assert.throws(()=>projectLive(state,'bad-token'), LiveError);
  assert.throws(()=>mutateLive(state,{kind:'start',token:playerTokens[0]}), {name:'LiveError',status:403});
  assert.throws(()=>mutateLive(state,{kind:'start',token:''}), {name:'LiveError',status:403});
  assert.equal(mutateLive(state,{kind:'join',token:playerTokens[0]}),state);
  const started=mutateLive(state,{kind:'start',token:hostToken});
  assert.equal(state.status,'waiting');
  assert.equal(started.round,1);
  const first=started.matches.find(m=>m.status==='active')!;
  const stranger=playerTokens[started.playerHashes.findIndex((_,i)=>!first.players.includes(i+1))];
  const play = (token:string,revision:number,move:string)=>
    mutateLive(started,{kind:'move',token,matchId:first.id,revision,move});
  assert.throws(()=>play(stranger,0,'e2e4'), {name:'LiveError',status:403});
  assert.throws(()=>play(hostToken,0,'e2e4'), {name:'LiveError',status:403});
  assert.throws(()=>play(playerTokens[first.players[1]-1],0,'e7e5'), {name:'LiveError',status:422});
  assert.throws(()=>play(playerTokens[first.players[0]-1],2,'e2e4'), {name:'LiveError',status:409});
  assert.throws(()=>play(playerTokens[first.players[0]-1],0,'e2e6'), {name:'LiveError',status:422});
  const after=play(playerTokens[first.players[0]-1],0,'e2e4');
  assert.notEqual(after,started);
  const view=projectLive(after,playerTokens[first.players[1]-1]);
  assert.deepEqual(view.playing,{id:first.id,side:1,moves:['e2e4'],revision:1,turn:1});
  assert.equal(projectLive(after).playing,undefined);
  assert.ok(!('moves' in projectLive(after).matches[0]));
});

test('server computes checkmate and advances only when the full round finishes',()=>{
  const {state,hostToken,playerTokens}=createLiveTournament('chess',4);
  let txn=mutateLive(state,{kind:'start',token:hostToken});
  const [one,two]=txn.matches.filter(m=>m.round===1);
  txn=game(txn,one.id,playerTokens,firstMat);
  assert.equal(txn.round,1);
  assert.equal(txn.matches.find(m=>m.id===one.id)?.winner,one.players[1]);
  assert.throws(()=>mutateLive(txn,{kind:'move',token:playerTokens[one.players[1]-1],matchId:one.id,revision:3,move:'d8h4'}), {name:'LiveError',status:409});
  txn=game(txn,two.id,playerTokens,repetition);
  assert.equal(txn.round,2);
  const view=projectLive(txn);
  assert.equal(view.matches.find(m=>m.id===two.id)?.winner,null);
  assert.equal(view.standings.find(row=>row.player===one.players[1])?.points,1);
  assert.equal(view.standings.find(row=>row.player===two.players[0])?.points,0.5);
  assert.equal(view.matches.filter(m=>m.status==='active').length,2);
  const rounds=new Set(view.matches.map(m=>m.round));
  for (const r of [...rounds].filter(r=>r>1)) {
    for(const match of txn.matches.filter(x=>x.round===r)) txn=game(txn,match.id,playerTokens,repetition);
  }
  assert.equal(projectLive(txn).status,'finished');
  assert.ok(projectLive(txn).standings.every(row=>row.played===3));
});

test('Mangala uses legal numeric moves and obeys extra turns',()=>{
  const {state,hostToken,playerTokens}=createLiveTournament('mangala',2);
  const t=mutateLive(state,{kind:'start',token:hostToken});
  const m=t.matches[0];
  const action={kind:'move' as const,matchId:m.id,revision:0,move:3};
  const n=mutateLive(t,{...action,token:playerTokens[m.players[0]-1]});
  assert.equal(projectLive(n,playerTokens[m.players[0]-1]).playing?.turn,0);
  const cancelled=mutateLive(n,{kind:'cancel',token:hostToken});
  assert.equal(projectLive(cancelled).status,'cancelled');
  assert.equal(projectLive(cancelled,playerTokens[0]).playing,undefined);
});
