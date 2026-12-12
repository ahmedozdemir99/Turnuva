import { Chess } from 'chess.js';
import type { Lesson, LessonTopic } from './chessLessons';
import { turkishNotation } from './formatArchivePgn';

export const centerGroups = ['Açık oyunlar', 'Yarı açık oyunlar', 'Kapalı oyunlar', 'Hint savunmaları', 'Kanat açılışları', 'Oyun ortası', 'Oyun sonu'] as const;
export type CenterGroup = typeof centerGroups[number];
export type StudyLine = {
  id: string;
  group: CenterGroup;
  family: string;
  name: string;
  idea: string;
  takeaway: string;
  san: string;
  fen?: string;
  start?: number;
  mate?: boolean;
  source?: string;
};

function opening(id: string, group: CenterGroup, family: string, name: string, san: string, idea: string, takeaway: string, start=2): StudyLine {
  return {id,group,family,name,san,idea,takeaway,start,source:'https://lichess.org/opening/tree'};
}
const S = 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3';
const SG = 'Yarı açık oyunlar', SI = 'Sicilya Savunması';
export const studyLines: readonly StudyLine[] = [
  opening('sicilya-najdorf-ingiliz',SG,SI,'Najdorf · İngiliz Atağı',S+' a6 Be3 e5 Nb3 Be6 f3','Siyah ...a6 ile b5’i kontrol eder. Beyaz Be3, f3, Qd2 ve uzun rok planlayabilir.','...e5 d4 atına tempo kazanır ama d5 karesini zayıflatabilir. Bu örnekte iki taraf farklı kanatlarda oynayabilir.',9),
  opening('sicilya-najdorf-bg5',SG,SI,'Najdorf · Fg5 ana yolu',S+' a6 Bg5 e6 f4 Be7 Qf3','Beyaz f6 atına baskı yapar; f piyonuyla alan alır. Siyah taşlarını geliştirip şah güvenliğini sağlar.','Aynı ...a6 konumundan Be3 yerine Bg5 oynanınca beyazın taş dizilimi ve saldırı planı değişir.',10),
  opening('sicilya-ejderha-yugoslav',SG,SI,'Ejderha · Yugoslav Atağı',S+' g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4','Siyah g7 filini uzun çapraza çıkarır. Beyaz uzun rok ve şah kanadı piyonlarıyla saldırı hazırlayabilir.','Filin g7 çaprazı ile açık c sütunu siyahın karşı oyun kaynaklarıdır.',9),
  opening('sicilya-ejderha-klasik',SG,SI,'Ejderha · Klasik Varyant',S+' g6 Be2 Bg7 O-O O-O Be3 Nc6','Beyaz Be2 ve kısa rokla daha sakin bir diziliş seçer.','Aynı Ejderha başlangıcında Beyaz uzun rok yapmak zorunda değildir.',10),
  opening('sicilya-alapin',SG,SI,'Alapin · 2.c3','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4','Beyaz c3 ile d4 piyon merkezini hazırlamak ister. Siyah ...Af6 ile e4’ü hemen sorgular.','c3 karesini piyon kapattığı için b1 atının gelişim planı da değişir. ...d5 ayrı bir cevaptır.'),
  opening('sicilya-kapali',SG,SI,'Kapalı Sicilya','e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6','Beyaz erken d4 değişimi yerine g2 filini geliştirir ve merkezde esnek kalır.','Açık Sicilya’daki c hattı yapısı burada hemen oluşmaz.'),
  opening('italyan-gp','Açık oyunlar','İtalyan Oyunu','Giuoco Piano','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4','Fc4 f7’ye bakar; c3, d4 merkez sürüşünü hazırlar.','Merkezi açmadan önce e4 piyonunun ve şahının güvenliğini kontrol et.',4),
  opening('italyan-iki-at','Açık oyunlar','İtalyan Oyunu','İki At Savunması','e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5','Siyah ...Af6 ile e4’e baskı kurar. Ag5 f7’yi hedefler; ...d5 merkezden karşılıktır.','...Aa5, c4 filine saldırarak gelişim için zaman kazanmaya çalışır.',5),
  opening('ispanyol-morphy','Açık oyunlar','İspanyol Oyunu','Morphy Savunması · Kapalı diziliş','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6','Fb5 c6 atına baskı yapar. Beyaz Ke1 ile e4’ü destekler.','İspanyol fili b3’e dönüp f7 çaprazına bakmaya devam eder.',4),
  opening('ispanyol-berlin','Açık oyunlar','İspanyol Oyunu','Berlin Savunması','e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8','Siyah ...Af6 ile e4’ü hedefler. Bu örnek, erken vezir değişimiyle Berlin oyun sonuna girer.','Siyahın fil çifti ile beyazın piyon çoğunluğu arasındaki dengeyi tahtada karşılaştır.',5),
  opening('iskoc-ana','Açık oyunlar','İskoç Oyunu','Açık merkez','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6','Beyaz üçüncü hamlede d4 ile merkezi açar.','Siyah b piyonu ile geri alınca c piyonları çiftlenir; buna karşılık açık b hattı ve merkez olanakları doğar.',4),
  opening('fransiz-ilerleme',SG,'Fransız Savunması','İlerleme Varyantı','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6','Beyaz e5 ile alan kazanır. Siyah ...c5 ve ...Vb6 ile d4’e yüklenir.','Piyon zincirinin ucuna değil, d4’teki tabanına baskı yapıldığını incele.',4),
  opening('fransiz-winawer',SG,'Fransız Savunması','Winawer Varyantı','e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3','Siyah Fb4 ile c3 atını açmaza alır; Beyaz e5 ile alan kazanır.','Beyaz çift c piyonları karşılığında fil çiftini alır. ...c5 ile d4 baskısı sürer.',4),
  opening('caro-klasik',SG,'Caro-Kann Savunması','Klasik Varyant','e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6','Siyah c6 ile d5’i destekler ve c8 filini piyon zincirinin dışına çıkarır.','Fransız Savunması ile farkı: fil ...e6’dan önce gelişebilir.',4),
  opening('caro-ilerleme',SG,'Caro-Kann Savunması','İlerleme Varyantı','e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5','Beyaz daha çok alan, siyah aktif fil ve ...c5 piyon kırışını hedefler.','Merkeze baskı zamanlaması önemlidir; taşlar gelişmeden otomatik hamle yapma.',4),
  opening('vezir-gambiti-ret','Kapalı oyunlar','Vezir Gambiti','Reddedilen Vezir Gambiti','d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O','c4 d5’i sorgular; ...e6 merkezi sağlamlaştırır ama c8 filinin yolunu kapatır.','Gelişimin ardından ...c5 veya ...e5 kırışını hangi koşullarda yapabileceğine bak.'),
  opening('vezir-gambiti-kabul','Kapalı oyunlar','Vezir Gambiti','Kabul Edilen Vezir Gambiti','d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5','Siyah c4 piyonunu alır. Beyaz sakin gelişip filiyle piyonu geri kazanabilir.','Siyahın amacı her durumda piyonu elde tutmak değildir; ...c5 ile merkeze karşı oyun elde edebilir.'),
  opening('slav-ana','Kapalı oyunlar','Slav Savunması','Ana varyant · Açık renkli fil','d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5','...c6 d5’i desteklerken siyahın c8 filini serbest bırakır.','a4, ...b5 ile c4 piyonunun korunmasını zorlaştırır.'),
  opening('londra-sistem','Kapalı oyunlar','Londra Sistemi','Klasik Londra dizilişi','d4 d5 Nf3 Nf6 Bf4 e6 e3 c5 c3 Nc6 Nbd2','Beyaz, e3 oynamadan f4 filini geliştirir.','Londra bir dizilimdir, sabit hamle ezberi değildir: ...c5 merkez baskısına dikkat et.'),
  opening('sah-hint-klasik','Hint savunmaları','Şah Hint Savunması','Klasik Varyant','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7','Beyaz merkezde alan alır; siyah ...e5 ile karşı çıkar.','Merkez d5 ile kapanırsa siyah şah kanadında, beyaz vezir kanadında oyun arayabilir.'),
  opening('nimzo-rubinstein','Hint savunmaları','Nimzo-Hint Savunması','Rubinstein Sistemi','d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3','Siyah Fb4 ile c3 atını açmaza alıp e4 sürüşünü zorlaştırır.','Beyaz e3, Fd3 ve Af3 ile gelişir. Yapı ancak c3’te değişim yapılırsa çift piyona dönebilir.'),
  opening('ingiliz-simetrik','Kanat açılışları','İngiliz Açılışı','Simetrik İngiliz','c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6','İki taraf c piyonlarıyla d4 ve d5’i uzaktan kontrol eder.','Simetri kalıcı değildir; d4 kırışını kimin ne zaman hazırladığına bak.'),
  opening('ingiliz-ters','Kanat açılışları','İngiliz Açılışı','Ters Sicilya','c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2','...e5 ile Sicilya’ya benzeyen ama renkleri ters bir yapı doğar.','Ek bir tempo otomatik üstünlük değildir; Fg2’nin merkez baskısını incele.'),
  opening('reti-d5','Kanat açılışları','Réti Açılışı','1.Af3 · ...d5 · 2.c4','Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O','Beyaz önce atını geliştirir, ardından c4 ile merkeze uzaktan baskı kurar.','Konum, sonraki d4 veya d3 kararına göre farklı açılış yapılarına dönüşebilir.'),
  {id:'legal-mati',group:'Oyun ortası',family:'Mat kalıpları',name:'Légal matı',san:'e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#',start:8,mate:true,idea:'f3 atı görünüşte vezire bağlı. Bu örnekte siyah veziri alınca beyaz taşlar mat ağı kuruyor.',takeaway:'Bu bir tuzaktır. Siyahın veziri alması zorunlu değildir; atı oynatmadan önce diğer cevapları da hesapla.'},
  {id:'bogmaca-mat',group:'Oyun ortası',family:'Mat kalıpları',name:'Boğmaca matı',fen:'6rk/6pp/7N/4Q3/8/8/8/K7 w - - 0 1',san:'Nf7#',mate:true,idea:'Siyah şahın kaçış karelerini kendi taşları kapatıyor. Atın şahını araya taş koyarak durduramazsın.',takeaway:'At f7’den h8’i vurur. g8, g7 ve h7 siyahın kendi taşlarıyla kapalıdır.'},
  {id:'anastasia-mati',group:'Oyun ortası',family:'Mat kalıpları',name:'Anastasia matı',fen:'7k/4N1p1/8/8/8/8/8/KR6 w - - 0 1',san:'Rh1#',mate:true,idea:'At g8 ve g6’yı denetler, g7’yi siyah piyon kapatır. Kale h hattını kullanabilir.',takeaway:'At kaçışları, kale hattı kapatır. Taşların görev paylaşımı matı mümkün kılar.'},
  {id:'arap-mati',group:'Oyun ortası',family:'Mat kalıpları',name:'Arap matı',fen:'7k/1R6/5N2/8/8/8/8/K7 w - - 0 1',san:'Rh7#',mate:true,idea:'Kale kenar hattından şah çeker; at g8 ve h7 karelerini denetler.',takeaway:'Tahtanın köşesindeki şahın kaçış alanı dardır. At ve kale yeterli olabilir.'},
  {id:'cifte-sah-merkez',group:'Oyun ortası',family:'Çifte tehdit',name:'Çifte şah',fen:'5k2/8/8/8/5B2/8/8/K4R2 w - - 0 1',san:'Bd6+ Kg7',idea:'f4 fili kale hattını kapatıyor. d6’ya gidince hem fil hem kale şah çeker.',takeaway:'Çifte şahta iki tehdidi birden durdurmanın yolu şahı oynatmaktır; araya tek taş koymak yetmez.'},
  {id:'at-catali-merkez',group:'Oyun ortası',family:'Çifte tehdit',name:'At çatalı · Şah ve vezir',fen:'4k3/8/8/8/2N1q3/8/8/K7 w - - 0 1',san:'Nd6+ Kd7 Nxe4',idea:'d6 karesine sıçrayan at, e8 şahını ve e4 vezirini aynı anda tehdit eder.',takeaway:'Şah tehdidi rakibi cevap vermeye zorlar. Atın diğer hedefi güvenliyse sonraki hamlede alınabilir.'},
  {id:'sis-kale',group:'Oyun ortası',family:'Hat taktikleri',name:'Şiş · Şahın arkasındaki vezir',fen:'8/8/4q3/4k3/8/8/8/KR6 w - - 0 1',san:'Re1+ Kf5 Rxe6',idea:'Kale e hattından önce şahı hedef alır. Şah çekilince arkadaki vezire hat açılır.',takeaway:'Şişte öndeki değerli taş kaçar. Açmazda ise arkadaki değerli taş nedeniyle öndeki taş hareket etmekte zorlanır.'},
  {id:'mutlak-acmaz-merkez',group:'Oyun ortası',family:'Hat taktikleri',name:'Mutlak açmaz · Fil ve at',fen:'4k3/3n4/8/8/8/1B6/8/K7 w - - 0 1',san:'Ba4 Kf8 Bxd7',idea:'Fil a4’e geldiğinde d7 atı ve e8 şahı aynı çaprazda kalır. Bu örnekte siyah şahı çekerek açmazı çözer.',takeaway:'Şahın önündeki taş şahı açıkta bırakacak şekilde hareket edemez. Ancak rakip şahını oynatabilir veya araya taş koyabilir.'},
  {id:'lucena-kopru',group:'Oyun sonu',family:'Kale sonları',name:'Lucena · Köprü kurma',fen:'6K1/4k1P1/8/8/8/7r/8/5R2 w - - 0 1',san:'Re1+ Kd7 Re4 Kd6 Kf7 Rf3+ Kg6 Rg3+ Kf6 Rf3+ Kg5 Rg3+ Rg4 Rxg4+ Kxg4 Ke7 g8=Q',idea:'Rakip şahı piyonundan uzaklaştır, sonra kaleni dördüncü sıraya çıkar. Bu kale ileride yandan gelen şahları kesen köprü olur.',takeaway:'Ke4 köprüyü hazırlar; Kg4 ile kale araya girer. Siyah kaleleri değişirse beyaz piyon terfi eder.',source:'https://lichess.org/practice/rook-endgames/basic-rook-endgames/pqUSUw8Y'},
  {id:'philidor-savunma',group:'Oyun sonu',family:'Kale sonları',name:'Philidor · Altıncı sıra savunması',fen:'1r2k3/R7/8/4PK2/8/8/8/8 b - - 0 1',san:'Rb6 e6 Rb1 Kf6 Rf1+',idea:'Savunan kale altıncı sırayı tutarak rakip şahı engeller. Piyon altıncıya çıkınca kale geriye geçip şah çekebilir.',takeaway:'Altıncı sırada beklemek ve doğru anda arkadan şah çekmek, bu tip konumda beraberlik planıdır.',source:'https://lichess.org/practice/rook-endgames/basic-rook-endgames/pqUSUw8Y'},
  {id:'kare-kurali-takip',group:'Oyun sonu',family:'Piyon sonları',name:'Kare kuralı · Siyah yetişebilir mi?',fen:'8/8/7k/P7/8/8/8/4K3 b - - 0 1',san:'Kg5 a6 Kf6 a7 Ke7 a8=Q',idea:'Piyonun terfiye kadar kaç hamleye ihtiyacı olduğunu say. Uzak şahın a8’e varmak için gereken adımlarını karşılaştır.',takeaway:'Siyah oynuyor olsa bile şah bu örnekte piyonun terfisini durduramaz.'},
  {id:'reti-etudu',group:'Oyun sonu',family:'Piyon sonları',name:'Réti etüdü · İki hedefe birden',fen:'7K/8/k1P5/7p/8/8/8/8 w - - 0 1',san:'Kg7 h4 Kf6 Kb6 Ke5 Kxc6 Kf4 h3 Kg3 h2 Kxh2',idea:'Beyaz şah çapraz yürüyerek hem h piyonuna yaklaşır hem c piyonuna yardım tehdidi yaratır.',takeaway:'Çapraz şah hamlesi iki hedefe birden yaklaşabilir. Bu örnekte iki piyon da düşer.'},
  {id:'pat-alt-terfi',group:'Oyun sonu',family:'Piyon sonları',name:'Alt terfi · Pat yerine kale',fen:'8/k1P5/2K5/8/8/8/8/8 w - - 0 1',san:'c8=R',idea:'Normalde vezir en güçlü terfidir. Burada c8=V rakip şaha güvenli kare bırakmaz ama şah da çekmez.',takeaway:'Kaleye terfi a6’yı açık tutar, pat olmaz. Güçlü taşı değil, konuma uygun taşı seç.'},
  {id:'iki-fil-son-vurus',group:'Oyun sonu',family:'Temel matlar',name:'İki fil · Köşede son vuruş',fen:'7k/5K2/6B1/8/8/B7/8/8 w - - 0 1',san:'Bb2#',mate:true,idea:'İki fil farklı renkli çaprazları tamamlar. Beyaz şah g8’i kontrol eder.',takeaway:'Köşede mat için bir fil şah çekerken diğer fil ve şah kaçış karelerini kapatır.'},
];

export function buildStudy(line: StudyLine, cursor?: number) {
  const board = new Chess(line.fen);
  const tokens=line.san.trim().split(/\s+/);
  tokens.slice(0,cursor ?? tokens.length).forEach(san=>board.move(san,{strict:true}));
  return board;
}

export function toCenterLesson(line: StudyLine): Lesson {
  const board = buildStudy(line);
  const moves = board.history({verbose:true});
  const codes = moves.map(m=>m.from+m.to+(m.promotion??''));
  // Interactive lessons finish on the learner's move; the viewer can show the rest of a sample line.
  const start=line.start??0;
  const practice=codes.slice(start);
  if(practice.length%2===0)practice.pop();
  const topic: LessonTopic = line.group==='Oyun ortası'?'Taktikler':line.group==='Oyun sonu'?'Oyun Sonu':'Açılışlar';
  return {
    id:line.id, topic, title:line.family+' · '+line.name, goal:topic==='Açılışlar'?'Bu örnek varyantın hedef hamlelerini tahtada oyna.':'Örnek konumda ana fikri tahtada uygula.',
    concept:line.idea, fen:line.fen, setup:codes.slice(0,start), line:practice,
    prompts:moves.slice(start,start+practice.length).filter((_,i)=>i%2===0).map((m,i)=>
      i===0 && topic!=='Açılışlar'?'Ana fikri uygulayan ilk hamleyi bul.':'Çalışma hamlesini oyna: '+turkishNotation(m.san)+'.'),
    takeaway:line.takeaway,
  };
}
