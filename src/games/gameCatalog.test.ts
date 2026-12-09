import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { gameCatalog, clubGameUrl, clubGuideUrl, findClubGame, readGuideRoute } from './gameCatalog';
import { gameGuides, tableOnlyGames } from './gameGuides';
import { guideVideos } from './guideVideos';

test('home gallery and browser-playable guides contain the same unique games', () => {
  const expected = Object.keys(gameGuides).filter(id=>!tableOnlyGames.some(value=>value===id));
  const listed = gameCatalog.map(item=>item.photo);
  assert.equal(new Set(listed).size,listed.length);
  assert.deepEqual([...listed].sort(),expected.sort());
  for (const item of gameCatalog) {
    assert.equal(findClubGame(item.id)?.photo,item.photo);
    const url=new URL(clubGameUrl(item.id),'https://example.com');
    assert.ok(item.id==='chess'?url.searchParams.has('satranc'):url.searchParams.get('oyun')===item.id);
  }
});

test('every guide has a separate video route and a valid source descriptor', () => {
  for (const id of Object.keys(gameGuides) as (keyof typeof gameGuides)[]) {
    const source = guideVideos[id];
    const url=new URL(clubGuideUrl(id,true),'https://example.com');
    assert.equal(readGuideRoute(url.searchParams.get('rehber'),null),id);
    assert.equal(url.searchParams.get('video'),'1');
    assert.equal(url.hash,'#video-anlatim');
    if ('file' in source) assert.ok(existsSync('public'+source.file),source.file);
    else assert.match(source.id,/^[A-Za-z0-9_-]{11}$/);
  }
  assert.equal(readGuideRoute('1','path'),'yol-yarisi');
  assert.equal(readGuideRoute('__proto__',null),'satranc');
});
