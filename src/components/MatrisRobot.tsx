import { useState, useRef, useEffect, type FormEvent } from 'react';
import { Send, Sparkles, X, Crown } from 'lucide-react';
import { getGameLabel } from '../constants/games';
import type { GameType } from '../types/tournament';

const gameGuidesKnowledge: Record<string, { title: string; desc: string; steps: string[]; tips: string }> = {
  satranc: {
    title: 'Satranç Kuralları ve Taktikler',
    desc: 'Rakip şahı mat etmek için taşlarınızı merkeze geliştirin, rok yapın ve şah güvenliğini sağlayın.',
    steps: [
      'Beyaz başlar. Taşları ve gideceği kareleri seçin; her taşın hareketi farklıdır (At L çizer, kale düz, fil çapraz, vezir her yöne gider).',
      'Şah çekildiğinde tehdidi ortadan kaldırın. Kuralları sağlandığında rok yapabilirsiniz.',
      'Piyon son sıraya ulaşınca vezir veya başka bir taşa terfi eder. Rakip şahın yasal kaçışı kalmayınca mat olur.',
    ],
    tips: 'Açılışta merkezi tutun, taşlarınızı erken oyuna sokun ve şahınızı rok ile güvene alın.',
  },
  mangala: {
    title: 'Mangala Kuralları ve Stratejisi',
    desc: 'Hazinende rakibinden daha çok taş biriktirmek için kuyulardaki taşları sırayla dağıtın.',
    steps: [
      'Kendi dolu kuyunuzu seçin. Taşları saat yönünün tersine sıradaki kuyulara tek tek dağıtın, rakibin hazinesini atlayın.',
      'Son taş hazinene düşerse tekrar oyna. Rakip kuyusundaki son taş sayısını çift yaparsan (2, 4, 6 vb.) o taşları alırsın.',
      'Son taşın kendi boş kuyuna düşerse karşı kuyudaki taşlarla birlikte ikisini de alırsın. Bir taraf boşalınca kalan taşlar kuyuları önce bitenin hazinesine gider.',
    ],
    tips: 'Hazinenize sık sık taş düşürerek ek hamle kazanmaya ve çift yapma fırsatlarını kollayın.',
  },
  dama: {
    title: 'Türk Daması Kuralları',
    desc: 'Rakip taşları alın veya hamle yapamaz duruma getirin.',
    steps: [
      'Normal taşlar çapraz değil, düz hat boyunca (ileri, geri ve yana) birer kare gider.',
      'Taş almak zorunludur. En çok taşı alabileceğiniz zincir hamleyi seçmelisiniz.',
      'Son sıraya varan taş Dama olur. Dama boş hat boyunca dilediği kadar ilerleyebilir.',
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
  nim: {
    title: 'Nim Oyunu Kuralları',
    desc: 'Yığınlardaki taşları alarak son taşın hamlesini rakibe bırakın.',
    steps: [
      'Başlangıçta 3, 5 ve 7 taşlık üç yığın bulunur.',
      'Sıranda yalnızca bir yığın seç ve o yığından dilediğin kadar taş al.',
      'Bütün yığınlardaki son taşı alan oyuncu oyunu kazanır.',
    ],
    tips: 'Rakibe simetrik ve eşit iki yığın bırakırsanız onun hamlelerini kopyalayarak kazanabilirsiniz.',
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
    tips: 'En yüksek binayı (örneğin 4) ipucunun 1 olduğu kenarın hemen önüne yerleştirin.',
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
};

type Message = { sender: 'user' | 'matris'; text: string };

export function MatrisRobot({ currentGame }: { currentGame: GameType }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const gameLabel = getGameLabel(currentGame);

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'matris',
      text: `Selam! Ben Matris. Satrançtan Mangala'ya, Damadan Sudoku'ya kadar tüm zeka oyunlarının kurallarını ve taktiklerini bana sorabilirsin. Şu an ${gameLabel} oyunundasın. Nasıl yardımcı olabilirim?`,
    },
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

      if (lower.includes('naber') || lower.includes('nasıl') || lower.includes('selam') || lower.includes('merhaba') || lower.includes('iyi misin') || lower.includes('ne haber')) {
        reply = 'İyilik şükür! Bütün oyunların kuralları ezberimde. Sen nasılsın, hangi oyunu oynamak istersin?';
      } else if (lower.includes('adın') || lower.includes('kimsin') || lower.includes('sen nesin')) {
        reply = 'Ben Matris! Zeka oyunları asistanıyım. İstediğin oyunun kurallarını, nasıl oynandığını veya taktiklerini bana sorabilirsin.';
      } else {
        let matchedKey = currentGame;
        if (lower.includes('mangala')) matchedKey = 'mangala';
        else if (lower.includes('dama')) matchedKey = 'dama';
        else if (lower.includes('dokuz taş')) matchedKey = 'dokuz-tas';
        else if (lower.includes('nim')) matchedKey = 'nim';
        else if (lower.includes('reversi') || lower.includes('othello')) matchedKey = 'reversi';
        else if (lower.includes('üç taş')) matchedKey = 'uc-tas';
        else if (lower.includes('nokta') || lower.includes('kutu')) matchedKey = 'nokta-kutu';
        else if (lower.includes('sudoku')) matchedKey = 'sudoku';
        else if (lower.includes('kendoku')) matchedKey = 'kendoku';
        else if (lower.includes('apartman')) matchedKey = 'apartman';
        else if (lower.includes('resfebe')) matchedKey = 'resfebe';
        else if (lower.includes('satranç') || lower.includes('açılış') || lower.includes('taktik') || lower.includes('mat')) matchedKey = 'satranc';

        const guide = gameGuidesKnowledge[matchedKey] || gameGuidesKnowledge.satranc;
        const targetLabel = getGameLabel(matchedKey as GameType);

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
    <aside className="fixed bottom-4 right-4 z-40" aria-label="Matris Yapay Zeka Asistanı">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative flex size-13 items-center justify-center rounded-full border-2 border-indigo-200 bg-gradient-to-br from-indigo-900 to-[#781e48] text-white shadow-xl transition-transform hover:scale-110 cursor-pointer"
          title="Matris · Zeka Asistanı"
          aria-expanded={false}
        >
          <Crown className="size-6 text-amber-300" />
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-indigo-950 animate-bounce">
            AI
          </span>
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
              aria-label="Asistanı kapat"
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
