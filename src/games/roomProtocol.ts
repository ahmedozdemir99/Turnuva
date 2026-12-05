import type { Action, BoardGame, MangalaStones, Player } from './boardGames.ts';
import type { ChessClockState } from './chess/chessClock.ts';

export interface RoomSnapshot {
  code: string;
  game: BoardGame;
  ready: boolean;
  moves: Action[];
  mangalaStones?: MangalaStones;
  clock?: ChessClockState;
  serverNow?: number;
}

export interface RoomSession {
  code: string;
  token: string;
  side: Player;
  game: BoardGame;
}
