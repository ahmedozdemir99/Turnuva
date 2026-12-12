import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { GameNotice } from '../GameNotice';
import { chessActions } from '../boardGames';
import { primaryButton, secondaryButton } from '../BoardDesk';
import { ChessBoard } from './ChessBoard';
import { ChessPiece, pieceNames } from './ChessPiece';
import { ChessNotation } from './ChessNotation';
import { ChessSettings } from './ChessSettings';
import { YouTubeVideo } from '../YouTubeVideo';
import { chessLessonVideos } from './chessLessonVideos';
import { lessonPosition, buildAcademyLessons, type Lesson, type LessonTopic } from './chessLessons';
import { studyLines } from './chessCenterData';
import type { ChessSettingsState } from './chessPreferences';
import { useChessAudio } from './useChessAudio';

const progressKey = 'yap-hamleni-chess-lessons-v1';
const lessons = buildAcademyLessons();
const fold = (s:string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i');
const topics: LessonTopic[] = ['Temeller', 'Açılışlar', 'Taktikler', 'Oyun Sonu'];

const pieceGuide: { type: PieceSymbol; value: string; move: string; lessonId: string }[] = [
  { type: 'p', value: '1 puan', move: 'İleri 1 (başlangıçta 2), çapraz alır', lessonId: 'piyon-hareketi' },
  { type: 'n', value: '3 puan', move: 'L biçiminde taşların üzerinden atlar', lessonId: 'at-hareketi' },
  { type: 'b', value: '3 puan', move: 'Kendi rengindeki çaprazlarda gider', lessonId: 'fil-hareketi' },
  { type: 'r', value: '5 puan', move: 'Yatay ve dikey hatlarda sınırsız gider', lessonId: 'kale-hareketi' },
  { type: 'q', value: '9 puan', move: 'Hem kale hem fil gibi her yöne gider', lessonId: 'vezir-hareketi' },
  { type: 'k', value: 'Oyun', move: 'Her yöne 1 kare güvenli adım atar', lessonId: 'sah-hareketi' },
];

function readProgress(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(progressKey) ?? '[]');
    if (Array.isArray(saved)) return lessons.map(lesson => lesson.id).filter(id => saved.includes(id));
  } catch {}
  return [];
}

export function ChessAcademy({ settings, onBack, onCenter, initialLessonId }: { settings: ChessSettingsState; onBack: () => void; onCenter?: (id?:string) => void; initialLessonId?: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  const boardArea = useRef<HTMLDivElement>(null);
  const focusNextBoard = useRef(false);
  useEffect(() => { title.current?.focus(); }, []);
  const [completed, setCompleted] = useState(readProgress);
  const [topicFilter, setTopicFilter] = useState<'Tümü' | LessonTopic>('Tümü');
  const [catalogPage,setCatalogPage]=useState(0);
  const [query,setQuery]=useState('');
  const [index, setIndex] = useState(() => {
    const direct = lessons.findIndex(lesson => lesson.id === initialLessonId);
    if (direct !== -1) return direct;
    const next = lessons.findIndex(lesson => !completed.includes(lesson.id));
    return next === -1 ? 0 : next;
  });
  const lesson = lessons[index];

  useEffect(() => {
    if (!focusNextBoard.current) return;
    focusNextBoard.current = false;
    boardArea.current?.focus();
  }, [index]);

  const visibleLessons = useMemo(
    () =>
      lessons
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => (topicFilter === 'Tümü' || item.topic === topicFilter) && fold(item.title+' '+item.goal).includes(fold(query.trim()))),
    [topicFilter,query]
  );

  function finish() {
    setCompleted(current => {
      if (current.includes(lesson.id)) return current;
      const next = [...current, lesson.id];
      try { localStorage.setItem(progressKey, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  function jumpToLesson(id: string) {
    const target = lessons.findIndex(item => item.id === id);
    if (target !== -1) {
      setIndex(target);
      setTopicFilter('Tümü');
      setQuery('');
      setCatalogPage(Math.floor(target/8));
      focusNextBoard.current=true;
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="chess-academy-title">
      <header className="zekalig-banner flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
        <div className="space-y-2">
          <h2 id="chess-academy-title" ref={title} tabIndex={-1} className="font-display text-3xl font-bold">
            Satranç Akademisi
          </h2>
          <p className="text-sm text-indigo-50">
            Taş hareketlerinden açılışlara, taktiklerden oyun sonuna kadar {lessons.length} etkileşimli ders · {completed.length} / {lessons.length} tamamlandı
          </p>
          <progress className="h-2 w-full max-w-md accent-sky-300" aria-label="Ders ilerlemesi" max={lessons.length} value={completed.length} />
        </div>
        <div className="flex flex-wrap gap-2">
        {onCenter && <button type="button" className={secondaryButton} onClick={()=>onCenter(studyLines.some(l=>l.id===lesson.id)?lesson.id:undefined)}>Varyant ve Taktik Merkezi</button>}
        <button type="button" onClick={onBack} className={`${secondaryButton} w-full sm:w-auto`}>
          <ArrowLeft className="size-4 shrink-0" aria-hidden="true" /> Satranç oyununa dön
        </button>
        </div>
      </header>

      <details open={!initialLessonId || undefined} className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-4 text-indigo-950 shadow-xs sm:p-5">
        <summary className="cursor-pointer text-base font-bold">Ders kataloğu · {lessons.length} ders</summary>
        <label className="grid gap-1 text-sm font-semibold">Ders ara
          <input type="search" value={query} onChange={e=>{setQuery(e.target.value);setCatalogPage(0);}} placeholder="Örn. Sicilya, mat, Lucena" className="min-h-11 w-full rounded-lg border border-indigo-200 px-3"/>
        </label>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center" role="group" aria-label="Konu filtreleri">
            <button
              type="button"
              aria-pressed={topicFilter === 'Tümü'}
              onClick={() => {setCatalogPage(0);setTopicFilter('Tümü');}}
              className={`${topicFilter === 'Tümü' ? primaryButton : secondaryButton} col-span-2 w-full sm:col-span-1 sm:w-auto`}
            >
              Tüm Dersler ({lessons.length})
            </button>
            {topics.map((topic) => {
              const count = lessons.filter(l => l.topic === topic).length;
              const active = topicFilter === topic;
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {setCatalogPage(0);setTopicFilter(topic);}}
                  className={`${active ? primaryButton : secondaryButton} w-full sm:w-auto`}
                >
                  {topic} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button type="button" className={`${secondaryButton} w-full sm:w-auto`} disabled={index === 0} onClick={() => setIndex(index - 1)}>
              <ChevronLeft className="size-4 shrink-0" aria-hidden="true" /> Önceki ders
            </button>
            <button type="button" className={`${secondaryButton} w-full sm:w-auto`} disabled={index === lessons.length - 1} onClick={() => setIndex(index + 1)}>
              Sonraki ders <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleLessons.slice(catalogPage*8,(catalogPage+1)*8).map(({ item, idx }) => {
            const isCurrent = idx === index;
            const isCompleted = completed.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => {if(idx===index){boardArea.current?.focus();return;}focusNextBoard.current=true;setIndex(idx);}}
                className={`flex h-full flex-col justify-between gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-[#781e48] bg-rose-50/70 ring-1 ring-[#781e48]'
                    : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-400'
                      : 'border-indigo-100 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/50'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold">
                  <span className={isCurrent ? 'text-[#781e48]' : 'text-indigo-800'}>
                    {idx + 1}. {item.topic}
                  </span>
                  {isCompleted && (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Check className="size-3.5 shrink-0" aria-hidden="true" /> Tamam
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold leading-snug text-indigo-950">{item.title}</p>
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{item.goal}</p>
              </button>
            );
          })}
        </div>

        {!visibleLessons.length && <p role="status">Bu aramayla eşleşen ders yok.</p>}
        {visibleLessons.length>8 && <div className="flex flex-wrap items-center gap-2" aria-label="Ders kataloğu sayfaları">
          <button type="button" className={secondaryButton} disabled={catalogPage===0} onClick={()=>setCatalogPage(p=>p-1)}>Önceki sayfa</button>
          <span aria-live="polite">{catalogPage+1} / {Math.ceil(visibleLessons.length/8)}</span>
          <button type="button" className={secondaryButton} disabled={(catalogPage+1)*8>=visibleLessons.length} onClick={()=>setCatalogPage(p=>p+1)}>Sonraki sayfa</button>
        </div>}
        <details className="rounded-xl border border-sky-200 bg-sky-50/50 p-3">
          <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-bold text-sky-950">
            <span className="inline-flex items-center gap-2">
              <BookOpen className="size-4 shrink-0 text-sky-800" aria-hidden="true" />
              Taşların Hareketleri ve Puan Değerleri Özeti (6 Taş)
            </span>
            <span className="text-xs font-semibold text-sky-800">Tıklayıp incele</span>
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pieceGuide.map((entry) => (
              <button
                key={entry.type}
                type="button"
                onClick={() => jumpToLesson(entry.lessonId)}
                className="flex items-center gap-3 rounded-xl border border-sky-200 bg-white p-2.5 text-left transition-colors hover:border-sky-400 hover:bg-sky-50 cursor-pointer"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100">
                  <ChessPiece type={entry.type} color="w" style={settings.preferences.pieces} />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                    {pieceNames[entry.type]} · <span className="text-sky-800">{entry.value}</span>
                  </span>
                  <span className="block text-xs text-slate-600">{entry.move}</span>
                </span>
              </button>
            ))}
          </div>
        </details>
      </details>

      <LessonDesk
        key={lesson.id}
        number={index + 1}
        total={lessons.length}
        lesson={lesson}
        settings={settings}
        boardAreaRef={boardArea}
        onComplete={finish}
        onNext={index < lessons.length - 1 ? () => {
          focusNextBoard.current = true;
          setIndex(index + 1);
        } : undefined}
      />
    </section>
  );
}

function LessonDesk({ number, total, lesson, settings, boardAreaRef, onComplete, onNext }: {
  number: number;
  total: number;
  lesson: Lesson;
  settings: ChessSettingsState;
  boardAreaRef: Ref<HTMLDivElement>;
  onComplete: () => void;
  onNext?: () => void;
}) {
  const { preferences } = settings;
  const audio = useChessAudio(preferences);
  const [cursor, setCursor] = useState(0);
  const [selected, select] = useState<Square | null>(null);
  const [promotions, setPromotions] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [noticeTone,setNoticeTone]=useState<'hint'|'warning'>('hint');
  const position = useMemo(() => lessonPosition(lesson, cursor), [lesson, cursor]);
  const studentSide = useMemo(() => lessonPosition(lesson).turn() === 'w' ? 0 : 1, [lesson]);
  const done = cursor === lesson.line.length;
  const replying = !done && cursor % 2 === 1;
  const canPlay = !done && !replying;
  const destinations = selected && canPlay ? chessActions(position, selected).map(move => move.slice(2, 4)) : [];
  const prompt = lesson.prompts[Math.floor(cursor / 2)];
  const video = chessLessonVideos[lesson.id];

  useEffect(() => {
    if (!replying) return;
    const timer = window.setTimeout(() => setCursor(current => current + 1), 400);
    return () => window.clearTimeout(timer);
  }, [replying]);

  function play(move: string) {
    setPromotions([]);
    if (move !== lesson.line[cursor]) {
      const preview = new Chess(position.fen());
      preview.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
      setNoticeTone('warning');
      setNotice(preview.isStalemate() ? 'Bu hamle pat olur. Rakip oynayamıyor ama şah çekilmedi.' :
        'Bu hamle yasal. Dersin hedefini tamamlayan hamleyi yeniden ara.');
      select(null);
      return;
    }
    select(null);
    setNotice('');
    setCursor(cursor + 1);
    if (cursor + 1 === lesson.line.length) onComplete();
  }

  function click(square: Square) {
    if (!canPlay || promotions.length) return;
    const candidates = selected ? chessActions(position, selected).filter(move => move.slice(2, 4) === square) : [];
    if (candidates.length > 1) setPromotions(candidates);
    else if (candidates.length) play(candidates[0]);
    else select(position.get(square)?.color === position.turn() && selected !== square ? square : null);
  }

  function dropMove(fromSquare: Square, toSquare: Square) {
    if (!canPlay || promotions.length) return;
    const candidates = chessActions(position, fromSquare).filter(move => move.slice(2, 4) === toSquare);
    if (candidates.length > 1) { select(fromSquare); setPromotions(candidates); }
    else if (candidates.length) play(candidates[0]);
    else select(position.get(toSquare)?.color === position.turn() ? toSquare : null);
  }

  function hint() {
    const move = lesson.line[cursor];
    select(move.slice(0, 2) as Square);
    setNoticeTone('hint');
    setNotice(`${move.slice(0, 2)} karesindeki taşı ${move.slice(2, 4)} karesine götür.`);
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div
        ref={boardAreaRef}
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-3 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:outline-none"
        onPointerDownCapture={() => { if (audio.enabled) void audio.unlock(); }}
        onKeyDownCapture={() => { if (audio.enabled) void audio.unlock(); }}
      >
        <ChessBoard
          position={position}
          moveCount={cursor}
          side={studentSide}
          selected={selected}
          destinations={destinations}
          canPlay={canPlay && !promotions.length}
          status={done ? 'Ders tamamlandı' : replying ? 'Örnek rakip hamlesi' : `Sıra sizde · ${studentSide === 0 ? 'Beyaz' : 'Siyah'}`}
          finished={done}
          onSquare={click}
          onDropMove={dropMove}
          playSound={audio.play}
          preferences={preferences}
        />
        {done && onNext && (
          <button type="button" className={`${primaryButton} w-full max-w-[37rem]`} onClick={onNext}>
            Sıradaki derse geç <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        )}
        {promotions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-2.5" aria-label="Piyon terfisi" role="group">
            {promotions.map(move => (
              <button key={move} type="button" className={secondaryButton} onClick={() => play(move)}>
                <span className="chess-promotion-piece"><ChessPiece type={move[4] as PieceSymbol} color={position.turn()} style={preferences.pieces} /></span>
                <span>{pieceNames[move[4] as PieceSymbol]}</span>
              </button>
            ))}
            <button type="button" className={secondaryButton} onClick={() => setPromotions([])}>İptal</button>
          </div>
        )}
        <ChessSettings {...settings} />
      </div>
      <article className="order-first min-w-0 space-y-4 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs sm:p-5 lg:order-none">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-[#781e48]">{lesson.topic}</span>
          <span className="tabular-nums text-slate-500">Ders {number} / {total}</span>
        </div>
        <h3 className="font-display text-2xl font-bold text-indigo-950">{lesson.title}</h3>
        <p className="font-semibold text-slate-900">{lesson.goal}</p>
        <p className="text-sm leading-relaxed text-slate-700">{lesson.concept}</p>
        {video && (
          <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
            <YouTubeVideo video={video} title={video.title} />
          </div>
        )}
        {done?<GameNotice tone="award" label="AKADEMİ" title="Ders tamamlandı" detail={lesson.takeaway}/>:
          <GameNotice tone={notice?noticeTone:'info'} label={notice?undefined:'DERS HEDEFİ'}
            title={notice||(replying?'Rakibin cevabı oynanıyor…':prompt)}
            detail={notice?prompt:undefined}/>}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {!done && (
            <button
              type="button"
              className={`${secondaryButton} w-full sm:w-auto`}
              disabled={!canPlay || promotions.length > 0}
              onClick={hint}
            >
              <Lightbulb aria-hidden="true" className="size-4 shrink-0" /> İpucu
            </button>
          )}
          <button
            type="button"
            className={`${secondaryButton} ${done ? 'col-span-2 sm:col-span-1' : ''} w-full sm:w-auto`}
            disabled={!cursor && !notice && selected === null}
            onClick={() => { setCursor(0); select(null); setNotice(''); setPromotions([]); }}
          >
            <RotateCcw aria-hidden="true" className="size-4 shrink-0" /> Dersi yeniden başlat
          </button>
        </div>
        {cursor > 0 && <ChessNotation position={position} />}
      </article>
    </div>
  );
}
