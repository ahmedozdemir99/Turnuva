import { useState } from 'react';
import { Crown } from 'lucide-react';
import { morrisPoints, traditionalActions, type TraditionalGame, type TraditionalState } from './traditionalGames';
import type { Action, Player } from './boardGames';

function stone(piece: number) {
  if (!piece) return null;
  return <span key={piece} data-club-stone={piece%2===1?1:2} className={`game-stone-enter grid aspect-square w-[70%] place-items-center rounded-full border-2 border-white/60 text-white shadow-sm ${piece % 2 === 1
    ? 'bg-gradient-to-br from-sky-400 to-blue-800' : 'bg-gradient-to-br from-rose-400 to-[#711a41]'}`}>
    {piece >= 3 && <Crown aria-hidden="true" className="w-1/2" />}
  </span>;
}

function label(piece: number) {
  return piece ? `${piece % 2 === 1 ? 'Mavi' : 'Bordo'} ${piece >= 3 ? 'dama' : 'taş'}` : 'boş';
}

export function TraditionalBoard({ game, position, canPlay, side, onPlay }: {
  game: TraditionalGame; position: TraditionalState; canPlay: boolean; side: Player; onPlay: (move: Action) => void;
}) {
  const [origin, setOrigin] = useState<number | null>(null);
  const actions = canPlay ? traditionalActions(game, position) : [];
  const selected = position.forced ?? origin;
  const starts = new Set(actions.filter((action) => typeof action === 'string').map((action) => Number(action.split(':')[0])));
  const targets = new Set(actions.filter((action) => typeof action === 'string' && action.startsWith(`${selected}:`))
    .map((action) => Number(String(action).split(':')[1])));
  const directly = new Set(actions.filter((action) => typeof action === 'number'));
  function select(index: number) {
    if (directly.has(index) || targets.has(index)) {
      onPlay(directly.has(index) ? index : `${selected}:${index}`);
      setOrigin(null);
    } else if (starts.has(index)) setOrigin(selected === index ? null : index);
  }

  if (game === 'dama') {
    const cells = side === 0 ? position.cells : position.cells.slice().reverse();
    return <div className="max-w-[540px] space-y-2">
      {position.forced !== null && <p className="text-sm font-semibold text-[#721e45]" role="status">Aynı taşla almaya devam edin.</p>}
      <div className="grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-2xl border-[5px] border-[#612142]" data-club-board="dama" role="group" aria-label="Türk daması tahtası">
        {cells.map((piece, offset) => {
          const index = side === 0 ? offset : 63 - offset;
          const square = String.fromCharCode(97 + index % 8) + (8 - Math.floor(index / 8));
          const target = targets.has(index);
          return <button type="button" key={index} data-club-cell={(offset+Math.floor(offset/8))%2?'shade':'light'} aria-label={`${square}, ${label(piece)}`}
            disabled={!target && !starts.has(index)}
            aria-pressed={selected === index} onClick={() => select(index)}
            className={`grid min-h-0 min-w-0 place-items-center ${(offset + Math.floor(offset / 8)) % 2 ? 'bg-[#f0c5d5]' : 'bg-[#b9ddf6]'}
              ${target ? 'ring-2 ring-inset ring-blue-700' : ''} ${selected === index ? 'ring-2 ring-inset ring-[#781e48]' : ''}`}>
            {piece ? stone(piece) : target && <span aria-hidden="true" className="size-2.5 rounded-full bg-blue-800" />}
          </button>;
        })}
      </div>
    </div>;
  }

  const onBoard = (player: number) => position.cells.filter((cell) => cell === player).length;
  const placing = position.reserves[0] > 0 || position.reserves[1] > 0;
  return <div className="max-w-[540px] space-y-2">
    <p className="text-sm font-semibold text-slate-700">
      {placing
        ? `Yerleştirilecek taşlar · Mavi ${position.reserves[0]} · Bordo ${position.reserves[1]}`
        : `Tahtadaki taşlar · Mavi ${onBoard(1)} · Bordo ${onBoard(2)}`}
      {position.removal && <strong className="ml-2 text-[#781e48]">Rakip taşını seçin.</strong>}
    </p>
    <div className="relative aspect-square rounded-2xl border-[5px] border-[#612142] bg-sky-100" data-club-board="morris" role="group" aria-label="Dokuz Taş tahtası">
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M8 8H92V92H8Z M22 22H78V78H22Z M36 36H64V64H36Z M50 8V36 M50 64V92 M8 50H36 M64 50H92"
          fill="none" stroke="#71324f" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {morrisPoints.map(([x, y], index) => {
        const piece = position.cells[index];
        const enabled = directly.has(index) || targets.has(index) || starts.has(index);
        const removableTarget = position.removal && directly.has(index);
        return <button type="button" key={index} disabled={!enabled} aria-pressed={selected === index}
          aria-label={`${index + 1}. nokta, ${label(piece)}`} onClick={() => select(index)}
          style={{ left: `${8 + x * 14}%`, top: `${8 + y * 14}%` }}
          className={`absolute grid aspect-square w-[12%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-700
            ${removableTarget ? 'bg-amber-200/90 ring-2 ring-amber-500 cursor-pointer hover:scale-105' : enabled ? 'ring-1 ring-inset ring-blue-700 hover:bg-sky-200 cursor-pointer' : ''}
            ${selected === index ? 'bg-white ring-2 ring-[#781e48]' : ''}`}>
          {piece ? stone(piece) : <span aria-hidden="true" className="size-2.5 rounded-full bg-slate-700" />}
        </button>;
      })}
    </div>
  </div>;
}
