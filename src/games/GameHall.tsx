import type { GameResult } from '../classroom/protocol';
import { lazy, Suspense, useRef, useState } from 'react';
import { BrickWall, Calculator, Dices, Gamepad2, Grid2X2, Layers2, BookOpen, Coins, Square, Shapes, CircleDot, LayoutGrid, PlayCircle, Puzzle, Route, Swords, Type } from 'lucide-react';
import { GameGuide, type GuideGame } from './GameGuide';
import { useChessPreferences } from './chess/chessPreferences';
import { BoardDesk, guideButton } from './BoardDesk';
import { GameThumbnail } from '../components/GameThumbnail';
import type { GameType } from '../types/tournament';
import { PuzzleDesk, RebusDesk } from './PuzzleDesk';
import { MatrisRobot } from '../components/MatrisRobot';
import { isBoardGame, type BoardGame, type Difficulty } from './boardGames';
import type { PuzzleKind } from './puzzles';

const ChessAcademy = lazy(() => import('./chess/ChessAcademy').then(module => ({ default: module.ChessAcademy })));

const catalog = [
  { id: 'chess', photo: 'satranc', name: 'Satranç', icon: Swords, tone: 'violet' },
  { id: 'mangala', photo: 'mangala', name: 'Mangala', icon: Dices, tone: 'amber' },
  { id: 'dama', photo: 'dama', name: 'Türk Daması', icon: Layers2, tone: 'sky' },
  { id: 'dokuz-tas', photo: 'dokuz-tas', name: 'Dokuz Taş', icon: CircleDot, tone: 'pink' },
  { id: 'nim', photo: 'nim', name: 'Nim', icon: Coins, tone: 'amber' },
  { id: 'reversi', photo: 'reversi', name: 'Reversi', icon: CircleDot, tone: 'teal' },
  { id: 'uc-tas', photo: 'uc-tas', name: 'Üç Taş', icon: Shapes, tone: 'pink' },
  { id: 'nokta-kutu', photo: 'nokta-kutu', name: 'Nokta ve Kutu', icon: Square, tone: 'indigo' },
  { id: 'orbit', photo: 'doner-sira', name: 'Döner Sıra', icon: Grid2X2, tone: 'rose' },
  { id: 'path', photo: 'yol-yarisi', name: 'Yol Yarışı', icon: Route, tone: 'sky' },
  { id: 'sudoku', photo: 'sudoku', name: 'Sudoku', icon: LayoutGrid, tone: 'teal' },
  { id: 'kendoku', photo: 'kendoku', name: 'Kendoku', icon: Calculator, tone: 'indigo' },
  { id: 'apartman', photo: 'apartman', name: 'Apartmanlar', icon: BrickWall, tone: 'orange' },
  { id: 'rebus', photo: 'resfebe', name: 'Resfebe', icon: Type, tone: 'pink' },
] satisfies { id: BoardGame | PuzzleKind | 'rebus'; name: string; icon: typeof Puzzle; tone: string; photo: Exclude<GameType, 'diger'> }[];
type Game = typeof catalog[number]['id'];

const chessLevels: Record<Difficulty, string> = {
  easy: 'Yeni başlayanlar için. Rakip temel hamleler yapar ve hata yapabilir.',
  normal: 'Rakip karşı hamleleri ve taş değişimlerini hesaplar.',
  hard: 'Rakip daha uzun hamle dizilerini, şah güvenliğini ve taktik tehditleri inceler.',
};

export function GameHall({ invitation, onResult }: { invitation: string; onResult?: (result: GameResult) => void }) {
  const [game, select] = useState<Game>(() => {
    const route = new URLSearchParams(window.location.search).get('oyun');
    return catalog.find(entry => entry.id === (route === 'resfebe' ? 'rebus' : route))?.id ?? 'chess';
  });
  const settings = useChessPreferences();
  const [academy, setAcademy] = useState(() => new URLSearchParams(window.location.search).get('satranc') === 'ders');
  const academyButton = useRef<HTMLButtonElement>(null);
  const [guideState, setGuideState] = useState<{ game: GuideGame; openVideo: boolean } | null>(() =>
    new URLSearchParams(window.location.search).has('rehber') ? { game: 'satranc', openVideo: false } : null);
  const guideButtonRef = useRef<HTMLButtonElement>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => game === 'rebus' ? 'normal' : 'easy');
  const active = catalog.find(({ id }) => id === game)!;
  const Icon = active.icon;

  function openGuide(openVideo: boolean) {
    setGuideState({ game: active.photo, openVideo });
    requestAnimationFrame(() => document.getElementById('guide-heading')?.focus());
  }

  function closeGuide() {
    setGuideState(null);
    requestAnimationFrame(() => guideButtonRef.current?.focus());
  }

  function playFromGuide(id: GuideGame) {
    const target = catalog.find(entry => entry.photo === id);
    if (target) select(target.id);
    closeGuide();
  }

  return (
    <section className="space-y-5" aria-label="Oyun Salonu ve rehber">
      {academy && (
        <Suspense fallback={<p role="status">Satranç dersleri yükleniyor…</p>}>
          <ChessAcademy
            settings={settings}
            onBack={() => {
              setAcademy(false);
              requestAnimationFrame(() => academyButton.current?.focus());
            }}
          />
        </Suspense>
      )}
      {!academy && guideState && (
        <GameGuide
          selected={guideState.game}
          defaultOpenVideo={guideState.openVideo}
          onSelect={(next) => setGuideState({ game: next, openVideo: guideState.openVideo })}
          onClose={closeGuide}
          onPlay={playFromGuide}
        />
      )}
      <div hidden={guideState !== null || academy} className="space-y-5">
        <div className="zekalig-banner flex items-center justify-between gap-4 p-5 sm:p-8">
          <div>
            <h1 id="game-hall-title" className="font-display text-3xl font-bold leading-tight sm:text-4xl">Oyun Salonu</h1>
            <p className="mt-2 max-w-md text-sm font-medium text-indigo-50 sm:text-base">Bilgisayara karşı oyna, arkadaşınla oda kur veya bir bulmaca çöz.</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                ref={guideButtonRef}
                onClick={() => openGuide(false)}
                className={`${guideButton} w-full sm:w-auto`}
              >
                <BookOpen className="size-4 shrink-0" aria-hidden="true" /> Nasıl Oynanır?
              </button>
              <button
                type="button"
                onClick={() => openGuide(true)}
                className={`${guideButton} w-full sm:w-auto`}
              >
                <PlayCircle className="size-4 shrink-0" aria-hidden="true" /> Video Anlatım
              </button>
            </div>
          </div>
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl border border-sky-100/60 bg-sky-300/30 shadow-sm sm:size-20">
            <Gamepad2 className="size-8 text-sky-100 sm:size-11" strokeWidth={1.8} />
          </span>
        </div>
        <div className="game-choice-grid grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7" role="group" aria-label="Oyun seçimi">
          {catalog.map(({ id, name, photo, tone }) => (
            <button
              type="button"
              aria-pressed={game === id}
              key={id}
              onClick={() => select(id)}
              data-tone={tone}
              className="game-choice flex min-h-14 items-center gap-2 rounded-xl border p-2 text-left text-xs font-bold sm:gap-2.5 sm:p-2.5 sm:text-sm cursor-pointer"
            >
              <GameThumbnail gameType={photo} decorative className="size-9 shrink-0 rounded-lg sm:size-10" />
              <span className="leading-tight">{name}</span>
            </button>
          ))}
        </div>
        <div className="game-surface space-y-4 rounded-2xl border p-3 sm:p-5" data-tone={active.tone}>
          <div className="game-surface-header flex flex-col gap-3 rounded-xl p-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                  <Icon className="size-5 shrink-0" aria-hidden="true" /> {active.name}
                </h2>
                <label className="flex items-center gap-2 text-xs font-semibold sm:hidden">
                  <span>{isBoardGame(game) ? 'Seviye' : 'Zorluk'}</span>
                  <select
                    aria-label={isBoardGame(game) ? 'Bilgisayar seviyesi' : 'Zorluk'}
                    value={difficulty}
                    onChange={(event) => setDifficulty(event.target.value as Difficulty)}
                    aria-describedby={game === 'chess' ? 'chess-level-description' : undefined}
                    className="min-h-10 rounded-lg border border-current/25 bg-white px-2.5 py-2 text-sm font-medium text-slate-800"
                  >
                    <option value="easy">Kolay</option>
                    <option value="normal">Orta</option>
                    <option value="hard">Zor</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => openGuide(false)}
                  className={`${guideButton} w-full sm:w-auto`}
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden="true" /> Nasıl Oynanır?
                </button>
                <button
                  type="button"
                  onClick={() => openGuide(true)}
                  className={`${guideButton} w-full sm:w-auto`}
                >
                  <PlayCircle className="size-4 shrink-0" aria-hidden="true" /> Video
                </button>
                {game === 'chess' && (
                  <button
                    type="button"
                    ref={academyButton}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-[13px] font-semibold leading-none sm:px-3.5 sm:text-sm cursor-pointer academy-highlight-btn col-span-2 w-full sm:col-span-1 sm:w-auto"
                    onClick={() => {
                      setAcademy(true);
                      requestAnimationFrame(() => document.getElementById('chess-academy-title')?.focus());
                    }}
                  >
                    <BookOpen className="size-4 shrink-0" aria-hidden="true" /> Satranç Akademisi
                  </button>
                )}
              </div>
            </div>
            <label className="hidden items-center gap-2 text-sm font-semibold sm:flex">
              {isBoardGame(game) ? 'Bilgisayar seviyesi' : 'Zorluk'}
              <select
                aria-label={isBoardGame(game) ? 'Bilgisayar seviyesi' : 'Zorluk'}
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value as Difficulty)}
                aria-describedby={game === 'chess' ? 'chess-level-description' : undefined}
                className="min-h-10 rounded-lg border border-current/25 bg-white px-3 py-2 text-sm font-medium text-slate-800"
              >
                <option value="easy">Kolay</option>
                <option value="normal">Orta</option>
                <option value="hard">Zor</option>
              </select>
            </label>
          </div>
          {game === 'chess' && <p id="chess-level-description" className="text-sm text-slate-700">{chessLevels[difficulty]}</p>}
          {isBoardGame(game) ? (
            <BoardDesk
              key={game}
              selectedGame={game}
              difficulty={difficulty}
              invitation={invitation}
              onResult={onResult}
              onRoomGameChange={(roomGame) => {
                if (roomGame !== game) select(roomGame);
              }}
              chessSettings={settings}
            />
          ) : game === 'rebus' ? (
            <RebusDesk key={difficulty} difficulty={difficulty} onResult={onResult} />
          ) : (
            <PuzzleDesk key={`${game}-${difficulty}`} kind={game} difficulty={difficulty} onResult={onResult} />
          )}
        </div>
      </div>
      <MatrisRobot currentGame={active.photo} />
    </section>
  );
}
