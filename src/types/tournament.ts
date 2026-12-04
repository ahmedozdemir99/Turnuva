export type GameType = 'mangala' | 'satranc' | 'pentago' | 'koridor' | 'sudoku' | 'kendoku' | 'apartman' | 'resfebe' | 'doner-sira' | 'yol-yarisi' | 'abluka' | 'kulami' | 'kure' | 'dama' | 'dokuz-tas' | 'nim' | 'reversi' | 'uc-tas' | 'nokta-kutu' | 'diger';

export type TournamentFormat = 'swiss' | 'elimination';

export type TournamentStatus = 'active' | 'completed';

export interface ScoringRule {
  win: number;
  draw: number;
  loss: number;
  allowDraw: boolean;
}

export interface PlayerEntry {
  id: string;
  name: string;
  classroom: string;
  seed: number;
}

export interface MatchResult {
  winnerId: string | null;
  isDraw: boolean;
  isBye: boolean;
  scoreP1?: number;
  scoreP2?: number;
  recordedAt: string;
}

export interface Match {
  id: string;
  roundNumber: number;
  boardNumber: number;
  player1Id: string | null;
  player2Id: string | null;
  status: 'pending' | 'completed';
  result?: MatchResult;
  nextMatchId?: string;
  nextMatchSlot?: 1 | 2;
  loserNextMatchId?: string;
  loserNextMatchSlot?: 1 | 2;
  isThirdPlaceMatch?: boolean;
}

export interface Round {
  roundNumber: number;
  name: string;
  matches: Match[];
  createdAt: string;
}

export interface PodiumEntry {
  rank: 1 | 2 | 3;
  playerId: string;
  playerName: string;
  classroom: string;
  points: number;
  wins: number;
  buchholz: number;
}

export interface Tournament {
  id: string;
  title: string;
  schoolOrClass: string;
  gameType: GameType;
  customGameName?: string;
  format: TournamentFormat;
  status: TournamentStatus;
  totalRounds: number;
  currentRound: number;
  scoring: ScoringRule;
  players: PlayerEntry[];
  withdrawnPlayerIds?: string[];
  rounds: Round[];
  winnerId: string | null;
  podium: PodiumEntry[];
  createdAt: string;
  completedAt?: string;
}

export interface StandingRow {
  rank: number;
  player: PlayerEntry;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  points: number;
  buchholz: number;
  medianBuchholz: number;
  sonnebornBerger: number;
  scoreDiff: number;
  whiteCount: number;
  blackCount: number;
  form: ('W' | 'D' | 'L' | 'B')[];
}

export interface GameStatBreakdown {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  titles: number;
}

export interface PlayerCareerStats {
  nameKey: string;
  name: string;
  classroom: string;
  tournamentsPlayed: number;
  championships: number;
  podiums: number;
  totalMatches: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  rating: number;
  byGame: Record<GameType, GameStatBreakdown>;
  recentTournaments: {
    id: string;
    title: string;
    gameType: GameType;
    rank: number;
    points: number;
    date: string;
    status: TournamentStatus;
  }[];
}
