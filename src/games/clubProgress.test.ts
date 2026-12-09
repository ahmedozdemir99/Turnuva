import test from 'node:test';
import assert from 'node:assert/strict';
import { clubBadges, clubProgressKey, readClubProgress, recordClubProgress, summarizeClubProgress, weeklyClubProgress, type ClubProgressEntry } from './clubProgress';

test('student progress deduplicates game results and does not retain room identifiers or revealed answers',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const fake=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{value:{getItem:(key:string)=>fake.get(key)??null,setItem:(key:string,value:string)=>fake.set(key,value)},configurable:true});
  try {
    const match={id:'online-4321',game:'mangala',mode:'online',outcome:'win'} as const;
    recordClubProgress(match);
    recordClubProgress(match);
    recordClubProgress({id:'b1',game:'rebus',mode:'puzzle',outcome:'solved'});
    recordClubProgress({id:'b2',game:'rebus',mode:'puzzle',outcome:'revealed'});
    const stats=summarizeClubProgress(readClubProgress());
    assert.equal(stats.completed,2);
    assert.equal(stats.wins,1);
    assert.equal(stats.solved,1);
    assert.equal(stats.days,1);
    assert.equal(stats.games,2);
    assert.doesNotMatch(fake.get(clubProgressKey)??'', /online-4321/);
    assert.equal(clubBadges.filter(badge=>stats[badge.metric]>=badge.goal).length,1);
    fake.set(clubProgressKey,'{"malformed":true}');
    assert.deepEqual(readClubProgress(),[]);
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});

test('the activity chart counts completed matches separately from solved puzzles on local calendar days',()=>{
  const date=new Date(2026,2,12,12);
  const fake=(day:number,fingerprint:string,outcome:ClubProgressEntry['outcome']):ClubProgressEntry=>({
    fingerprint,outcome,game:outcome==='solved'?'sudoku':'chess',mode:outcome==='solved'?'puzzle':'solo',at:new Date(2026,2,day,23,58).getTime(),
  });
  const entries=[fake(5,'a','win'),fake(6,'b','loss'),fake(12,'c','solved'),fake(12,'d','draw')];
  assert.equal(weeklyClubProgress(entries,date).length,7);
  assert.deepEqual(weeklyClubProgress(entries,date).map(({matches,solved})=>[matches,solved]),[[1,0],[0,0],[0,0],[0,0],[0,0],[0,0],[1,1]]);
});

test('teacher correction revises the same activity without double counting or moving its date',()=>{
  const storage = new Map<string,string>();
  const original = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),
  }});
  try{
    const match={id:'online-match',game:'chess',mode:'online'} as const;
    recordClubProgress({...match,outcome:'win'});
    const date=readClubProgress()[0].at;
    recordClubProgress({...match,outcome:'loss'},true);
    assert.equal(readClubProgress().length,1);
    assert.equal(readClubProgress()[0].at,date);
    assert.equal(summarizeClubProgress(readClubProgress()).wins,0);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});
