import type { YouTubeSource } from '../YouTubeVideo';

type ChessLessonVideo = YouTubeSource & { title: string };
const federation = 'Türkiye Satranç Federasyonu';

export const chessLessonVideos: Readonly<Partial<Record<string, ChessLessonVideo>>> = {
  merkez: { id: 'e3kBjuBWQ4k', title: 'Açılış ilkeleri', publisher: federation },
  gelisim: { id: 'liLiTkr8eW8', title: 'Taşları geliştirmek', publisher: 'Burak Biçer' },
  rok: { id: 'iKpSScgqYOo', title: 'Rok hamlesi', publisher: federation },
  'gecerek-alma': { id: 'doEIhQun54I', title: 'Piyon terfisi ve geçerken alma', publisher: federation },
  italyan: { id: 'K-6lOj2zGC0', title: 'İtalyan Açılışı', publisher: federation },
  ispanyol: { id: 'CDc4e5Yc_Bc', title: 'İspanyol Açılışı', publisher: federation },
  sicilya: { id: 'sc2Vu_rtxFQ', title: 'Sicilya Savunması', publisher: federation },
  'vezir-gambiti': { id: 'rOm4S0euA-0', title: 'Vezir Gambiti', publisher: federation },
  catal: { id: 'FI1qOBGIEKA', title: 'Çatal taktiği', publisher: federation },
  acmaz: { id: 'ho6bQi_kRzc', title: 'Açmaz taktiği', publisher: federation },
  sis: { id: 'gHIqJqYuiX0', title: 'Şiş taktiği', publisher: federation },
  'acilan-sah': { id: 'ahFB9utyOEs', title: 'Açarak saldırı taktiği', publisher: federation },
  'arka-sira': { id: '8vaSkJ1TChs', title: 'Arka sıra matı', publisher: 'bakanchess' },
  karsilik: { id: 'PQOTaCUuf68', title: 'Opozisyon', publisher: federation },
  terfi: { id: 'SD4fWB4j03w', title: 'Rok ve piyonun dönüşümü', publisher: 'Satranç Okulu' },
  'kale-mati': { id: 'JRleu1_iCzw', title: 'Kale matı', publisher: federation },
  pat: { id: 'm2PbXrsl0vo', title: 'Pat', publisher: federation },
};
