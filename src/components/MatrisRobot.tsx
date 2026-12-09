import { useState, useRef, useEffect, type FormEvent } from 'react';
import { Send, Sparkles, X, Crown } from 'lucide-react';
import { getGameLabel } from '../constants/games';
import type { GameType } from '../types/tournament';

type KnowledgeEntry = { title: string; desc: string; steps: string[]; tips: string };

const gameGuidesKnowledge: Record<string, KnowledgeEntry> = {
  satranc: {
    title: 'Satranç Kuralları ve Taktikler',
    desc: 'Rakip şahı mat etmek için taşlarınızı merkeze geliştirin, rok yapın ve şah güvenliğini sağlayın.',
    steps: [
      'Beyaz başlar. Taşları ve gideceği kareleri seçin; her taşın hareketi farklıdır (At L çizer, kale düz, fil çapraz, vezir her yöne gider).',
      'Şah çekildiğinde tehdidi ortadan kaldırın. Kuralları sağlandığında rok yapabilir veya geçerek alabilirsiniz.',
      'Piyon son sıraya ulaşınca vezir veya başka bir taşa terfi eder. Rakip şahın yasal kaçışı kalmayınca mat olur.',
    ],
    tips: 'Açılışta merkezi tutun, taşlarınızı erken oyuna sokun ve şahınızı rok ile güvene alın.',
  },
  mangala: {
    title: 'Mangala Kuralları ve Stratejisi',
    desc: 'Hazinende rakibinden daha çok taş biriktirmek için kuyulardaki taşları sırayla dağıtın.',
    steps: [
      'Başlangıçta her kuyuda dört taş var. Kendi dolu kuyunuzu seçin. Taşları saat yönünün tersine sıradaki kuyulara tek tek dağıtın, rakibin hazinesini atlayın.',
      'Son taş hazinene düşerse tekrar oyna. Rakip kuyusundaki son taş sayısını çift yaparsan (2, 4, 6 vb.) o taşları alırsın.',
      'Son taşın kendi boş kuyuna düşerse karşı kuyudaki taşlarla birlikte ikisini de alırsın. Bir taraf boşalınca kalan taşlar kuyuları önce bitenin hazinesine gider.',
    ],
    tips: 'Hazinenize sık sık taş düşürerek ek hamle kazanmaya ve çift yapma fırsatlarını kollayın.',
  },
  dama: {
    title: 'Türk Daması Kuralları',
    desc: 'Rakip taşları alın veya hamle yapamaz duruma getirin.',
    steps: [
      'Normal taşlar çapraz değil, düz hat boyunca (ileri ve yana) birer kare gider.',
      'Taş almak zorunludur. En çok taşı alabileceğiniz zincir hamleyi seçmelisiniz.',
      'Son sıraya varan taş Dama olur. Dama boş hat boyunca ileri, geri ve yana dilediği kadar ilerleyebilir.',
    ],
    tips: 'Rakibin taş almasını zorlaştıracak şekilde taşlarınızı yan yana konumlandırın.',
  },
  'dokuz-tas': {
    title: 'Dokuz Taş Kuralları',
    desc: 'Üçlü (değirmen) diziler kurarak rakibin taşlarını azaltın.',
    steps: [
      '9 taşınızı sırayla tahtadaki boş noktalara yerleştirin.',
      'Aynı çizgi üzerinde 3 taş dizdiğinizde (değirmen) rakibin bir taşını tahtadan alın.',
      'Taşlar yerleşince komşu boş noktalara kaydırın. 3 taşınız kaldığında tahtada dilediğiniz boş noktaya sıçrayabilirsiniz.',
    ],
    tips: 'Değirmen açıp kapatabileceğiniz çiftli tuzaklar kurmaya çalışın.',
  },
  'doner-sira': {
    title: 'Döner Sıra Kuralları',
    desc: 'Satırlar kaydıktan sonra aynı renkte yatay, dikey veya çapraz beşli sıra kurun.',
    steps: [
      'Tahtadaki boş bir kareye taşınızı yerleştirin.',
      'Taş koyduğunuz satır bir kare döner: Mavi sağa, bordo sola kaydırır ve uçtaki taş diğer uca geçer.',
      'Tahta durduğunda aynı renkte beş taşlık sıra kuran kazanır. İki renk aynı anda beşli kurarsa oyun beraberlik olur.',
    ],
    tips: 'Taş koymadan önce satırdaki tüm taşların kaydıktan sonra hangi sütuna geçeceğini hesaplayın.',
  },
  'yol-yarisi': {
    title: 'Yol Yarışı Kuralları',
    desc: 'Engelleri akıllıca yerleştirerek piyonunuzu rakibin son sırasına ilk ulaştırın.',
    steps: [
      'Sıranız geldiğinde ya piyonunuzu komşu boş kareye ilerletin ya da tahtadaki boş bir kareye engel koyun.',
      'Karşı piyon hemen önünüzdeyse arkasındaki açık kareye atlayabilirsiniz.',
      'Altı engelinizi kullanırken her iki oyuncunun da hedef sıraya ulaşabileceği en az bir yolu mutlaka açık bırakın.',
    ],
    tips: 'Bir engelin sadece rakibin yolunu uzatmasına değil, kendi rotanızı tıkamamasına da dikkat edin.',
  },
  nim: {
    title: 'Nim Oyunu Kuralları',
    desc: 'Yığınlardaki taşları alarak son taşı alma hamlesini kendinize bırakın.',
    steps: [
      'Başlangıçta 3, 5 ve 7 taşlık üç yığın bulunur.',
      'Sıranda yalnızca bir yığın seç ve o yığından bir veya daha fazla taş al.',
      'Bütün yığınlardaki son taşı alan oyuncu oyunu kazanır.',
    ],
    tips: 'Rakibe simetrik ve eşit iki yığın bırakırsanız onun hamlelerini diğer yığında eşleyerek kazanabilirsiniz.',
  },
  reversi: {
    title: 'Reversi / Othello Kuralları',
    desc: 'Oyun sonunda kendi renginizde daha çok disk bulundurun.',
    steps: [
      'Orta dört karede iki mavi ve iki bordo diskle başlanır.',
      'Boş kareye taş koyarak arada kalan rakip disklerini kendi renginize çevirin.',
      'Hamlesi olmayan oyuncu pas geçer. İki taraf da hamle yapamazsa diskler sayılır.',
    ],
    tips: 'Köşe kareleri ele geçirmek oyunun kaderini belirler, çünkü köşeler asla çevrilemez.',
  },
  'uc-tas': {
    title: 'Üç Taş Kuralları',
    desc: 'Üç taşınızı bir düz çizgide hizalayın.',
    steps: [
      'İki oyuncu üçer taşı boş noktalara sırayla koyar.',
      'Taşlar yerleşince çizgiler boyunca hemen yanındaki boş noktaya kaydırın.',
      'Yatay, dikey veya çapraz üçlü dizen kazanır.',
    ],
    tips: 'Merkez noktayı ve köşeleri ustaca kullanarak rakibin önünü tıkamalısınız.',
  },
  'nokta-kutu': {
    title: 'Nokta ve Kutu Kuralları',
    desc: 'Çizgileri birleştirerek kutuları kapatın ve en çok kutuyu kazanın.',
    steps: [
      'İki komşu nokta arasına sırayla bir çizgi çekin.',
      'Bir kutunun 4. kenarını tamamlayan oyuncu kutunun sahibi olur ve yeniden oynamaya hak kazanır.',
      'Tüm kutular dolduğunda en çok kutusu olan kazanır.',
    ],
    tips: 'Üç kenarı dolu kutuları rakibe vermemek için uzun zincir fedaları hesaplayın.',
  },
  sudoku: {
    title: 'Sudoku Kuralları',
    desc: '9x9 ızgarayı kurallara uygun şekilde rakamlarla doldurun.',
    steps: [
      'Her satır, sütun ve 3x3 kutuya 1 ile 9 arasındaki rakamları birer kez yerleştirin.',
      'Verilen ipucu sayılarını değiştiremezsiniz.',
    ],
    tips: 'Önce en çok rakamı içeren satır ve sütunlardan eksik sayıları taramaya başlayın.',
  },
  kendoku: {
    title: 'Kendoku Kuralları',
    desc: 'Kafesleri aritmetik işlemlerle ve rakam tekrarsız doldurun.',
    steps: [
      'Her satır ve sütunda sayılar birer kez kullanılmalıdır.',
      'Kesikli çizgili her kafesteki sayılar, köşede yazan hedef sonucu (+, -, ×, ÷) vermelidir.',
    ],
    tips: 'Tek hücreli kafeslerden başlayın ve büyük çarpma kafeslerinin çarpanlarını listeleyin.',
  },
  apartman: {
    title: 'Apartmanlar Kuralları',
    desc: 'Bina yüksekliklerini görüş ipuçlarına göre yerleştirin.',
    steps: [
      'Her satır ve sütunda 1’den n’e kadar bina yükseklikleri birer kez kullanılır.',
      'Kenardaki sayılar, o yönden bakıldığında arkadakileri kapatan binalar dahil kaç bina göründüğünü belirtir.',
    ],
    tips: 'En yüksek binayı ipucunun 1 olduğu kenarın hemen önüne yerleştirin.',
  },
  resfebe: {
    title: 'Resfebe Kuralları',
    desc: 'Görsellerdeki ipuçlarından gizli kelimeyi bulun.',
    steps: [
      'Resimleri, harfleri, yönleri ve renkleri dikkatle inceleyin.',
      'Harf ekleme, çıkarma veya kelime oyunlarını çözerek doğru sözcüğe ulaşın.',
    ],
    tips: 'Görselin ters dönmüş olması veya üstünün çizilmesi harf değiştirdiğinin işaretidir.',
  },
  pentago: {
    title: 'Pentago Kuralları',
    desc: 'Taş yerleştirip çeyrek tahtayı çevirerek beşli sıra kurun.',
    steps: [
      'Dört parçalı tahtadaki boş bir noktaya kendi taşınızı koyun.',
      'Ardından dört çeyrek tahtadan birini 90 derece saat yönünde veya tersine çevirin.',
      'Her hamle sonunda yatay, dikey veya çapraz beşli sıra kuran oyuncu kazanır.',
    ],
    tips: 'Beşliyi yalnızca mevcut konumda değil, çeyrek tahta döndükten sonra da arayın.',
  },
  koridor: {
    title: 'Koridor Kuralları',
    desc: 'Piyonunuzu tahtanın karşı kenarına rakibinizden önce ulaştırın.',
    steps: [
      'Sıranızda piyonunuzu bir kare ilerletin veya iki geçidi kapatan bir duvar yerleştirin.',
      'Önünüzdeki rakip piyonun arkası açıksa üzerinden atlayabilirsiniz.',
      'Duvar koyarken her iki oyuncunun da karşı kenara ulaşabileceği bir yolu açık bırakmalısınız.',
    ],
    tips: 'Duvarlarınızı erken harcamayın; uzun dolambaçlar oluşturduğunuz anda hamle üstünlüğü kurarsınız.',
  },
  abluka: {
    title: 'Abluka Kuralları',
    desc: 'Rakibin taşını hareket edemez duruma getirerek oyunu kazanın.',
    steps: [
      'Kendi ana taşınızı komşu boş bir kareye (çapraz dahil) taşıyın.',
      'Ardından boş bir kareye engel taşı koyarak o kareyi kapatın.',
      'Sırası geldiğinde hareket edecek açık kare bulamayan oyuncu seti kaybeder.',
    ],
    tips: 'Rakibin kaçış yönündeki merkez kareleri erken kapatmak abluka kurmayı kolaylaştırır.',
  },
  kulami: {
    title: 'Kulami Kuralları',
    desc: 'Ahşap bölgelerde çoğunluğu elde ederek daha yüksek puan toplayın.',
    steps: [
      'İlk taşınızı boş bir yuvaya yerleştirin.',
      'Sonraki hamlelerde taşınızı rakibin son taşının bulunduğu satır veya sütuna koyun.',
      'Oyun bittiğinde bir bölgede daha fazla taşı olan oyuncu o bölgenin puanını kazanır.',
    ],
    tips: 'Büyük bölgelerde tek taşlık üstünlük kurmak küçük bölgelerden daha değerlidir.',
  },
  kure: {
    title: 'Küre Kuralları',
    desc: 'Rakip taşları iki kendi taşınız arasında sıkıştırarak oyun dışına alın.',
    steps: [
      'Taşınızı kurallı komşu boş yuvaya hareket ettirin.',
      'Rakip taşı yatay veya dikeyde iki kendi taşınızın arasına alırsanız o taşı toplarsınız.',
      'Kendi taşlarınızdan dörtlü sıra kurmadan rakibinizin dört taşını aldığınızda kazanırsınız.',
    ],
    tips: 'Kendi taşlarınızı çift sıra tehditlerine karşı dikkatle konumlandırın.',
  },
  sicilya: {
    title: 'Sicilya Savunması (1.e4 c5)',
    desc: 'Beyazın 1.e4 hamlesine siyahın c5 ile kanattan karşılık verdiği en keskin ve iddialı yarı açık satranç savunmasıdır.',
    steps: [
      '1.e4 c5 hamleleriyle başlar. Siyah merkezdeki d4 karesini uzaktan kontrol eder ve simetriyi bozar.',
      'Beyaz genellikle 2.Af3 ve 3.d4 oynayarak merkez açmaya çalışır (Açık Sicilya).',
      'Siyah c5xd4 değişimi ile merkezde taş dengesini sağlar; Najdorf, Ejderha (Dragon) veya Scheveningen gibi derin varyantlara evrilir.',
    ],
    tips: 'Beyaz şah kanadına saldırırken, siyah vezir kanadından ve c-sütunundan karşı atak kurar; taktik hesaplamalar ve şah güvenliği kritik önem taşır.',
  },
  italyan: {
    title: 'İtalyan Açılışı (Giuoco Piano)',
    desc: '1.e4 e5 2.Af3 Ac6 3.Fc4 hamleleriyle kurulan klasik, gelişim ve merkez odaklı açılıştır.',
    steps: [
      'Taraflar merkez piyonlarını sürer ve atlarını doğal karelere (f3 ve c6) geliştirir.',
      'Beyaz filini c4 karesine çıkararak rakibin zayıf f7 karesini doğrudan hedefler.',
      'c3 ve d4 sürüşleriyle merkezde alan üstünlüğü kurulur.',
    ],
    tips: 'Taşlarınızı hızlıca geliştirin, merkezi tutun ve kısa rok yaparak şahınızı güvene alın.',
  },
  ispanyol: {
    title: 'İspanyol Açılışı (Ruy Lopez)',
    desc: '1.e4 e5 2.Af3 Ac6 3.Fb5 hamleleriyle başlayan, siyahın c6 atına baskı kuran en köklü klasik açılışlardandır.',
    steps: [
      'Beyaz filini b5 karesine çıkararak c6 atını ve dolaylı olarak e5 piyonunu tehdit eder.',
      'Siyah a6 ile file saldırır; beyaz filini a4 karesine çeker.',
      'Taraflar taş gelişimini tamamlar ve kısa rok yaparak orta oyuna geçer.',
    ],
    tips: 'Uzun vadeli konumsal üstünlük ve merkez baskısı İspanyol Açılışı’nın temel stratejisidir.',
  },
};

function hasWord(text: string, pattern: string): boolean {
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${pattern})(?=$|[^\\p{L}\\p{N}])`, 'u').test(text);
}

function buildIntroMessage(gameLabel: string): string {
  return `Selam! Ben Matris. Satrançtan Mangala'ya, Damadan Sudoku'ya kadar tüm zeka oyunlarının kurallarını ve taktiklerini bana sorabilirsin. Şu an ${gameLabel} oyunundasın. Nasıl yardımcı olabilirim?`;
}

type Message = { sender: 'user' | 'matris'; text: string };

export function MatrisRobot({ currentGame }: { currentGame: GameType }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const gameLabel = getGameLabel(currentGame);

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'matris',
      text: buildIntroMessage(gameLabel),
    },
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(prev => {
      if (prev.length !== 1 || prev[0].sender !== 'matris') return prev;
      const nextText = buildIntroMessage(gameLabel);
      return prev[0].text === nextText ? prev : [{ sender: 'matris', text: nextText }];
    });
  }, [gameLabel]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  function handleSend(event: FormEvent) {
    event.preventDefault();
    const query = input.trim();
    if (!query) return;

    const userMsg: Message = { sender: 'user', text: query };
    setMessages(prev => [...prev, userMsg]);
    setInput('');

    window.setTimeout(() => {
      const lower = query.toLocaleLowerCase('tr');
      let reply = '';

      let matchedKey: string | null = null;
      let displayLabel = gameLabel;
      if (lower.includes('mangala')) { matchedKey = 'mangala'; displayLabel = 'Mangala'; }
      else if (lower.includes('türk daması') || hasWord(lower, 'dama[\\p{L}]*')) { matchedKey = 'dama'; displayLabel = 'Türk Daması'; }
      else if (lower.includes('dokuz taş') || lower.includes('dokuz-tas')) { matchedKey = 'dokuz-tas'; displayLabel = 'Dokuz Taş'; }
      else if (lower.includes('döner sıra') || lower.includes('doner-sira') || lower.includes('doner sira')) { matchedKey = 'doner-sira'; displayLabel = 'Döner Sıra'; }
      else if (lower.includes('yol yarışı') || lower.includes('yol-yarisi') || lower.includes('yol yarisi')) { matchedKey = 'yol-yarisi'; displayLabel = 'Yol Yarışı'; }
      else if (hasWord(lower, 'nim(?:[’\']?(?:i|e|de|den|in|le))?')) { matchedKey = 'nim'; displayLabel = 'Nim Oyunu'; }
      else if (lower.includes('reversi') || lower.includes('othello')) { matchedKey = 'reversi'; displayLabel = 'Reversi'; }
      else if (lower.includes('üç taş') || lower.includes('uc-tas') || lower.includes('uc tas')) { matchedKey = 'uc-tas'; displayLabel = 'Üç Taş'; }
      else if (lower.includes('nokta ve kutu') || lower.includes('nokta-kutu') || hasWord(lower, 'nokta[\\p{L}]*|kutu[\\p{L}]*')) { matchedKey = 'nokta-kutu'; displayLabel = 'Nokta ve Kutu'; }
      else if (lower.includes('sudoku')) { matchedKey = 'sudoku'; displayLabel = 'Sudoku'; }
      else if (lower.includes('kendoku')) { matchedKey = 'kendoku'; displayLabel = 'Kendoku'; }
      else if (lower.includes('apartman')) { matchedKey = 'apartman'; displayLabel = 'Apartmanlar'; }
      else if (lower.includes('resfebe')) { matchedKey = 'resfebe'; displayLabel = 'Resfebe'; }
      else if (lower.includes('pentago')) { matchedKey = 'pentago'; displayLabel = 'Pentago'; }
      else if (lower.includes('koridor')) { matchedKey = 'koridor'; displayLabel = 'Koridor'; }
      else if (lower.includes('abluka')) { matchedKey = 'abluka'; displayLabel = 'Abluka'; }
      else if (lower.includes('kulami')) { matchedKey = 'kulami'; displayLabel = 'Kulami'; }
      else if (hasWord(lower, 'küre[\\p{L}]*')) { matchedKey = 'kure'; displayLabel = 'Küre'; }
      else if (lower.includes('sicilya')) { matchedKey = 'sicilya'; displayLabel = 'Satranç (Sicilya Savunması)'; }
      else if (lower.includes('italyan')) { matchedKey = 'italyan'; displayLabel = 'Satranç (İtalyan Açılışı)'; }
      else if (lower.includes('ispanyol') || lower.includes('ruy lopez')) { matchedKey = 'ispanyol'; displayLabel = 'Satranç (İspanyol Açılışı)'; }
      else if (
        lower.includes('satranç') ||
        lower.includes('açılış') ||
        hasWord(lower, 'mat(?:ı|a|ta|la)?|vezir[\\p{L}]*|at(?:lar|ı|la|ta|tan|ın)?|kale[\\p{L}]*|fil(?:ler|i|le|de|in)?|piyon[\\p{L}]*|rok(?:u|ta)?|şah[\\p{L}]*')
      ) {
        matchedKey = 'satranc';
        displayLabel = 'Satranç';
      } else if (
        lower.includes('nasıl oynanır') ||
        lower.includes('nasıl yapılır') ||
        lower.includes('kural') ||
        lower.includes('taktik') ||
        lower.includes('ipucu')
      ) {
        matchedKey = gameGuidesKnowledge[currentGame] ? currentGame : 'satranc';
        displayLabel = gameGuidesKnowledge[currentGame] ? gameLabel : 'Satranç';
      }

      if (matchedKey) {
        const guide = gameGuidesKnowledge[matchedKey] || gameGuidesKnowledge[currentGame] || gameGuidesKnowledge.satranc;

        reply = `🎯 **${guide.title} (${displayLabel})**\n` +
          `${guide.desc}\n\n` +
          `**Nasıl Oynanır / Kurallar:**\n` +
          guide.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n') +
          `\n\n💡 **Usta İpucu:** ${guide.tips}`;
      } else if (
        hasWord(lower, 'naber|selam[\\p{L}]*|merhaba[\\p{L}]*') ||
        lower.includes('iyi misin') ||
        lower.includes('ne haber') ||
        lower.includes('nasılsın')
      ) {
        reply = 'İyilik şükür! Bütün oyunların kuralları ezberimde. Sen nasılsın, hangi oyunu oynamak istersin?';
      } else if (lower.includes('adın') || lower.includes('kimsin') || lower.includes('sen nesin')) {
        reply = 'Ben Matris! Zeka oyunları asistanıyım. İstediğin oyunun kurallarını, nasıl oynandığını veya taktiklerini bana sorabilirsin.';
      } else {
        const guide = gameGuidesKnowledge[currentGame] || gameGuidesKnowledge.satranc;
        const targetLabel = gameGuidesKnowledge[currentGame] ? gameLabel : 'Satranç';

        reply = `🎯 **${guide.title} (${targetLabel})**\n` +
          `${guide.desc}\n\n` +
          `**Nasıl Oynanır / Kurallar:**\n` +
          guide.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n') +
          `\n\n💡 **Usta İpucu:** ${guide.tips}`;
      }

      setMessages(prev => [...prev, { sender: 'matris', text: reply }]);
    }, 400);
  }

  return (
    <aside className="fixed bottom-4 right-4 z-40" aria-label="Matris Zeka Oyunları Rehberi">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative flex size-13 items-center justify-center rounded-full border-2 border-indigo-200 bg-gradient-to-br from-indigo-900 to-[#781e48] text-white shadow-xl transition-transform hover:scale-110 cursor-pointer"
          title="Matris · Zeka Oyunları Rehberi"
          aria-expanded={false}
        >
          <Crown className="size-6 text-amber-300" />
          <span className="sr-only">Matris Zeka Oyunları Rehberini Aç</span>
        </button>
      ) : (
        <div className="flex flex-col rounded-2xl border-2 border-indigo-200 bg-white shadow-2xl overflow-hidden w-80 sm:w-96 h-[500px] animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center justify-between border-b border-indigo-100 bg-gradient-to-r from-indigo-900 to-[#781e48] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-full bg-white/20">
                <Crown className="size-5 text-amber-300" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
                  Matris <Sparkles className="size-3.5 text-amber-300" />
                </h3>
                <p className="text-[11px] text-indigo-100">Zeka oyunları kural ve taktik rehberi</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-7 place-items-center rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
              aria-label="Rehberi kapat"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex-1 p-3 space-y-3 bg-indigo-50/40 overflow-y-auto text-xs sm:text-sm whitespace-pre-line">
            {messages.map((msg, index) => (
              <div key={index} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed shadow-xs ${
                    msg.sender === 'user'
                      ? 'bg-[#781e48] text-white rounded-br-xs'
                      : 'bg-white text-slate-800 border border-indigo-100 rounded-bl-xs'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-indigo-100 bg-white p-2.5">
            <input
              type="text"
              maxLength={250}
              value={input}
              onChange={event => setInput(event.target.value)}
              placeholder="Mangala nasıl oynanır, Dama sor..."
              className="min-h-9 flex-1 rounded-lg border border-indigo-200 bg-slate-50 px-3 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-2 focus:outline-indigo-800"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#781e48] text-white hover:bg-[#601539] disabled:opacity-40 cursor-pointer transition-colors"
              aria-label="Gönder"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
