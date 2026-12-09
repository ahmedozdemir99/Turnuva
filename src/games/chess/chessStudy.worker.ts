import { Chess } from 'chess.js';
import { searchChess } from './chessComputer';
self.onmessage=(event:MessageEvent<string>)=>{
  try{
    const game=new Chess(event.data);
    const answer=searchChess(game,'hard',650);
    self.postMessage(answer);
  }catch{self.postMessage({move:undefined,depth:0,nodes:0})}
};
