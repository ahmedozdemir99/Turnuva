import { useState } from 'react';
import type { Action } from './boardGames';
import { classicActions, type ClassicState } from './classicGames';

const colors = ['bg-transparent', 'bg-sky-700', 'bg-[#781e48]'];
const name = (piece: number) => piece === 1 ? 'Mavi' : piece === 2 ? 'Bordo' : 'Boş';

export function ClassicBoard({ position, canPlay, onPlay }: {
  position: ClassicState; canPlay: boolean; onPlay: (action: Action) => void;
}) {
  const [from, select] = useState<number | null>(null);
  const [nimPick, setNimPick] = useState<{ pile: number; amount: number } | null>(null);
  const moves = canPlay ? classicActions(position) : [];
  const allowed = new Set(moves);

  if (position.kind === 'nim') {
    const activeColor = position.turn === 0
      ? 'border-sky-800 bg-sky-600 text-white ring-2 ring-sky-300'
      : 'border-[#611337] bg-[#781e48] text-white ring-2 ring-rose-300';
    const confirmColor = position.turn === 0
      ? 'bg-sky-700 hover:bg-sky-800 text-white'
      : 'bg-[#781e48] hover:bg-[#601539] text-white';

    return <div className="max-w-xl space-y-2.5" data-club-board="nim" role="group" aria-label="Nim yığınları">
      <p data-play-instruction className="text-sm font-medium text-slate-700">
        Bir yığından almak istediğiniz taşlara dokunun, ardından <strong className="text-slate-900">Taş Al</strong> butonuna basın. Son taşı alan kazanır.
      </p>
      {position.piles.map((size, i) => {
        const pickedAmount = nimPick?.pile === i && nimPick.amount <= size ? nimPick.amount : 0;
        const pickedAction = pickedAmount > 0 ? i * 8 + pickedAmount : null;
        const canConfirm = pickedAction !== null && allowed.has(pickedAction);

        return (
          <div key={i} className={`space-y-2 rounded-xl border p-2.5 sm:p-3 ${size === 0 ? 'border-slate-200 bg-slate-50/70' : 'border-sky-200 bg-sky-50/70'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-sky-950">
                {i + 1}. yığın · {size > 0 ? `${size} taş` : 'Boş'}
                {pickedAmount > 0 && <span className="ml-2 text-xs font-bold text-[#781e48]">({pickedAmount} taş seçildi)</span>}
              </p>
              {canConfirm && (
                <button
                  type="button"
                  onClick={() => {
                    onPlay(pickedAction);
                    setNimPick(null);
                  }}
                  className={`inline-flex min-h-9 items-center justify-center rounded-lg px-3 py-1.5 text-xs font-bold shadow-sm transition-colors cursor-pointer sm:text-sm ${confirmColor}`}
                >
                  {pickedAmount} Taş Al
                </button>
              )}
            </div>
            {size > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: size }, (_, index) => {
                  const amount = index + 1;
                  const action = i * 8 + amount;
                  const isPicked = amount <= pickedAmount;
                  const selectable = allowed.has(action);
                  return (
                    <button
                      key={amount}
                      type="button"
                      aria-pressed={isPicked}
                      aria-label={`${i + 1}. yığından ${amount} taş seç`}
                      disabled={!selectable}
                      onClick={() => {
                        if (pickedAmount === amount) setNimPick(null);
                        else setNimPick({ pile: i, amount });
                      }}
                      className={`grid size-9 shrink-0 place-items-center rounded-full border-2 shadow-sm transition-transform cursor-pointer disabled:cursor-default disabled:opacity-50 sm:size-10 ${
                        isPicked
                          ? `${activeColor} -translate-y-0.5`
                          : 'border-amber-400 bg-gradient-to-br from-amber-100 to-amber-300 text-amber-950 enabled:hover:-translate-y-0.5 enabled:hover:border-[#781e48]'
                      }`}
                    >
                      <span aria-hidden="true" className={`size-2.5 rounded-full ${isPicked ? 'bg-white/90' : 'bg-amber-700/70'}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>;
  }

  if (position.kind === 'reversi') {
    return <div className="max-w-lg space-y-2">
      <p className="text-sm font-semibold">Mavi {position.discs.filter(disc => disc === 1).length} · Bordo {position.discs.filter(disc => disc === 2).length}
        {position.passed !== null && <span> · {name(position.passed + 1)} hamle yapamadı.</span>}</p>
      <div className="grid aspect-square grid-cols-8 overflow-hidden rounded-2xl border-4 border-sky-900" data-club-board="reversi" role="group" aria-label="Reversi tahtası">
        {position.discs.map((disc, index) => <button type="button" key={index}
          aria-label={`${Math.floor(index / 8) + 1}. satır ${index % 8 + 1}. sütun · ${name(disc)}`}
          disabled={!allowed.has(index)} onClick={() => onPlay(index)}
          className="grid aspect-square min-w-0 place-items-center border border-sky-300 bg-sky-100 enabled:bg-sky-200 enabled:hover:bg-sky-300">
          {disc ? <span key={disc} data-club-stone={disc} className={`game-stone-enter aspect-square w-[76%] rounded-full border-2 border-white/70 shadow-sm ${colors[disc]}`} /> :
            allowed.has(index) && <span aria-hidden="true" className="size-2 rounded-full bg-sky-900" />}
        </button>)}
      </div>
    </div>;
  }

  if (position.kind === 'uc-tas') {
    const origins = new Set(moves.filter(move => typeof move === 'string').map(move => Number(move.split(':')[0])));
    return <div className="max-w-[340px] space-y-2">
      <p data-play-instruction className="text-sm font-semibold">{position.placed < 6 ? 'Taşları sırayla yerleştirin.' : 'Taşınızı komşu boş noktaya kaydırın.'}</p>
      <div className="grid aspect-square grid-cols-3 gap-1 rounded-2xl bg-[#781e48] p-1.5" data-club-board="three" role="group" aria-label="Üç Taş tahtası">
        {position.stones.map((stone, i) => {
          const move = position.placed < 6 ? i : `${from}:${i}`;
          const available = allowed.has(move);
          return <button key={i} type="button" aria-pressed={i === from} aria-label={`${i + 1}. nokta · ${name(stone)}`}
            disabled={!available && !origins.has(i)} onClick={() => {
              if (available) { onPlay(move); select(null); }
              else select(from === i ? null : i);
            }} className={`grid aspect-square place-items-center rounded-lg bg-sky-50 enabled:hover:bg-sky-200 ${i === from ? 'ring-4 ring-inset ring-amber-400' : ''}`}>
            {stone ? <span key={stone} data-club-stone={stone} className={`game-stone-enter aspect-square w-[60%] rounded-full shadow-md ${colors[stone]}`} /> :
              available && <span aria-hidden="true" className="size-2.5 rounded-full bg-sky-800" />}
          </button>;
        })}
      </div>
    </div>;
  }

  const boxCount = (owner: number) => position.boxes.filter(box => box === owner).length;
  return <div className="max-w-[400px] space-y-2">
    <p className="text-sm font-semibold">Mavi {boxCount(1)} · Bordo {boxCount(2)}</p>
    <div
      className="grid aspect-square gap-0.5 rounded-2xl border-2 border-sky-200 bg-sky-50 p-3"
      style={{
        gridTemplateColumns: '0.85rem minmax(0, 1fr) 0.85rem minmax(0, 1fr) 0.85rem minmax(0, 1fr) 0.85rem',
        gridTemplateRows: '0.85rem minmax(0, 1fr) 0.85rem minmax(0, 1fr) 0.85rem minmax(0, 1fr) 0.85rem',
      }}
      role="group"
      data-club-board="boxes" aria-label="Nokta ve Kutu tahtası"
    >
      {Array.from({ length: 49 }, (_, index) => {
        const r = Math.floor(index / 7), c = index % 7;
        if (!(r % 2) && !(c % 2)) return <span key={index} className="place-self-center size-2.5 rounded-full bg-slate-800" />;
        if (r % 2 && c % 2) {
          const claimed = position.boxes[Math.floor(r / 2) * 3 + Math.floor(c / 2)];
          return <span key={index} className={`grid size-full place-items-center rounded-lg text-xs font-bold text-white ${claimed ? colors[claimed] : 'bg-white/60'}`}>{claimed ? name(claimed) : ''}</span>;
        }
        const horizontal = !(r % 2);
        const edge = horizontal ? r / 2 * 3 + Math.floor(c / 2) : 12 + Math.floor(r / 2) * 4 + c / 2;
        const owner = position.edges[edge];
        return <button key={index} type="button" disabled={!allowed.has(edge)} onClick={() => onPlay(edge)}
          aria-label={`${horizontal ? 'Yatay' : 'Dikey'} çizgi · ${Math.floor(r / 2) + 1}. sıra ${Math.floor(c / 2) + 1}. sütun${owner ? ' · ' + name(owner) : ''}`}
          className={`grid size-full place-items-center rounded-md transition-colors ${allowed.has(edge) ? 'cursor-pointer hover:bg-sky-200/80' : ''}`}>
          <span aria-hidden="true" className={`rounded-full ${horizontal ? 'h-2 w-full' : 'h-full w-2'} ${owner ? colors[owner] : 'bg-sky-200/90'}`} />
        </button>;
      })}
    </div>
  </div>;
}
