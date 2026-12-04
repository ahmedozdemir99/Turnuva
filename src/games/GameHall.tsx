import { useState } from 'react';
import { BrickWall, Calculator, Dices, Gamepad2, Grid2X2, LayoutGrid, Puzzle, Route, Swords, Type } from 'lucide-react';
import { BoardDesk } from './BoardDesk';
import { PuzzleDesk, RebusDesk } from './PuzzleDesk';
import { isBoardGame, type BoardGame, type Difficulty } from './boardGames';
import type { PuzzleKind } from './puzzles';

const catalog = [
  { id: 'chess', name: 'Satranç', icon: Swords, tone: 'violet' },
  { id: 'mangala', name: 'Mangala', icon: Dices, tone: 'amber' },
  { id: 'orbit', name: 'Döner Sıra', icon: Grid2X2, tone: 'rose' },
  { id: 'path', name: 'Yol Yarışı', icon: Route, tone: 'sky' },
  { id: 'sudoku', name: 'Sudoku', icon: LayoutGrid, tone: 'teal' },
  { id: 'kendoku', name: 'Kendoku', icon: Calculator, tone: 'indigo' },
  { id: 'apartman', name: 'Apartmanlar', icon: BrickWall, tone: 'orange' },
  { id: 'rebus', name: 'Resfebe', icon: Type, tone: 'pink' },
] satisfies { id: BoardGame | PuzzleKind | 'rebus'; name: string; icon: typeof Puzzle; tone: string }[];
type Game = typeof catalog[number]['id'];

const chessLevels: Record<Difficulty, string> = {
  easy: 'Yeni başlayanlar için. Rakip temel hamleler yapar ve hata yapabilir.',
  normal: 'Rakip karşı hamleleri ve taş değişimlerini hesaplar.',
  hard: 'Rakip daha uzun hamle dizilerini, şah güvenliğini ve taktik tehditleri inceler.',
};

export function GameHall({ invitation }: { invitation: string }) {
  const [game, select] = useState<Game>('chess');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const active = catalog.find(({ id }) => id === game)!;
  const Icon = active.icon;
  return <section className="space-y-5" aria-labelledby="game-hall-title">
    <div className="zekalig-banner flex items-center justify-between gap-4 p-5 sm:p-8">
      <div>
        <h1 id="game-hall-title" className="font-display text-3xl font-bold leading-tight sm:text-4xl">Oyun Salonu</h1>
        <p className="mt-2 max-w-md text-sm font-medium text-indigo-50 sm:text-base">Bilgisayara karşı oyna, arkadaşınla oda kur veya bir bulmaca çöz.</p>
      </div>
      <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl border border-violet-100/45 bg-violet-300/25 shadow-sm sm:size-20">
        <Gamepad2 className="size-8 text-amber-200 sm:size-11" strokeWidth={1.8} />
      </span>
    </div>
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="group" aria-label="Oyun seçimi">
      {catalog.map(({ id, name, icon: GameIcon, tone }) =>
        <button type="button" aria-pressed={game === id} key={id} onClick={() => select(id)} data-tone={tone}
          className="game-choice flex min-h-15 items-center gap-2 rounded-xl border p-2 text-left text-sm font-bold sm:gap-3 sm:p-3">
          <span className="game-icon grid size-9 shrink-0 place-items-center rounded-lg sm:size-10">
            <GameIcon className="size-5" aria-hidden="true" />
          </span>
          <span>{name}</span>
        </button>)}
    </div>
    <div className="game-surface space-y-4 rounded-2xl border p-3 sm:p-5" data-tone={active.tone}>
      <div className="game-surface-header flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <Icon className="size-5" aria-hidden="true" /> {active.name}
        </h2>
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {isBoardGame(game) ? 'Bilgisayar seviyesi' : 'Zorluk'}
          <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}
            aria-describedby={game === 'chess' ? 'chess-level-description' : undefined}
            className="rounded-lg border border-current/25 bg-white px-2 py-2 text-slate-800">
            <option value="easy">Kolay</option><option value="normal">Orta</option><option value="hard">Zor</option>
          </select>
        </label>
      </div>
      {game === 'chess' && <p id="chess-level-description" className="text-sm text-slate-700">{chessLevels[difficulty]}</p>}
      {isBoardGame(game) ? <BoardDesk key={game} selectedGame={game} difficulty={difficulty} invitation={invitation} /> :
        game === 'rebus' ? <RebusDesk key={difficulty} difficulty={difficulty} /> :
          <PuzzleDesk key={`${game}-${difficulty}`} kind={game} difficulty={difficulty} />}
    </div>
  </section>;
}
