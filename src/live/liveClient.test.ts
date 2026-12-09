import assert from 'node:assert/strict';
import test from 'node:test';
import { activeTournament, liveUrl, seatLabel } from './liveClient';

test('spectator links have no secret, and player capabilities only appear in the URL fragment', () => {
  const origin='https://club.example.test';
  const viewer=new URL(liveUrl(origin,'demo-id'));
  assert.equal(viewer.searchParams.get('turnuva'),'canli');
  assert.equal(viewer.searchParams.get('id'),'demo-id');
  assert.equal(viewer.hash,'');
  const player=new URL(liveUrl(origin,'demo-id','a+test=?token'));
  assert.equal(new URLSearchParams(player.hash.slice(1)).get('token'),'a+test=?token');
  assert.equal(player.search,viewer.search);
});

test('active tournaments poll, completed or cancelled tournaments do not', () => {
  assert.equal(activeTournament('waiting'),true);
  assert.equal(activeTournament('active'),true);
  assert.equal(activeTournament('finished'),false);
  assert.equal(activeTournament('cancelled'),false);
  assert.equal(seatLabel(1),'OY-01');
  assert.equal(seatLabel(16),'OY-16');
  assert.equal(seatLabel(0),'BAY');
});

test('podium shares places on ties and leaves no fake third-place winner', async () => {
  const {liveStandings}=await import('./liveClient.ts');
  const rows=[{player:2,played:3,points:3},{player:1,played:3,points:2},{player:3,played:3,points:2},{player:4,played:3,points:1}];
  assert.deepEqual(liveStandings(rows).map(x=>x.place),[1,2,2,4]);
});
