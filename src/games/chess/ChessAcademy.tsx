import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { ArrowLeft, Check, Lightbulb } from 'lucide-react';
import { chessActions } from '../boardGames';
import { ChessBoard } from './ChessBoard';
import { ChessPiece, pieceNames } from './ChessPiece';
import { ChessNotation } from './ChessNotation';
import { ChessSettings } from './ChessSettings';
import { YouTubeVideo } from '../YouTubeVideo';
import { chessLessonVideos } from './chessLessonVideos';
import { lessonPosition, lessons, type Lesson } from './chessLessons';
import type { ChessSettingsState } from './chessPreferences';
import { useChessAudio } from './useChessAudio';

const progressKey = 'yap-hamleni-chess-lessons-v1';
const topics = ['Temeller', 'Açılışlar', 'Taktikler', 'Oyun Sonu'];
const quietButton = 'rounded-lg border border-indigo-200 bg-white px-3 py-2.5 text-sm font-semibold text-indigo-950 enabled:hover:bg-indigo-50 disabled:opacity-45';
const actionButton = 'rounded-lg brand-action px-3 py-2.5 text-sm font-semibold disabled:opacity-45';

function readProgress(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(progressKey) ?? '[]');
    if (Array.isArray(saved)) return lessons.map(lesson => lesson.id).filter(id => saved.includes(id));
  } catch {}
  return [];
}

export function ChessAcademy({ settings, onBack }: { settings: ChessSettingsState; onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  const [completed, setCompleted] = useState(readProgress);
  const [index, setIndex] = useState(() => {
    const next = lessons.findIndex(lesson => !completed.includes(lesson.id));
    return next === -1 ? 0 : next;
  });
  const lesson = lessons[index];

  function finish() {
    setCompleted(current => {
      if (current.includes(lesson.id)) return current;
      const next = [...current, lesson.id];
      try { localStorage.setItem(progressKey, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  return <section className="space-y-4" aria-labelledby="chess-academy-title">
    <header className="zekalig-banner flex flex-wrap items-center justify-between gap-3 p-5 sm:p-7">
      <div className="space-y-2">
        <h2 id="chess-academy-title" ref={title} tabIndex={-1} className="font-display text-3xl font-bold">Satranç Akademisi</h2>
        <p className="text-sm text-indigo-50">{completed.length} / {lessons.length} ders tamamlandı</p>
        <progress className="h-2 w-full accent-sky-300" aria-label="Ders ilerlemesi" max={lessons.length} value={completed.length} />
      </div>
      <button type="button" onClick={onBack} className={`${quietButton} flex items-center gap-2`}><ArrowLeft className="size-4" aria-hidden="true" /> Satranç oyununa dön</button>
    </header>
    <div className="flex flex-wrap items-end justify-between gap-2 rounded-xl border border-indigo-100 bg-white p-3">
      <label className="grid w-full min-w-0 gap-1 text-sm font-semibold sm:w-auto sm:max-w-full">Ders seç
        <select className="min-w-0 rounded-lg border border-indigo-200 bg-white px-2 py-2" value={index}
          onChange={event => setIndex(Number(event.target.value))}>
          {topics.map(topic => <optgroup key={topic} label={topic}>
            {lessons.map((item, number) => item.topic === topic &&
              <option key={item.id} value={number}>{number + 1}. {item.title}{completed.includes(item.id) ? ' ✓' : ''}</option>)}
          </optgroup>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={quietButton} disabled={index === 0} onClick={() => setIndex(index - 1)}>Önceki ders</button>
        <button type="button" className={quietButton} disabled={index === lessons.length - 1} onClick={() => setIndex(index + 1)}>Sonraki ders</button>
      </div>
    </div>
    <LessonDesk key={lesson.id} lesson={lesson} settings={settings} onComplete={finish}
      onNext={index < lessons.length - 1 ? () => setIndex(index + 1) : undefined} />
  </section>;
}

function LessonDesk({ lesson, settings, onComplete, onNext }: {
  lesson: Lesson; settings: ChessSettingsState; onComplete: () => void; onNext?: () => void;
}) {
  const { preferences } = settings;
  const audio = useChessAudio(preferences);
  const [cursor, setCursor] = useState(0);
  const [selected, select] = useState<Square | null>(null);
  const [promotions, setPromotions] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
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

  function hint() {
    const move = lesson.line[cursor];
    select(move.slice(0, 2) as Square);
    setNotice(`${move.slice(0, 2)} karesindeki taşı ${move.slice(2, 4)} karesine götür.`);
  }

  return <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <div className="min-w-0 space-y-3" onPointerDownCapture={() => { if (audio.enabled) void audio.unlock(); }}
      onKeyDownCapture={() => { if (audio.enabled) void audio.unlock(); }}>
      <ChessBoard position={position} moveCount={cursor} side={studentSide} selected={selected}
        destinations={destinations} canPlay={canPlay && !promotions.length}
        status={done ? 'Ders tamamlandı' : replying ? 'Örnek rakip hamlesi' : `Sıra sizde · ${studentSide === 0 ? 'Beyaz' : 'Siyah'}`}
        finished={done} onSquare={click} playSound={audio.play} preferences={preferences} />
      {promotions.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Piyon terfisi" role="group">
        {promotions.map(move => <button key={move} type="button" className={`${quietButton} flex items-center gap-1`} onClick={() => play(move)}>
          <span className="chess-promotion-piece"><ChessPiece type={move[4] as PieceSymbol} color={position.turn()} style={preferences.pieces} /></span>
          {pieceNames[move[4] as PieceSymbol]}
        </button>)}
        <button type="button" className={quietButton} onClick={() => setPromotions([])}>İptal</button>
      </div>}
      <ChessNotation position={position} />
      <ChessSettings {...settings} />
    </div>
    <article className="order-first min-w-0 space-y-4 rounded-2xl border border-indigo-100 bg-white p-4 sm:p-5 lg:order-none">
      <p className="text-sm font-semibold text-[#781e48]">{lesson.topic}</p>
      <h3 className="font-display text-2xl font-bold text-indigo-950">{lesson.title}</h3>
      <p className="font-semibold">{lesson.goal}</p>
      <p className="text-sm leading-relaxed text-slate-700">{lesson.concept}</p>
      {video && <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
        <YouTubeVideo video={video} title={video.title} />
      </div>}
      {done ? <div className="space-y-3 rounded-xl bg-emerald-50 p-3 text-emerald-950" role="status">
        <p className="flex items-center gap-2 font-semibold"><Check className="size-4" aria-hidden="true" /> Ders tamamlandı</p>
        <p className="text-sm leading-relaxed">{lesson.takeaway}</p>
        {onNext && <button type="button" className={actionButton} onClick={onNext}>Sıradaki derse geç</button>}
      </div> : <div className="space-y-2 rounded-xl bg-sky-50 p-3 text-sky-950">
        <p className="font-semibold">{replying ? 'Rakibin cevabı oynanıyor…' : prompt}</p>
        {notice && <p className="text-sm leading-relaxed" role="status">{notice}</p>}
      </div>}
      <div className="flex flex-wrap gap-2">
        {!done && <button type="button" className={`${quietButton} inline-flex items-center gap-1.5`}
          disabled={!canPlay || promotions.length > 0} onClick={hint}><Lightbulb aria-hidden="true" className="size-4" /> İpucu</button>}
        <button type="button" className={quietButton} disabled={!cursor && !notice && selected === null}
          onClick={() => { setCursor(0); select(null); setNotice(''); setPromotions([]); }}>Dersi yeniden başlat</button>
      </div>
    </article>
  </div>;
}
