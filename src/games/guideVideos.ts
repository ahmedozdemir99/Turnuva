import type { GameType } from '../types/tournament';

import type { YouTubeSource } from './YouTubeVideo';
type GuideLesson = YouTubeSource & { title: string; description: string };
export type GuideSeries = { lessons: readonly [GuideLesson, ...GuideLesson[]] };
export type GuideVideo = YouTubeSource | GuideSeries;

export const guideVideos = {
  satranc: { lessons: [
    { id: 'yn9kfEyRMWI', publisher: 'Satranç Okulu', title: 'Tahta ve taşların dizilişi', description: 'Tahtayı doğru çevir, taşları tanı ve başlangıç konumunu kur.' },
    { id: 'anOwHQQl6ho', publisher: 'KuppaKızı', title: 'Taşların hareketi ve taş alma', description: 'Altı taşın nasıl hareket ettiğini öğren; piyonun çapraz taş aldığına dikkat et.' },
    { id: 'DTf1K4Tz4o4', publisher: 'QR SATRANÇ', title: 'Şah, mat ve pat', description: 'Şah tehdidine bakarak mat ile patı ayırt et; hangi durumda oyun berabere biter?' },
    { id: 'RzorjPvFCtA', publisher: 'Satranç Şövalyeleri', title: 'Rok, terfi ve geçerken alma', description: 'Üç özel hamlenin hangi koşullarda yapılabildiğini örneklerle gör.' },
    { id: 'e3kBjuBWQ4k', publisher: 'Türkiye Satranç Federasyonu', title: 'Açılışta ilk hamleler', description: 'Merkezi kontrol etmenin, taşları geliştirmenin ve şahı güvene almanın neden önemli olduğunu öğren.' },
    { id: 'MJJict_GKug', publisher: 'Chesscom Türkçe', title: 'Baştan sona örnek maç', description: 'Paul Morphy’nin Opera Partisi’nde açılıştan mata kadar bir maçı hamle hamle izle.' },
  ] },
  mangala: { id: 'c4MOBvbHGcs', publisher: 'Oyuncu Zeka' },
  dama: { id: 'HTtAezUb8P8', publisher: 'Nasıl Oynanır' },
  'dokuz-tas': { id: 'eu9KhsbZJno', publisher: 'İsmâil Hakkı Feyzioğlu' },
  nim: { id: 'f-YtQa7QmHU', publisher: 'Hasan Topdemir' },
  reversi: { id: '5qxvN6NISPQ', publisher: 'Safiye Büşra Veyseloğlu' },
  'uc-tas': { id: 'rmrWqwx9ZJs', publisher: 'İsmâil Hakkı Feyzioğlu' },
  'nokta-kutu': { id: 'mRoPTa_ehOU', publisher: 'Gostil Ailesi' },
  'doner-sira': null,
  'yol-yarisi': null,
  sudoku: { id: 'ATkXSGthdQg', publisher: 'Zeka Oyunları – Fatih Öğretmen' },
  kendoku: { id: 'iddz-Oc2PhY', publisher: 'Türk Beyin Takımı' },
  apartman: { id: 'cjydXdnTS0o', publisher: 'Elif Ecrin' },
  resfebe: { id: 'v2IEqwXdEDc', publisher: 'Sümeyya Avcı' },
  pentago: { id: '4gPNPpha4xQ', publisher: 'Oyuncu Zeka' },
  koridor: { id: 'jmklxJ9HtYI', publisher: 'Turbo Zeka' },
  abluka: { id: 'faafsi0tIh8', publisher: 'Rehberlik Değirmeni' },
  kulami: { id: 'aw8Gb_zpKO8', publisher: 'Oyuncu Zeka' },
  kure: { id: '6kQo6TpdJ3g', publisher: 'Aşkın Sağlam' },
} satisfies Record<Exclude<GameType, 'diger'>, GuideVideo | null>;
