import { BrickWall, Calculator, Dices, Grid2X2, Layers2, Coins, Square, Shapes, CircleDot, LayoutGrid, Puzzle, Route, Swords, Type } from 'lucide-react';
import type { GameType } from '../types/tournament';
import type { BoardGame } from './boardGames';
import type { PuzzleKind } from './puzzles';
import { gameGuides } from './gameGuides';
import type { GuideGame } from './GameGuide';

export const gameCatalog = [
  { id: 'chess', photo: 'satranc', name: 'Satranç', icon: Swords, tone: 'violet' },
  { id: 'mangala', photo: 'mangala', name: 'Mangala', icon: Dices, tone: 'amber' },
  { id: 'dama', photo: 'dama', name: 'Türk Daması', icon: Layers2, tone: 'sky' },
  { id: 'dokuz-tas', photo: 'dokuz-tas', name: 'Dokuz Taş', icon: CircleDot, tone: 'pink' },
  { id: 'nim', photo: 'nim', name: 'Nim', icon: Coins, tone: 'amber' },
  { id: 'reversi', photo: 'reversi', name: 'Reversi', icon: CircleDot, tone: 'teal' },
  { id: 'uc-tas', photo: 'uc-tas', name: 'Üç Taş', icon: Shapes, tone: 'pink' },
  { id: 'nokta-kutu', photo: 'nokta-kutu', name: 'Nokta ve Kutu', icon: Square, tone: 'indigo' },
  { id: 'orbit', photo: 'doner-sira', name: 'Döner Sıra', icon: Grid2X2, tone: 'rose' },
  { id: 'path', photo: 'yol-yarisi', name: 'Yol Yarışı', icon: Route, tone: 'sky' },
  { id: 'sudoku', photo: 'sudoku', name: 'Sudoku', icon: LayoutGrid, tone: 'teal' },
  { id: 'kendoku', photo: 'kendoku', name: 'Kendoku', icon: Calculator, tone: 'indigo' },
  { id: 'apartman', photo: 'apartman', name: 'Apartmanlar', icon: BrickWall, tone: 'orange' },
  { id: 'rebus', photo: 'resfebe', name: 'Resfebe', icon: Type, tone: 'pink' },
] satisfies { id: BoardGame | PuzzleKind | 'rebus'; name: string; icon: typeof Puzzle; tone: string; photo: Exclude<GameType, 'diger'> }[];
export type ClubGameId = typeof gameCatalog[number]['id'];

export function findClubGame(id: string | null) {
  const route = id === 'resfebe' ? 'rebus' : id === 'satranc' ? 'chess' : id;
  return gameCatalog.find(game => game.id === route);
}
export function clubGameUrl(id: ClubGameId) {
  return id === 'chess' ? '/?satranc=oyna' : '/?oyun=' + id;
}

export function clubGuideUrl(game: GuideGame, video = false) {
  return '/?rehber=' + game + (video ? '&video=1#video-anlatim' : '');
}
export function readGuideRoute(value: string | null, legacyGame: string | null): GuideGame {
  if (value && Object.hasOwn(gameGuides, value)) return value as GuideGame;
  return findClubGame(legacyGame)?.photo ?? 'satranc';
}
