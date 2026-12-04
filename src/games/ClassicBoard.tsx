import { useState } from 'react';
import type { Action } from './boardGames';
import { classicActions, type ClassicState } from './classicGames';

const colors = ['bg-transparent', 'bg-sky-700', 'bg-[#781e48]'];
const name = (piece: number) => piece === 1 ? 'Mavi' : piece === 2 ? 'Bordo' : 'Boş';

export function ClassicBoard({ position, canPlay, onPlay }: {
  position: ClassicState; canPlay: boolean; onPlay: (action: Action) => void;
}) {
  const [from, select] = useState<number | null>(null);
  const moves = canPlay ? classicActions(position) : [];
  const allowed = new Set(moves);

  if (position.kind === 'nim') {
    return <div className="max-w-xl space-y-2" role="group" aria-label="Nim yığınları">
      {position.piles.map((size, i) => <div key={i} className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-2 sm:p-3">
        <p className="text-sm font-semibold text-sky-950">{i + 1}. yığın · {size} taş</p>
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: size }, (_, index) => {
            const amount = index + 1;
            const action = i * 8 + amount;
            return <button key={amount} type="button" aria-label={`${i + 1}. yığından ${amount} taş al`}
              disabled={!allowed.has(action)} onClick={() => onPlay(action)}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-amber-300 bg-gradient-to-br from-amber-100 to-amber-400 text-sm font-bold text-amber-950 enabled:hover:ring-2 enabled:hover:ring-[#781e48] disabled:opacity-55 sm:size-11">{amount}</button>;
          })}
        </div>
      </div>)}
    </div>;
  }

  if (position.kind === 'reversi') {
    return <div className="max-w-lg space-y-2">
      <p className="text-sm font-semibold">Mavi {position.discs.filter(disc => disc === 1).length} · Bordo {position.discs.filter(disc => disc === 2).length}
        {position.passed !== null && <span> · {name(position.passed + 1)} hamle yapamadı.</span>}</p>
      <div className="grid aspect-square grid-cols-8 overflow-hidden rounded-2xl border-4 border-sky-900" role="group" aria-label="Reversi tahtası">
        {position.discs.map((disc, index) => <button type="button" key={index}
          aria-label={`${Math.floor(index / 8) + 1}. satır ${index % 8 + 1}. sütun · ${name(disc)}`}
          disabled={!allowed.has(index)} onClick={() => onPlay(index)}
          className="grid aspect-square min-w-0 place-items-center border border-sky-300 bg-sky-100 enabled:bg-sky-200 enabled:hover:bg-sky-300">
          {disc ? <span className={`aspect-square w-[76%] rounded-full border-2 border-white/70 shadow-sm ${colors[disc]}`} /> :
            allowed.has(index) && <span aria-hidden="true" className="size-2 rounded-full bg-sky-900" />}
        </button>)}
      </div>
    </div>;
  }

  if (position.kind === 'uc-tas') {
    const origins = new Set(moves.filter(move => typeof move === 'string').map(move => Number(move.split(':')[0])));
    return <div className="max-w-[340px] space-y-2">
      <p className="text-sm font-semibold">{position.placed < 6 ? 'Taşları sırayla yerleştirin.' : 'Taşınızı komşu boş noktaya kaydırın.'}</p>
      <div className="grid aspect-square grid-cols-3 gap-1 rounded-2xl bg-[#781e48] p-1.5" role="group" aria-label="Üç Taş tahtası">
        {position.stones.map((stone, i) => {
          const move = position.placed < 6 ? i : `${from}:${i}`;
          const available = allowed.has(move);
          return <button key={i} type="button" aria-pressed={i === from} aria-label={`${i + 1}. nokta · ${name(stone)}`}
            disabled={!available && !origins.has(i)} onClick={() => {
              if (available) { onPlay(move); select(null); }
              else select(from === i ? null : i);
            }} className={`grid aspect-square place-items-center rounded-lg bg-sky-50 enabled:hover:bg-sky-200 ${i === from ? 'ring-4 ring-inset ring-amber-400' : ''}`}>
            {stone ? <span className={`aspect-square w-[60%] rounded-full shadow-md ${colors[stone]}`} /> :
              available && <span aria-hidden="true" className="size-2.5 rounded-full bg-sky-800" />}
          </button>;
        })}
      </div>
    </div>;
  }

  return <div className="max-w-[400px] space-y-2">
    <p className="text-sm font-semibold">Mavi {position.boxes.filter(box => box === 1).length} · Bordo {position.boxes.filter(box => box === 2).length}</p>
    <div className="grid aspect-square grid-cols-7 grid-rows-7 place-items-center rounded-2xl border-2 border-sky-200 bg-sky-50 p-2" role="group" aria-label="Nokta ve Kutu tahtası">
      {Array.from({ length: 49 }, (_, index) => {
        const r = Math.floor(index / 7), c = index % 7;
        if (!(r % 2) && !(c % 2)) return <span key={index} className="size-3 rounded-full bg-slate-800" />;
        if (r % 2 && c % 2) {
          const claimed = position.boxes[Math.floor(r / 2) * 3 + Math.floor(c / 2)];
          return <span key={index} className={`grid size-[78%] place-items-center rounded-lg text-[10px] font-semibold text-white ${colors[claimed]}`}>{claimed ? name(claimed) : ''}</span>;
        }
        const horizontal = !(r % 2);
        const edge = horizontal ? r / 2 * 3 + Math.floor(c / 2) : 12 + Math.floor(r / 2) * 4 + c / 2;
        const owner = position.edges[edge];
        return <button key={index} type="button" disabled={!allowed.has(edge)} onClick={() => onPlay(edge)}
          aria-label={`${horizontal ? 'Yatay' : 'Dikey'} çizgi · ${Math.floor(r / 2) + 1}. sıra ${Math.floor(c / 2) + 1}. sütun${owner ? ' · ' + name(owner) : ''}`}
          className="grid size-full place-items-center rounded-lg enabled:hover:bg-sky-200">
          <span aria-hidden="true" className={`rounded-full ${horizontal ? 'h-1.5 w-full' : 'h-full w-1.5'} ${owner ? colors[owner] : 'bg-sky-200'}`} />
        </button>;
      })}
    </div>
  </div>;
}
