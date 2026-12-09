import test from 'node:test';
import assert from 'node:assert/strict';
import { studentTournamentProgress } from './tournamentProgress.ts';
import type {LiveView} from './liveClient';

test('teacher progress uses only a selected player’s completed fixtures and follows round order',()=>{
  const list:LiveView['matches']=[
    {id:'r4m1',round:4,players:[4,1],status:'done',winner:4},
    {id:'r1m1',round:1,players:[1,2],status:'done',winner:1},
    {id:'r3m1',round:3,players:[1,3],status:'done',winner:null},
    {id:'r2m1',round:2,players:[3,4],status:'done',winner:3},
    {id:'r5m1',round:5,players:[1,5],status:'active'},
  ];
  const stats=studentTournamentProgress(list,1);
  assert.deepEqual(stats.games.map(row=>[row.round,row.total]),[[1,1],[3,1.5],[4,1.5]]);
  assert.deepEqual(stats.counts,{win:1,draw:1,loss:1});
  assert.deepEqual(studentTournamentProgress(list,5).games,[]);
});
