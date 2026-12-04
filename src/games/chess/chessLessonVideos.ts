import type { YouTubeSource } from '../YouTubeVideo';

type ChessLessonVideo = YouTubeSource & { title: string };
const federation = 'Türkiye Satranç Federasyonu';

export const chessLessonVideos: Readonly<Partial<Record<string, ChessLessonVideo>>> = {
  'piyon-hareketi': { id: 'YVBEO6Rvm7w', title: 'Piyonun hareketi', publisher: federation },
  'kale-hareketi': { id: 'TQk05pXoVgM', title: 'Kalenin hareketi', publisher: federation },
  'fil-hareketi': { id: 'EUFEXm133DU', title: 'Filin hareketi', publisher: 'Satranç Okulu' },
  'at-hareketi': { id: 'sKDz1EtY45s', title: 'Atın hareketi', publisher: federation },
  'vezir-hareketi': { id: 'b-HIVzGjAHM', title: 'Vezirin hareketi', publisher: federation },
  'sah-hareketi': { id: 'El2VawCpTQc', title: 'Şahın hareketi', publisher: 'Öğretmen Algül' },
  'tas-degeri': { id: '9w7E0mF2qXM', title: 'Taş değişimleri ve değerleri', publisher: federation },
  'sah-ve-mat': { id: 'pw3eXtRACqI', title: 'Şah çekmek ve mat etmek', publisher: federation },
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
  'merdiven-mati': { id: 'vyRm_owWBWQ', title: 'Merdiven matı', publisher: federation },
  'vezir-mati': { id: '1gusvOf3pEg', title: 'Vezir matı', publisher: federation },
  'kale-mati': { id: 'JRleu1_iCzw', title: 'Kale matı', publisher: federation },
  pat: { id: 'm2PbXrsl0vo', title: 'Pat', publisher: federation },
};
