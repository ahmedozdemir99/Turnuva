import type { GameType } from '../types/tournament';

export interface GameMeta {
  id: GameType;
  label: string;
  shortDesc: string;
  firstSideLabel: string;
  secondSideLabel: string;
  scoreUnitLabel: string;
  imagePath: string | null;
  accentBg: string;
  accentText: string;
}

export const GAMES: Record<GameType, GameMeta> = {
  mangala: {
    id: 'mangala',
    label: 'Mangala',
    shortDesc: 'Geleneksel Türk strateji ve kuyu-hazine oyunu',
    firstSideLabel: '1. Oyuncu',
    secondSideLabel: '2. Oyuncu',
    scoreUnitLabel: 'Hazine Taşı',
    imagePath: '/src/assets/images/game_mangala_1796332014465.jpg',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-800',
  },
  satranc: {
    id: 'satranc',
    label: 'Satranç',
    shortDesc: 'Klasik 64 kare strateji ve açılış disiplini',
    firstSideLabel: 'Beyaz',
    secondSideLabel: 'Siyah',
    scoreUnitLabel: 'Puan',
    imagePath: '/src/assets/images/game_satranc_1796332016700.jpg',
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-800',
  },
  pentago: {
    id: 'pentago',
    label: 'Pentago',
    shortDesc: 'Dönen 4 bloklu beşli sıra kurma oyunu',
    firstSideLabel: 'Beyaz Taş',
    secondSideLabel: 'Siyah Taş',
    scoreUnitLabel: 'Set Skoru',
    imagePath: '/src/assets/images/game_pentago_1796332016314.jpg',
    accentBg: 'bg-blue-50',
    accentText: 'text-blue-800',
  },
  koridor: {
    id: 'koridor',
    label: 'Koridor',
    shortDesc: 'Engel ve en kısa yol hesaplama stratejisi',
    firstSideLabel: 'Açık Piyon',
    secondSideLabel: 'Koyu Piyon',
    scoreUnitLabel: 'Kalan Engel',
    imagePath: '/src/assets/images/game_koridor_1796332018032.jpg',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-800',
  },
  diger: {
    id: 'diger',
    label: 'Diğer Zeka Oyunu',
    shortDesc: 'Reversi, Q-Bitz, Abluka veya özel okul oyunu',
    firstSideLabel: '1. Oyuncu',
    secondSideLabel: '2. Oyuncu',
    scoreUnitLabel: 'Skor',
    imagePath: null,
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-700',
  },
};

export const GAME_LIST: GameMeta[] = [
  GAMES.mangala,
  GAMES.satranc,
  GAMES.pentago,
  GAMES.koridor,
  GAMES.diger,
];

export function getGameLabel(gameType: GameType, customName?: string): string {
  if (gameType === 'diger' && customName?.trim()) {
    return customName.trim();
  }
  return GAMES[gameType].label;
}
