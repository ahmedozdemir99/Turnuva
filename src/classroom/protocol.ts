import type { BoardGame, Player } from '../games/boardGames.ts';
import { classicTitles } from '../games/classicGames.ts';

export const gameNames = {
  chess: 'Satranç', mangala: 'Mangala', dama: 'Türk Daması', 'dokuz-tas': 'Dokuz Taş',
  orbit: 'Döner Sıra', path: 'Yol Yarışı', sudoku: 'Sudoku', kendoku: 'Kendoku',
  apartman: 'Apartmanlar', rebus: 'Resfebe', ...classicTitles,
} as const;
export const outcomeNames = {
  win: 'Galibiyet', loss: 'Yenilgi', draw: 'Beraberlik', solved: 'Çözüldü', revealed: 'Çözüm gösterildi',
} as const;
export const modeNames = { solo: 'Bilgisayara karşı', online: 'Çevrimiçi', puzzle: 'Bulmaca' } as const;

export type GameResult = {
  id: string;
  game: keyof typeof gameNames;
  outcome: keyof typeof outcomeNames;
  mode: keyof typeof modeNames;
};

export type ClassroomSession = { role: 'teacher' } | { role: 'student'; id: string; name: string } | null;
export type Student = { id: string; name: string };
export type ClassroomReport = {
  students: (Student & { lastLoginAt?: number | null })[];
  rooms: RoomActivity[];
  totals: (Omit<GameResult, 'id'> & { studentId: string; count: number })[];
  latest: (GameResult & { studentId: string; at: number })[];
};

export type RoomActivity = {
  code: string;
  game: BoardGame;
  studentIds: [string | null, string | null];
  ready: boolean;
  moveCount: number;
  outcome: Player | 'draw' | null;
  updatedAt: number;
  expiresAt: number;
};
