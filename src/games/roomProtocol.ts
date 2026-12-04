import type { Action, BoardGame, Player } from './boardGames';
import type { ChessClockState } from './chess/chessClock';

export interface RoomSnapshot {
  code: string;
  game: BoardGame;
  ready: boolean;
  moves: Action[];
  clock?: ChessClockState;
  serverNow?: number;
}

export interface RoomSession {
  code: string;
  token: string;
  side: Player;
  game: BoardGame;
}
