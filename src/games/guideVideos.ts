import type { GameType } from '../types/tournament';

type YouTubeGuide = { id: string; publisher: string; language?: 'İngilizce' };
type LocalGuide = { file: string };
export type GuideVideo = YouTubeGuide | LocalGuide;

export const guideVideos = {
  satranc: { id: 'hXQyoj-tflQ', publisher: 'Türkiye Satranç Federasyonu' },
  mangala: { id: 'c4MOBvbHGcs', publisher: 'Oyuncu Zeka' },
  dama: { id: 'HTtAezUb8P8', publisher: 'Nasıl Oynanır' },
  'dokuz-tas': { id: 'eu9KhsbZJno', publisher: 'İsmâil Hakkı Feyzioğlu' },
  nim: { id: 'feHiK366SJk', publisher: 'UCL Department of Mathematics', language: 'İngilizce' },
  reversi: { id: '5qxvN6NISPQ', publisher: 'Safiye Büşra Veyseloğlu' },
  'uc-tas': { id: 'rmrWqwx9ZJs', publisher: 'İsmâil Hakkı Feyzioğlu' },
  'nokta-kutu': { id: 'hQdQWxQk8_A', publisher: 'Triple S Games', language: 'İngilizce' },
  'doner-sira': { file: '/games/playthroughs/doner-sira.mp4' },
  'yol-yarisi': { file: '/games/playthroughs/yol-yarisi.mp4' },
  sudoku: { id: 'ATkXSGthdQg', publisher: 'Zeka Oyunları – Fatih Öğretmen' },
  kendoku: { id: 'iddz-Oc2PhY', publisher: 'Türk Beyin Takımı' },
  apartman: { id: 'cjydXdnTS0o', publisher: 'Elif Ecrin' },
  resfebe: { id: 'v2IEqwXdEDc', publisher: 'Sümeyya Avcı' },
  pentago: { id: '4gPNPpha4xQ', publisher: 'Oyuncu Zeka' },
  koridor: { id: 'jmklxJ9HtYI', publisher: 'Turbo Zeka' },
  abluka: { id: 'faafsi0tIh8', publisher: 'Rehberlik Değirmeni' },
  kulami: { id: 'aw8Gb_zpKO8', publisher: 'Oyuncu Zeka' },
  kure: { id: '6kQo6TpdJ3g', publisher: 'Aşkın Sağlam' },
} satisfies Record<Exclude<GameType, 'diger'>, GuideVideo>;
