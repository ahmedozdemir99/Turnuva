import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveTournament, LIVE_GAMES, LIVE_TTL_MS, LiveError, mutateLive, projectLive, projectPublicFixture, projectRememberedStudentFixture } from './liveTournamentRules.ts';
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

test('student host is seat one, invitation is private, and fixtures use only students who joined', async () => {
  const {createStudentRoom,joinStudentRoom,mutateLive,projectLive}=await import('./liveTournamentRules.ts');
  const room=createStudentRoom('chess',8);
  assert.equal(projectLive(room.state,room.token).player,1);
  assert.match(projectLive(room.state,room.token).inviteCode??'',/^[0-9]{4}$/);
  assert.equal(projectLive(room.state).inviteCode,undefined);
  assert.throws(()=>mutateLive(room.state,{kind:'start',token:room.token}),/en az iki/);
  const second=joinStudentRoom(room.state);
  const third=joinStudentRoom(second.state);
  assert.equal(projectLive(third.state,third.token).player,3);
  assert.equal(projectLive(third.state,second.token).inviteCode,undefined);
  const started=mutateLive(third.state,{kind:'start',token:room.token});
  assert.equal(started.playerHashes.length,3);
  assert.equal(started.matches.length,3);
  assert.throws(()=>joinStudentRoom(started),/başlamış/);
});

test('the student who creates a room can legally play; unclaimed and full places stay unavailable',async()=>{
  const {createStudentRoom,joinStudentRoom,mutateLive,projectLive}=await import('./liveTournamentRules.ts');
  const room=createStudentRoom('chess',2);
  const second=joinStudentRoom(room.state);
  assert.throws(()=>joinStudentRoom(second.state),/dolu/);
  const started=mutateLive(second.state,{kind:'start',token:room.token});
  const host=projectLive(started,room.token);
  const guest=projectLive(started,second.token);
  assert.equal(host.playing?.id,guest.playing?.id);
  const white=host.playing?.side===0?room.token:second.token;
  const black=host.playing?.side===1?room.token:second.token;
  const played=mutateLive(started,{kind:'move',token:white,matchId:host.playing?.id,revision:0,move:'e2e4'});
  const reply=mutateLive(played,{kind:'move',token:black,matchId:guest.playing?.id,revision:1,move:'e7e5'});
  assert.deepEqual(projectLive(reply,room.token).playing?.moves,['e2e4','e7e5']);
  assert.equal(projectLive(reply).playing,undefined);
});

test('four-digit student invites expire after half an hour',async()=>{
  const {createStudentRoom,joinStudentRoom}=await import('./liveTournamentRules.ts');
  const room=createStudentRoom('chess',4,1000);
  assert.doesNotThrow(()=>joinStudentRoom(room.state,1001));
  assert.throws(()=>joinStudentRoom(room.state,1801000),/süresi doldu/);
});

test('teacher organizer is not a player, controls a visible preview and starts only prepared fixtures', async ()=>{
  const {createTeacherRoom,joinStudentRoom,mutateLive,projectLive}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',4);
  assert.equal(projectLive(room.state,room.token).role,'host');
  assert.equal(projectLive(room.state,room.token).player,undefined);
  assert.match(projectLive(room.state,room.token).inviteCode ?? '', /^[0-9]{4}$/);
  assert.equal(projectLive(room.state).playerCount,0);
  assert.equal(projectLive(room.state).inviteCode,undefined);
  const first=joinStudentRoom(room.state);
  const second=joinStudentRoom(first.state);
  assert.equal(projectLive(second.state,first.token).player,1);
  assert.throws(()=>mutateLive(second.state,{kind:'prepare',token:first.token}),/yalnızca/);
  assert.throws(()=>mutateLive(second.state,{kind:'start',token:room.token}),/Önce fikstürü/);
  const prepared=mutateLive(second.state,{kind:'prepare',token:room.token});
  assert.equal(projectLive(prepared,first.token).prepared,true);
  assert.equal(projectLive(prepared,room.token).inviteCode,undefined);
  assert.equal(projectLive(prepared).matches[0].status,'pending');
  assert.throws(()=>joinStudentRoom(prepared),/Katılım kapandı/);
  const reopened=mutateLive(prepared,{kind:'reopen',token:room.token});
  assert.equal(projectLive(reopened).matches.length,0);
  const started=mutateLive(mutateLive(reopened,{kind:'prepare',token:room.token}),{kind:'start',token:room.token});
  const a=projectLive(started,first.token),b=projectLive(started,second.token);
  const white=a.playing?.side===0?first.token:second.token;
  const black=white===first.token?second.token:first.token;
  const matchId=a.playing?.id;
  assert.equal(a.playing?.id,b.playing?.id);
  assert.equal(projectLive(started,room.token).playing,undefined);
  assert.throws(()=>mutateLive(started,{kind:'move',token:room.token,matchId,revision:0,move:'f2f3'}),/kendi oyuncu/);
  let end=started;
  for(const [revision,move] of ['f2f3','e7e5','g2g4','d8h4'].entries())
    end=mutateLive(end,{kind:'move',token:revision%2?black:white,matchId,revision,move});
  const observer=projectLive(end);
  assert.equal(observer.status,'finished');
  assert.deepEqual(observer.standings.map(row=>row.points),[1,0]);
  assert.equal(observer.matches[0].status,'done');
  assert.equal(observer.playing,undefined);
});

test('teacher fixture shows real labels only to its organizer and confirmed players, never spectators', async()=>{
  const {createTeacherRoom,joinStudentRoom,mutateLive,projectLive,parseStudentLabel}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',4);
  assert.throws(()=>parseStudentLabel('<a>', '8A'),/Öğrenci adını/);
  assert.throws(()=>parseStudentLabel('Deniz', '51234'),/Sınıfı/);
  const first=joinStudentRoom(room.state,Date.now(),parseStudentLabel(' Deniz ','8-a'));
  const second=joinStudentRoom(first.state,Date.now(),parseStudentLabel('Mavi','7/B'));
  const third=joinStudentRoom(second.state,Date.now(),parseStudentLabel('Örnek','6-C'));
  assert.equal(projectLive(third.state).roster,undefined);
  assert.equal(projectLive(third.state,first.token).roster?.[0].name,'Deniz');
  assert.equal(projectLive(third.state,first.token).roster?.[1].name,undefined);
  const host=projectLive(third.state,room.token);
  const member=host.roster?.[2].member;
  assert.throws(()=>mutateLive(third.state,{kind:'remove-player',token:first.token,member}),/oda sahibi/);
  const removed=mutateLive(third.state,{kind:'remove-player',token:room.token,member});
  assert.throws(()=>projectLive(removed,third.token),/geçersiz/);
  const prepared=mutateLive(removed,{kind:'prepare',token:room.token});
  const approved=projectLive(prepared,second.token).roster;
  assert.equal(approved?.[0].classroom,'8-A');
  assert.equal(approved?.[0].name,'Deniz');
  assert.equal(approved?.[0].member,undefined);
  assert.equal(projectLive(prepared).roster,undefined);
  assert.doesNotMatch(JSON.stringify(projectLive(prepared)),/Deniz|Mavi|7\/B|8-A|Örnek/);
});


test('code-free directory publishes only teacher fixtures and allowlists every returned field', ()=>{
  const now=1_800_000_000_000;
  const row={id:'P'.repeat(22),game:'chess',status:'waiting',teacher:true,prepared:true,
    expiresAt:now+LIVE_TTL_MS,playerCount:2,inviteCode:'9367',studentLabels:['PRIVATE_NAME','PRIVATE_CLASS'],hostHash:'PRIVATE_TOKEN'};
  assert.deepEqual(projectPublicFixture(row,now),{
    id:row.id,game:'chess',status:'prepared',createdAt:now,playerCount:2,
  });
  for(const status of ['active','finished']){
    assert.equal(projectPublicFixture({...row,status},now)?.status,status);
  }
  for(const invalid of [
    {...row,teacher:false}, {...row,teacher:'true'}, {...row,prepared:false},
    {...row,status:'cancelled'}, {...row,status:'prepared'}, {...row,expiresAt:now},
    {...row,id:'unsafe/route'}, {...row,game:'__proto__'}, {...row,playerCount:0},
  ])assert.equal(projectPublicFixture(invalid,now),null);
});


test('remembered student fixtures are available only for matching requested IDs, active or finished', ()=>{
  const now=1_800_000_000_000, id='S'.repeat(22);
  const row={id,game:'chess',status:'active',teacher:undefined,prepared:false,expiresAt:now+LIVE_TTL_MS,playerCount:2,
    privateNames:['SECRET_STUDENT'],inviteCode:'1122'};
  assert.deepEqual(projectRememberedStudentFixture(row,[id],now),{
    id,game:'chess',status:'active',createdAt:now,playerCount:2,
  });
  assert.equal(projectRememberedStudentFixture({...row,status:'finished'},[id],now)?.status,'finished');
  assert.equal(projectPublicFixture(row,now),null);
  assert.equal(projectRememberedStudentFixture(row,[],now),null);
  assert.equal(projectRememberedStudentFixture(row,['W'.repeat(22)],now),null);
  for(const invalid of [{...row,teacher:true},{...row,status:'waiting',prepared:true},{...row,status:'cancelled'},{...row,expiresAt:now}]){
    assert.equal(projectRememberedStudentFixture(invalid,[id],now),null);
  }
});

test('teacher can edit private event details, participant labels and fixture draw without changing seats', async()=>{
  const {createTeacherRoom,createStudentRoom,joinStudentRoom,mutateLive,projectLive}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',4,Date.now(),'Sınıf Kupası');
  const a=joinStudentRoom(room.state,Date.now(),{name:'Deneme Bir',classroom:'8-A'});
  const b=joinStudentRoom(a.state,Date.now(),{name:'Deneme İki',classroom:'8-B'});
  const change={kind:'edit-teacher-room' as const,title:'Aralık Kupası',game:'mangala',capacity:3};
  assert.throws(()=>mutateLive(b.state,{...change,token:a.token}),{status:403});
  const student=createStudentRoom('chess',2);
  assert.throws(()=>mutateLive(student.state,{...change,token:student.token}),{status:403});
  const edited=mutateLive(b.state,{...change,token:room.token});
  const tutor=projectLive(edited,room.token);
  assert.equal(tutor.teacherTitle,'Aralık Kupası');
  assert.equal(tutor.game,'mangala');
  assert.equal(tutor.capacity,3);
  assert.equal(projectLive(edited).teacherTitle,undefined);
  assert.equal(projectLive(edited,a.token).teacherTitle,undefined);
  const member=tutor.roster![0].member!;
  const corrected=mutateLive(edited,{kind:'rename-player',token:room.token,member,name:'Deneme Yeni',classroom:'7-A'});
  assert.equal(projectLive(corrected,a.token).roster?.[0].name,'Deneme Yeni');
  assert.equal(projectLive(corrected).roster,undefined);
  const prepared=mutateLive(corrected,{kind:'prepare',token:room.token});
  assert.throws(()=>mutateLive(prepared,{...change,token:room.token}),{status:409});
  const shuffled=mutateLive(prepared,{kind:'reshuffle',token:room.token});
  assert.notDeepEqual(shuffled.matches.map(x=>x.players),prepared.matches.map(x=>x.players));
  assert.deepEqual(shuffled.playerHashes,prepared.playerHashes);
  assert.deepEqual(shuffled.studentLabels,prepared.studentLabels);
  const expired={...shuffled,studentRoom:{...shuffled.studentRoom!,joinUntil:Date.now()-1}};
  const reopened=mutateLive(expired,{kind:'reopen',token:room.token});
  assert.ok(reopened.studentRoom!.joinUntil>Date.now());
  assert.equal(reopened.studentRoom?.inviteCode,shuffled.studentRoom?.inviteCode);
});

test('teacher match decisions update rounds, visible scores and finished standings, but reject stale or unplayed changes', async()=>{
  const {createTeacherRoom,joinStudentRoom,mutateLive,projectLive}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',4);
  const a=joinStudentRoom(room.state);
  const b=joinStudentRoom(a.state);
  const c=joinStudentRoom(b.state);
  const waiting=mutateLive(c.state,{kind:'prepare',token:room.token});
  const active=mutateLive(waiting,{kind:'start',token:room.token});
  const first=active.matches.find(x=>x.status==='active')!;
  const pending=active.matches.find(x=>x.status==='pending')!;
  const base={kind:'set-result' as const,matchId:first.id,winner:first.players[0],expectedStatus:'active',expectedDecision:0};
  assert.throws(()=>mutateLive(waiting,{...base,token:room.token}),{status:409});
  assert.throws(()=>mutateLive(active,{...base,token:a.token}),{status:403});
  assert.throws(()=>mutateLive(active,{...base,matchId:pending.id,token:room.token}),{status:409});
  assert.throws(()=>mutateLive(active,{...base,winner:16,token:room.token}),{status:400});
  let state=mutateLive(active,{...base,token:room.token});
  assert.equal(state.round,2);
  assert.equal(projectLive(state).matches[0].teacherDecision,1);
  assert.throws(()=>mutateLive(state,{...base,token:room.token}),{status:409});
  while(state.status==='active'){
    const match=state.matches.find(x=>x.status==='active')!;
    state=mutateLive(state,{...base,matchId:match.id,winner:null,token:room.token});
  }
  const retouched=mutateLive(state,{...base,winner:first.players[1],expectedStatus:'done',expectedDecision:1,token:room.token});
  assert.equal(retouched.status,'finished');
  const result=projectLive(retouched);
  assert.equal(result.standings[0].player,first.players[1]);
  assert.equal(result.standings[0].points,1.5);
  assert.equal(result.matches[0].teacherDecision,2);
  assert.equal(result.roster,undefined);
});

test('chess archive is private to the two players and their teacher organizer, and exports corrected PGN',async()=>{
  const {createTeacherRoom,joinStudentRoom,mutateLive,projectChessArchive,projectLive}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',3);
  const a=joinStudentRoom(room.state,Date.now(),{name:'Özel Ad',classroom:'8-A'});
  const b=joinStudentRoom(a.state);
  const c=joinStudentRoom(b.state);
  const tokens=[a.token,b.token,c.token];
  let state=mutateLive(mutateLive(c.state,{kind:'prepare',token:room.token}),{kind:'start',token:room.token});
  const match=state.matches.find(x=>x.status==='active')!;
  const first=tokens[match.players[0]-1], second=tokens[match.players[1]-1];
  assert.throws(()=>projectChessArchive(state,match.id,first),{status:404});
  for(const [revision,move] of ['f2f3','e7e5','g2g4','d8h4'].entries()){
    state=mutateLive(state,{kind:'move',token:revision%2?second:first,matchId:match.id,revision,move});
  }
  assert.throws(()=>projectChessArchive(state,match.id),{status:403});
  assert.throws(()=>projectChessArchive(state,match.id,tokens.find(t=>t!==first&&t!==second)),{status:403});
  const score=projectChessArchive(state,match.id,room.token);
  assert.deepEqual(score,projectChessArchive(state,match.id,undefined,true));
  assert.deepEqual(score,projectChessArchive(state,match.id,first));
  assert.match(score.pgn,/\[Result "0-1"\]/);
  assert.match(score.pgn,/Qh4#/);
  assert.doesNotMatch(score.pgn,/Özel Ad|8-A/);
  assert.equal(score.plies,4);
  assert.ok(!JSON.stringify(projectLive(state)).includes('Qh4'));
  const corrected=mutateLive(state,{kind:'set-result',token:room.token,matchId:match.id,winner:null,expectedStatus:'done',expectedDecision:0});
  assert.match(projectChessArchive(corrected,match.id,second).pgn,/\[Result "1\/2-1\/2"\]/);
});

test('a student room organizer cannot retrieve another pair’s notation',async()=>{
  const {createStudentRoom,joinStudentRoom,mutateLive,projectChessArchive}=await import('./liveTournamentRules.ts');
  const room=createStudentRoom('chess',3);
  const a=joinStudentRoom(room.state);
  const b=joinStudentRoom(a.state);
  const tokens=[room.token,a.token,b.token];
  let state=mutateLive(b.state,{kind:'start',token:room.token});
  const match=state.matches.find(x=>x.status==='active')!;
  assert.ok(!match.players.includes(1));
  for(const [revision,move] of ['f2f3','e7e5','g2g4','d8h4'].entries()){
    state=mutateLive(state,{kind:'move',token:tokens[match.players[revision%2]-1],matchId:match.id,revision,move});
  }
  assert.throws(()=>projectChessArchive(state,match.id,room.token),{status:403});
  assert.throws(()=>projectChessArchive(state,match.id,undefined,true),{status:403});
});

test('unpublishing a finished teacher result removes directory and public detail without touching participant history',async()=>{
  const {createTeacherRoom,joinStudentRoom,mutateLive,projectTeacherPublication,projectPublicFixture,
    projectLive,projectChessArchive}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',2);
  const a=joinStudentRoom(room.state,Date.now(),{name:'Deneme Bir',classroom:'8-A'});
  const b=joinStudentRoom(a.state,Date.now(),{name:'Deneme İki',classroom:'8-B'});
  const started=mutateLive(mutateLive(b.state,{kind:'prepare',token:room.token}),{kind:'start',token:room.token});
  const match=started.matches[0];
  const done=mutateLive(started,{kind:'set-result',token:room.token,matchId:match.id,winner:match.players[0],expectedDecision:0,expectedStatus:'active'});
  const hidden={...done,publicationHidden:true};
  const row={id:done.id,game:done.game,status:done.status,expiresAt:done.expiresAt,playerCount:2,teacher:true,prepared:true,hidden:true};
  assert.equal(projectPublicFixture(row),null);
  assert.equal(projectTeacherPublication(row)?.hidden,true);
  assert.equal(projectTeacherPublication({...row,teacher:false}),null);
  assert.equal(projectTeacherPublication({...row,status:'active'}),null);
  assert.throws(()=>projectLive(hidden),{status:410});
  assert.deepEqual(projectLive(hidden,room.token).standings,projectLive(done,room.token).standings);
  assert.deepEqual(projectLive(hidden,a.token).matches,projectLive(done,a.token).matches);
  assert.deepEqual(projectChessArchive(hidden,match.id,a.token),projectChessArchive(done,match.id,a.token));
  assert.equal(projectLive({...hidden,publicationHidden:false}).status,'finished');
  assert.equal(projectPublicFixture({...row,hidden:false})?.id,done.id);
});

test('authenticated teacher management reaches a school room without its old organizer link, not a student room',async()=>{
  const {createTeacherRoom,createStudentRoom,joinStudentRoom,projectLive,mutateLive}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',2);
  const first=joinStudentRoom(room.state);
  const second=joinStudentRoom(first.state);
  const managed=mutateLive(second.state,{kind:'prepare'},true);
  assert.equal(projectLive(managed,undefined,true).role,'host');
  assert.equal(projectLive(managed,first.token).role,'player');
  assert.equal(projectLive(managed).role,'viewer');
  assert.throws(()=>mutateLive(managed,{kind:'reopen',token:first.token}),/düzenleyene/);
  assert.throws(()=>mutateLive(managed,{kind:'reopen'}),/salt okunur/);
  assert.throws(()=>projectLive(createStudentRoom('chess',2).state,undefined,true),/okul ve sınıf/);
});

test('teacher directory can manage unpublished, empty and cancelled rooms without leaking those to the public directory',async()=>{
  const {createTeacherRoom,projectManagedFixture,projectPublicFixture}=await import('./liveTournamentRules.ts');
  const room=createTeacherRoom('chess',2);
  const row={id:room.state.id,game:'chess',status:'waiting',teacher:true,prepared:false,expiresAt:room.state.expiresAt,playerCount:0,title:'Özel test başlığı'};
  assert.equal(projectManagedFixture(row)?.title,row.title);
  assert.equal(projectPublicFixture(row),null);
  assert.equal(projectManagedFixture({...row,status:'cancelled'})?.status,'cancelled');
  const hidden={...row,playerCount:2,status:'finished',hidden:true};
  assert.equal(projectManagedFixture(hidden)?.hidden,true);
  assert.equal(projectPublicFixture(hidden),null);
  assert.equal(projectManagedFixture({...row,teacher:false}),null);
});
