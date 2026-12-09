import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeGameBackup, encodeGameBackup, gameArchiveKey, restoreGameBackup, saveGameArchive} from '../src/games/gameArchive';

test('PGN yedeği güvenli biçimde geri gelir ve var olan kayıtların üzerine yazılmaz', () => {
  const items = new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(id:string)=>items.get(id)??null,
    setItem:(id:string,v:string)=>{items.set(id,v);},
    removeItem:(id:string)=>{items.delete(id);},
  }});
  try {
    saveGameArchive({id:'room-secret:abc',game:'chess',mode:'online',outcome:'white',pgn:'1. e4 1-0',at:200});
    const raw=encodeGameBackup();
    assert.equal(raw.includes('room-secret'),false);
    const saved=decodeGameBackup(raw);
    assert.equal(saved[0].pgn,'1. e4 1-0');
    assert.equal(restoreGameBackup(saved),0);
    items.delete(gameArchiveKey);
    assert.equal(restoreGameBackup(saved),1);
    const previous=items.get(gameArchiveKey);
    assert.throws(()=>decodeGameBackup(raw.replace('"version":1','"version":2')),/geçersiz/);
    assert.equal(items.get(gameArchiveKey),previous);
    items.set(gameArchiveKey,'not a valid archive');
    assert.throws(()=>restoreGameBackup(saved));
    assert.equal(items.get(gameArchiveKey),'not a valid archive');
  } finally {
    Reflect.deleteProperty(globalThis,'localStorage');
  }
});
