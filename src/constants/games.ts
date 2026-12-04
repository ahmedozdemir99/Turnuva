import type { GameType } from '../types/tournament.ts';

export interface GameMeta {
  id: GameType;
  label: string;
  shortDesc: string;
  firstSideLabel: string;
  secondSideLabel: string;
  scoreUnitLabel: string;
  imagePath: string;
  accentBg: string;
  accentText: string;
}

function additionalGame(id: GameType, label: string, shortDesc: string, scoreUnitLabel = 'Puan'): GameMeta {
  return { id, label, shortDesc, firstSideLabel: '1. Oyuncu', secondSideLabel: '2. Oyuncu',
    scoreUnitLabel, imagePath: `/games/photos/${id}.webp`, accentBg: 'bg-indigo-50', accentText: 'text-indigo-800' };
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
  abluka: additionalGame('abluka', 'Abluka', 'Alan kullanma ve rakibin yolunu kapatma'),
  kulami: additionalGame('kulami', 'Kulami', 'Taş yerleştirme ve bölge hakimiyeti'),
  kure: additionalGame('kure', 'Küre', 'Taş dizme ve rakibin sırasını kesme'),
  dama: additionalGame('dama', 'Türk Daması', 'Yatay ve dikey taşlarla strateji kurma'),
  'dokuz-tas': additionalGame('dokuz-tas', 'Dokuz Taş', 'Üçlü sıra kurarak rakibin taşını alma'),
  sudoku: additionalGame('sudoku', 'Sudoku', 'Satır, sütun ve kutularda sayıları tamamlama'),
  kendoku: additionalGame('kendoku', 'Kendoku', 'Aritmetik işlem gruplarıyla sayı yerleştirme'),
  apartman: additionalGame('apartman', 'Apartmanlar', 'Görüş ipuçlarıyla bina yüksekliklerini bulma'),
  resfebe: additionalGame('resfebe', 'Resfebe', 'Görsel ve harflerden gizli sözcüğü bulma'),
  'doner-sira': additionalGame('doner-sira', 'Döner Sıra', 'Kayan satırlarda beş taş dizme'),
  'yol-yarisi': additionalGame('yol-yarisi', 'Yol Yarışı', 'Engeller arasında karşı kenara ulaşma'),
  nim: additionalGame('nim', 'Nim', 'Tek yığından taş al; son taşı alan kazanır', 'Set Skoru'),
  reversi: additionalGame('reversi', 'Reversi', 'Rakip disklerini kendi renginize çevirin', 'Taş'),
  'uc-tas': additionalGame('uc-tas', 'Üç Taş', 'Üç taşı hizala veya komşu boş noktaya kaydır', 'Set Skoru'),
  'nokta-kutu': additionalGame('nokta-kutu', 'Nokta ve Kutu', 'Noktaları birleştirerek kutuları kapat', 'Kutu'),
  diger: {
    id: 'diger',
    label: 'Diğer Zeka Oyunu',
    shortDesc: 'Tangram, Q-Bitz veya seçtiğiniz başka bir okul oyunu',
    firstSideLabel: '1. Oyuncu',
    secondSideLabel: '2. Oyuncu',
    scoreUnitLabel: 'Skor',
    imagePath: '/games/photos/diger.webp',
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-700',
  },
};

export const SCHOOL_GAME_IDS: GameType[] = ['satranc', 'mangala', 'pentago', 'abluka', 'kulami', 'kure', 'koridor', 'dama', 'dokuz-tas', 'reversi', 'uc-tas'];
export const PUZZLE_GAME_IDS: GameType[] = ['sudoku', 'kendoku', 'apartman', 'resfebe'];

const orderedGameIds: GameType[] = [
  ...SCHOOL_GAME_IDS, ...PUZZLE_GAME_IDS, 'doner-sira', 'yol-yarisi', 'nim', 'nokta-kutu', 'diger',
];
export const GAME_LIST: GameMeta[] = orderedGameIds.map((id) => GAMES[id]);

export function getGameLabel(gameType: GameType, customName?: string): string {
  if (gameType === 'diger' && customName?.trim()) {
    return customName.trim();
  }
  return GAMES[gameType].label;
}
