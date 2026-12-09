import type { BoardGame } from '../games/boardGames';

export type ArchivedTournament = {
  id: string;
  game: BoardGame;
  playerCount: number;
  round: number;
  matches: { id: string; round: number; players: [number, number]; winner: number | null }[];
  standings: { player: number; played: number; points: number }[];
};
export type ArchivedTournamentEntry = ArchivedTournament & { finishedAt: number };
export type ArchivedTournamentCursor = Pick<ArchivedTournamentEntry, 'id' | 'finishedAt'>;
