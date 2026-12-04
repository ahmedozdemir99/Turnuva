import { useState } from 'react';
import { BrickWall, Calculator, Dices, Grid2X2, LayoutGrid, Puzzle, Route, Swords, Type } from 'lucide-react';
import { BoardDesk } from './BoardDesk';
import { PuzzleDesk, RebusDesk } from './PuzzleDesk';
import { isBoardGame, type BoardGame, type Difficulty } from './boardGames';
import type { PuzzleKind } from './puzzles';

const catalog = [
  { id: 'chess', name: 'Satranç', icon: Swords },
  { id: 'mangala', name: 'Mangala', icon: Dices },
  { id: 'orbit', name: 'Döner Sıra', icon: Grid2X2 },
  { id: 'path', name: 'Yol Yarışı', icon: Route },
  { id: 'sudoku', name: 'Sudoku', icon: LayoutGrid },
  { id: 'kendoku', name: 'Kendoku', icon: Calculator },
  { id: 'apartman', name: 'Apartmanlar', icon: BrickWall },
  { id: 'rebus', name: 'Resfebe', icon: Type },
] satisfies { id: BoardGame | PuzzleKind | 'rebus'; name: string; icon: typeof Puzzle }[];
type Game = typeof catalog[number]['id'];

export function GameHall({ invitation }: { invitation: string }) {
  const [game, select] = useState<Game>('chess');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const title = catalog.find(({ id }) => id === game)?.name;
  return <section className="space-y-5" aria-labelledby="game-hall-title">
    <div>
      <h1 id="game-hall-title" className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">Oyun Salonu</h1>
      <p className="mt-1 text-sm text-slate-600">Bilgisayara karşı oynayın, arkadaşınızla oda kurun veya bulmaca çözün.</p>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Oyun seçimi">
      {catalog.map(({ id, name, icon: Icon }) =>
        <button type="button" aria-pressed={game === id} key={id} onClick={() => select(id)}
          className={`flex min-h-12 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors ${game === id ? 'border-blue-700 bg-blue-100 text-blue-950' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'}`}>
          <Icon className="size-4 shrink-0" aria-hidden="true" />{name}
        </button>)}
    </div>
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          {isBoardGame(game) ? 'Bilgisayar seviyesi' : 'Zorluk'}
          <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}
            className="rounded-lg border border-slate-300 bg-white px-2 py-2">
            <option value="easy">Kolay</option><option value="normal">Orta</option><option value="hard">Zor</option>
          </select>
        </label>
      </div>
      {isBoardGame(game) ? <BoardDesk key={game} selectedGame={game} difficulty={difficulty} invitation={invitation} /> :
        game === 'rebus' ? <RebusDesk key={difficulty} difficulty={difficulty} /> :
          <PuzzleDesk key={`${game}-${difficulty}`} kind={game} difficulty={difficulty} />}
    </div>
  </section>;
}
