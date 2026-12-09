import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { clubGamesKey } from './chess/chessClubData';
import { findGameArchiveEntry, gameArchiveKey, readGameArchive, saveGameArchive } from './gameArchive';

function withStorage(run:(items:Map<string,string>)=>void) {
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const items=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>items.get(key)??null, setItem:(key:string,value:string)=>items.set(key,value),
  }});
  try{run(items);}finally{
    if(prior)Object.defineProperty(globalThis,'localStorage',prior);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
}

test('game archive upserts an outcome but keeps original time and chess notation',()=>{
  withStorage(items=>{
    const chess=new Chess();
    for(const move of ['f3','e5','g4','Qh4#'])chess.move(move);
    const pgn=chess.pgn(),at=Date.now()-100;
    const base={id:'synthetic-match',game:'chess',mode:'tournament'} as const;
    saveGameArchive({...base,outcome:'black',pgn,at});
    saveGameArchive({...base,outcome:'draw'});
    saveGameArchive({...base,outcome:'unfinished'});
    const item=findGameArchiveEntry(base.id)!;
    assert.equal(item.outcome,'draw');assert.equal(item.at,at);assert.equal(item.pgn,pgn);
    assert.ok(!items.get(gameArchiveKey)?.includes(base.id));
    assert.equal(readGameArchive().length,1);
  });
});

test('old chess games merge without duplicating identical source ID or hiding other games',()=>{
  withStorage(items=>{
    const pgn='1. e4 e5 2. Nf3 Nc6 *',at=Date.now();
    items.set(clubGamesKey,JSON.stringify([
      {id:'same',pgn,date:new Date(at).toISOString(),label:'Aynı cihaz',result:'Beyaz kazandı'},
      {id:'else',pgn:'1. e4 e5 *',date:new Date(at-100).toISOString(),label:'Aynı cihaz',result:'İnceleme için kaydedildi'},
    ]));
    saveGameArchive({id:'same',game:'chess',mode:'local',outcome:'white',pgn,at});
    saveGameArchive({id:'puzzle',game:'rebus',mode:'puzzle',outcome:'revealed',pgn:'invalid'});
    const list=readGameArchive();
    assert.equal(list.length,3);
    assert.equal(list.filter(r=>r.game==='chess').length,2);
    assert.equal(list.find(r=>r.game==='rebus')?.pgn,undefined);
    assert.equal(list.find(r=>r.pgn===pgn)?.outcome,'white');
  });
});

test('bad local storage is ignored without interrupting the game',()=>{
  withStorage(items=>{
    items.set(gameArchiveKey,'{"broken":}');
    assert.deepEqual(readGameArchive(),[]);
    saveGameArchive({id:'m1',game:'mangala',mode:'local',outcome:'blue'});
    assert.equal(readGameArchive()[0].outcome,'blue');
  });
});
