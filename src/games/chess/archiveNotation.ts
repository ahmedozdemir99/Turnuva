import { chessPosition, type Action, type Outcome } from '../boardGames.ts';

/** Use the verified match outcome, including a timeout or organizer decision. */
export function archiveChessPgn(moves: Action[], outcome: Outcome): string {
  const chess = chessPosition(moves);
  chess.setHeader('Event','Oyun Kulübü');
  chess.setHeader('White','Beyaz');
  chess.setHeader('Black','Siyah');
  chess.setHeader('Result',outcome==='draw'?'1/2-1/2':outcome===0?'1-0':outcome===1?'0-1':'*');
  return chess.pgn({maxWidth:80,newline:'\n'});
}
