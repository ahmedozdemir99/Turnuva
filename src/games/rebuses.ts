import type { Difficulty } from './boardGames';
import { originalRebuses } from './originalRebuses';

export interface RebusCard {
  id: string;
  page?: 6 | 7;
  answer: string;
  alternatives?: string[];
  alt: string;
  hint: string;
  approach: string;
  explanation: string;
}

export const rebusSource = {
  authors: 'Ayşe Alkan, Hüseyin Mertol ve Gamze Mertol',
  year: 2020,
  title: 'Özel Yetenekli Öğrencilerin Bilişim Teknolojileri Derslerinde Bir Farklılaştırma Örneği Olarak Resfebenin Kullanımı',
  pdf: 'https://dergipark.org.tr/tr/download/article-file/1006293',
  license: 'https://creativecommons.org/licenses/by-nc/4.0/deed.tr',
};

export const rebuses: Record<Difficulty, RebusCard[]> = {
  easy: [
    {
      id: 'kulaklik', page: 6, answer: 'kulaklık',
      alt: 'Bir kulak resmi ve ardından artı LIK harfleri.',
      hint: 'Resmin adını tek kelime olarak söyle.',
      approach: 'Resmin adından sonra LIK ekini oku.',
      explanation: 'KULAK + LIK → KULAKLIK.',
    },
    {
      id: 'kasa', page: 6, answer: 'kasa',
      alt: 'Pazusunu gösteren bir kol ve ardından artı A harfi.',
      hint: 'Kolun tamamına değil, özellikle belirginleşen bölümüne bak.',
      approach: 'Kasın adının sonuna A harfini getir.',
      explanation: 'KAS + A → KASA. Buradaki anlamı bilgisayarın dış kutusu.',
    },
    {
      id: 'ses-karti', page: 7, answer: 'ses kartı',
      alt: 'Ses dalgası işareti ve elde tutulan bir kartpostal arasında artı işareti.',
      hint: 'Soldaki simge bir şeyi işitmeyi çağrıştırıyor.',
      approach: 'Kartpostalı kısaltarak ikinci sözcüğü oluştur.',
      explanation: 'SES + KART → SES KARTI.',
    },
    ...originalRebuses.easy,
  ],
  normal: [
    {
      id: 'modem', page: 6, answer: 'modem',
      alt: 'MO harfleri ve bir bardak koyu çay.',
      hint: 'İçeceğin adına değil, çayın nasıl hazırlandığına odaklan.',
      approach: 'Çayın yoğunluğunu anlatan üç harfli sözcüğü MO’ya ekle.',
      explanation: 'MO + DEM → MODEM. Çayın demlenmesi DEM parçasını veriyor.',
    },
    {
      id: 'ekran-karti', page: 7, answer: 'ekran kartı',
      alt: 'Bir monitör ve elde tutulan kartpostal arasında artı işareti.',
      hint: 'Cihazın tümünün adı yerine görüntü veren yüzeyin adını düşün.',
      approach: 'İki parçayı bir donanım adı olarak birleştir.',
      explanation: 'EKRAN + KART → EKRAN KARTI.',
    },
    {
      id: 'akilli-tahta', page: 7, answer: 'akıllı tahta',
      alt: 'Beyni görünen bir baş silüeti, artı LI harfleri ve dizilmiş kesilmiş odun parçaları.',
      hint: 'Baş silüeti düşünme yetisini simgeliyor.',
      approach: 'İlk resmin adını LI ile birleştir. Kesilmiş tahtalar ikinci sözcüğü verir.',
      explanation: 'AKIL + LI + TAHTA → AKILLI TAHTA.',
    },
    {
      id: 'tablet', page: 7, answer: 'tablet',
      alt: 'Bir klavyede Tab tuşu, artı LE harfleri ve bir parça çiğ et.',
      hint: 'Klavyenin tamamını değil, görseldeki tek tuşu oku.',
      approach: 'Son iki parçadaki E harfini bir kez oku.',
      explanation: 'TAB + LE + ET birleşirken ortak E sesi bir kez okunur → TABLET.',
    },
    ...originalRebuses.normal,
  ],
  hard: [
    {
      id: 'ekran', page: 6, answer: 'ekran',
      alt: 'Üzerinde çikolata olan küçük pastalarla ters çevrilmiş bir nar yan yana.',
      hint: 'Meyvenin yönü bir okuma talimatı.',
      approach: 'Pastanın adının ilk iki harfini al, ardından meyvenin adını tersten oku.',
      explanation: 'Ekler pastasından EK alınır. NAR tersten RAN olur. EK + RAN → EKRAN.',
    },
    {
      id: 'islemci', page: 6, answer: 'işlemci',
      alternatives: ['merkezi işlemci'],
      alt: 'İki kesir çarpılıyor, ardından artı Cİ harfleri geliyor.',
      hint: 'Kesirlerin sonucu yerine gösterilen matematik eylemini adlandır.',
      approach: 'Kesirlerin arasındaki işaret bir matematik işlemini gösteriyor. Cİ parçasını sona ekle.',
      explanation: 'Görselin temsil ettiği İŞLEM ile Cİ birleşir → İŞLEMCİ.',
    },
    {
      id: 'bilgisayar', page: 7, answer: 'bilgisayar',
      alt: 'İçinde dişliler olan bir baş silüeti, rakamların bulunduğu bir kart ve yanında I harfi olan bir arı.',
      hint: 'Üç görseli sırayla çöz. Her görselin sözcüğünün tamamı kullanılmıyor.',
      approach: 'Baş görselini BİLGİ diye oku. Sayı ve arı görsellerinin son seslerini ayır.',
      explanation: 'BİLGİ + SAYI sözcüğünden SAY + ARI sözcüğünden AR → BİLGİSAYAR.',
    },
    {
      id: 'leptop', page: 7, answer: 'laptop',
      alternatives: ['leptop', 'dizüstü bilgisayar'],
      alt: 'Parmakları aşağı bakan bir el, artı P harfi ve renkli bir top.',
      hint: 'Elin yönü, sözcüğü tersten okumanı istiyor.',
      approach: 'Ters okunan ilk sözcüğe P’yi ve yuvarlak nesnenin adını ekle.',
      explanation: 'EL tersten LE olur. LE + P + TOP, kaynakta LEPTOP yazımını verir. Yaygın yazım LAPTOP’tur.',
    },
    ...originalRebuses.hard,
  ],
};

export function normalizeAnswer(answer: string) {
  return answer.normalize('NFC').toLocaleLowerCase('tr-TR').replace(/[^\p{L}]/gu, '');
}

export function matchesRebusAnswer(card: RebusCard, input: string) {
  const comparable = (value: string) => normalizeAnswer(value).normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
  const answer = comparable(input);
  return Boolean(answer) && [card.answer, ...(card.alternatives ?? [])].some((candidate) => comparable(candidate) === answer);
}
