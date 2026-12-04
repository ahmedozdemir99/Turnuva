import type { Action, BoardGame, Player } from './boardGames';

export interface RoomSnapshot {
  code: string;
  game: BoardGame;
  ready: boolean;
  moves: Action[];
}

export interface RoomSession {
  code: string;
  token: string;
  side: Player;
  game: BoardGame;
}
