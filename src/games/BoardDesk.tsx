import { useEffect, useMemo, useState } from 'react';
import type { Square } from 'chess.js';
import {
  boardActions, boardPosition, boardTitles, chessActions, chessOutcome, chessPosition, computerAction,
  type Action, type BoardGame, type Difficulty, type Player,
} from './boardGames';
import { useGameRoom } from './useGameRoom';

export const primaryButton = 'rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-45';
export const secondaryButton = 'rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-45';
const chessPieces = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};
const pieceNames = { k: 'şah', q: 'vezir', r: 'kale', b: 'fil', n: 'at', p: 'piyon' };
const instructions: Record<BoardGame, string> = {
  chess: 'Taşa, ardından gideceği kareye dokunun. Piyon son sıraya ulaşınca terfi edeceği taşı seçin.',
  mangala: 'Taş dağıtmak için kendi kuyularınızdan birini seçin. Hazinenizde daha çok taş biriktirmeye çalışın. Bir oyun tek set sürer.',
  orbit: 'Boş kareye taş koyun. Satırınız bir kare döner. Mavi sağa, turuncu sola kaydırır. Yatay, dikey veya çapraz beşli sıra kazanır.',
  path: 'Piyonunuzu bir kare ilerletin veya bir engel koyun. Karşı piyon önünüzdeyse üzerinden atlayın. Her oyuncunun altı engeli var. Her iki tarafın da yolu açık kalmalı. Karşı sıraya ilk ulaşan kazanır.',
};

function playerName(game: BoardGame, side: Player) {
  return game === 'chess' ? side === 0 ? 'Beyaz' : 'Siyah' : side === 0 ? 'Mavi' : 'Turuncu';
}

export function BoardDesk({ selectedGame, difficulty, invitation }: {
  selectedGame: BoardGame; difficulty: Difficulty; invitation: string;
}) {
  const online = useGameRoom();
  const [mode, setMode] = useState<'solo' | 'online'>(() => invitation || online.session ? 'online' : 'solo');
  const [localMoves, setLocalMoves] = useState<Action[]>([]);
  const [from, setFrom] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<string[]>([]);
  const [barrier, setBarrier] = useState(false);
  const [code, setCode] = useState(invitation);
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const room = mode === 'online' ? online.room : null;
  const game = mode === 'online' ? online.session?.game ?? selectedGame : selectedGame;
  const side = room ? online.session?.side ?? 0 : 0;
  const moves = room?.moves ?? localMoves;
  const position = useMemo(() => game === 'chess' ? chessPosition(moves) : boardPosition(game, moves), [game, moves]);
  const chess = 'board' in position ? position : null;
  const board = 'cells' in position ? position : null;
  const result = chess ? chessOutcome(chess) : board!.outcome;
  const turn = chess ? chess.turn() === 'w' ? 0 : 1 : board!.turn;
  const canPlay = result === null && turn === side && (mode === 'solo' || Boolean(room?.ready && !online.busy && !online.connectionError));

  useEffect(() => {
    online.setEnded(mode === 'online' && Boolean(room) && result !== null);
  }, [result, mode, Boolean(room), online.setEnded]);

  useEffect(() => {
    if (mode !== 'solo' || turn !== 1 || result !== null) return;
    let active = true;
    let worker: Worker | undefined;
    const apply = (action: Action | undefined) => {
      if (active && action !== undefined) setLocalMoves((current) => [...current, action]);
    };
    const timer = window.setTimeout(() => {
      try {
        worker = new Worker(new URL('./opponent.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (event: MessageEvent<Action | undefined>) => apply(event.data);
        worker.onerror = () => apply(computerAction(game, moves, difficulty));
        worker.postMessage({ game, moves, difficulty });
      } catch {
        apply(computerAction(game, moves, difficulty));
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); worker?.terminate(); };
  }, [mode, turn, result, game, moves, difficulty]);

  function play(action: Action) {
    if (!canPlay) return;
    setFrom(null);
    setPromotion([]);
    if (mode === 'online') void online.play(action);
    else setLocalMoves((current) => [...current, action]);
  }

  function changeMode(next: 'solo' | 'online') {
    setMode(next);
    setFrom(null);
    setBarrier(false);
    setPromotion([]);
  }

  function reset() {
    setLocalMoves([]);
    setFrom(null);
    setPromotion([]);
    setBarrier(false);
  }

  function clickSquare(square: Square) {
    if (!chess || !canPlay || promotion.length) return;
    const match = from ? chessActions(chess, from).filter((move) => move.slice(2, 4) === square) : [];
    if (match.length > 1) { setPromotion(match); return; }
    if (match.length === 1) { play(match[0]); return; }
    setFrom(chess.get(square)?.color === chess.turn() ? square : null);
  }

  const validMoves = board ? boardActions(game as Exclude<BoardGame, 'chess'>, board) : [];
  const destinations = from && chess ? chessActions(chess, from).map((move) => move.slice(2, 4)) : [];
  const waiting = mode === 'online' && !room?.ready;
  const status = room && waiting ? 'Oda hazır. İkinci oyuncu bekleniyor.' :
    result === 'draw' ? 'Oyun berabere bitti.' : result !== null ? `${playerName(game, result)} kazandı.` :
    canPlay ? `Sıra sizde · ${playerName(game, turn)}` :
    mode === 'solo' ? 'Bilgisayar düşünüyor…' : `Sıra ${playerName(game, turn)} oyuncuda.`;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={mode === 'solo' ? primaryButton : secondaryButton} onClick={() => changeMode('solo')}>Bilgisayara karşı</button>
      <button type="button" className={mode === 'online' ? primaryButton : secondaryButton} onClick={() => changeMode('online')}>Çevrimiçi</button>
      {mode === 'solo' && <button type="button" className={secondaryButton} onClick={reset}>Yeniden başlat</button>}
    </div>
    {mode === 'online' && !room && <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <p className="text-sm text-slate-700">Bir arkadaşınıza davet bağlantısı gönderin veya onun oda kodunu girin.</p>
      <button disabled={online.busy || Boolean(online.session)} type="button" className={primaryButton} onClick={() => online.connect(selectedGame)}>{boardTitles[selectedGame]} odası aç</button>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void online.connect(selectedGame, code); }}>
        <input aria-label="Oda kodu" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} maxLength={14} placeholder="Oda kodu" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3" />
        <button disabled={online.busy || Boolean(online.session)} className={secondaryButton}>Odaya katıl</button>
      </form>
      {online.session && <button type="button" className={secondaryButton} onClick={online.leave}>Oturumu kapat</button>}
    </div>}
    {mode === 'online' && room && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm">
      <span className="font-semibold">{boardTitles[room.game]} · Oda {room.code} · {playerName(game, side)}</span>
      <button className={secondaryButton} type="button" onClick={async () => {
        const invite = new URL(location.pathname, location.origin);
        invite.searchParams.set('room', room.code);
        try {
          await navigator.clipboard.writeText(invite.href);
          setCopied(true);
        } catch { setCopied(false); }
      }}>{copied ? 'Davet kopyalandı' : 'Davet bağlantısını kopyala'}</button>
      {!confirmLeave ? <button className={secondaryButton} disabled={online.busy} type="button" onClick={() => setConfirmLeave(true)}>Ayrıl</button> :
        <><button className={secondaryButton} type="button" onClick={() => { online.leave(); setConfirmLeave(false); setCopied(false); }}>Odadan ayrılmayı onayla</button>
          <button className={secondaryButton} type="button" onClick={() => setConfirmLeave(false)}>İptal</button></>}
    </div>}
    {mode === 'online' && (online.error || online.connectionError) &&
      <p role="alert" className="max-w-xl rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{online.error ?? online.connectionError}</p>}
    {(mode === 'solo' || room) && <>
      <p className="max-w-xl text-sm text-slate-600">{instructions[game]}</p>
      <p role="status" className="text-base font-semibold text-slate-900">{status}{chess?.inCheck() && result === null && ' · Şah tehdidi'}</p>
      {chess && <div className="grid aspect-square w-full max-w-[560px] grid-cols-8 overflow-hidden rounded-xl border border-slate-300" aria-label="Satranç tahtası">
        {(side === 0 ? chess.board().flat() : chess.board().flat().reverse()).map((piece, i) => {
          const squareIndex = side === 0 ? i : 63 - i;
          const r = Math.floor(squareIndex / 8);
          const c = squareIndex % 8;
          const square = (String.fromCharCode(97 + c) + String(8 - r)) as Square;
          const dark = (r + c) % 2 !== 0;
          const target = destinations.includes(square);
          return <button key={square} type="button" disabled={!canPlay || Boolean(promotion.length)} onClick={() => clickSquare(square)}
            aria-pressed={from === square} aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'beyaz' : 'siyah'} ${pieceNames[piece.type]}` : ''}`}
            className={`relative min-w-0 leading-none text-[clamp(1.4rem,7vw,3rem)] focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-blue-800 ${dark ? 'bg-[#ad8061]' : 'bg-[#f7e8cb]'} ${from === square ? 'ring-4 ring-inset ring-blue-700' : ''}`}>
            {piece && <span className={piece.color === 'w' ? 'text-white drop-shadow-[0_1px_1px_#172033]' : 'text-[#202937]'}>{chessPieces[piece.color][piece.type]}</span>}
            {target && <span aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto size-3 rounded-full bg-blue-800/70" />}
            {c === (side === 0 ? 0 : 7) && <span className="absolute left-0.5 top-0.5 text-[9px] font-bold text-slate-900">{8 - r}</span>}
            {r === (side === 0 ? 7 : 0) && <span className="absolute bottom-0.5 right-0.5 text-[9px] font-bold text-slate-900">{square[0]}</span>}
          </button>;
        })}
      </div>}
      {promotion.length > 0 && <div className="flex flex-wrap items-center gap-2" aria-label="Piyon terfisi">
        {promotion.map((move) => <button type="button" key={move} className={secondaryButton} onClick={() => play(move)}>{pieceNames[move[4] as keyof typeof pieceNames]}</button>)}
        <button type="button" className={secondaryButton} onClick={() => { setPromotion([]); setFrom(null); }}>İptal</button>
      </div>}
      {board && game === 'mangala' && <div className="max-w-xl space-y-2 rounded-xl bg-amber-100 p-3" aria-label="Mangala tahtası">
        {([side === 0 ? 1 : 0, side] as Player[]).map((row) => {
          const indices = row === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
          if (row !== side) indices.reverse();
          return <div key={row}>
            <p className="mb-1 text-sm font-semibold text-amber-950">{playerName(game, row)} hazine {board.cells[row === 0 ? 6 : 13]}</p>
            <div className="grid grid-cols-6 gap-1.5">{indices.map((pit) =>
              <button key={pit} type="button" aria-label={`${playerName(game, row)} kuyu ${pit % 7 + 1}, ${board.cells[pit]} taş`}
                disabled={!canPlay || !validMoves.includes(pit)} onClick={() => play(pit)}
                className="min-h-12 rounded-full border-2 border-amber-800 bg-amber-700 font-bold text-white enabled:hover:bg-amber-900 disabled:border-amber-300 disabled:bg-amber-200 disabled:text-amber-950">{board.cells[pit]}</button>)}</div>
          </div>;
        })}
      </div>}
      {board && (game === 'orbit' || game === 'path') && <>
        {game === 'path' && <div className="flex flex-wrap gap-2 items-center">
          <button type="button" className={!barrier ? primaryButton : secondaryButton} onClick={() => setBarrier(false)}>Piyonu oynat</button>
          <button type="button" className={barrier ? primaryButton : secondaryButton} onClick={() => setBarrier(true)}>Engel koy ({board.walls[side]})</button>
        </div>}
        <div className="grid aspect-square w-full max-w-[500px] grid-cols-7 gap-1 rounded-xl bg-slate-300 p-1.5" aria-label={boardTitles[game] + ' tahtası'}>
          {(side === 0 ? board.cells : board.cells.slice().reverse()).map((cell, index) => {
            const i = side === 0 ? index : 48 - index;
            const owner = game === 'orbit' ? cell - 1 : board.pawns.indexOf(i);
            const obstacle = game === 'path' && cell;
            const action = game === 'path' && barrier ? 49 + i : i;
            const enabled = canPlay && validMoves.includes(action);
            return <button type="button" key={i} disabled={!enabled} onClick={() => play(action)}
              aria-label={`${Math.floor(i / 7) + 1}. sıra, ${i % 7 + 1}. sütun${owner === 0 ? ', Mavi' : owner === 1 ? ', Turuncu' : obstacle ? ', engel' : ''}`}
              className={`grid place-items-center rounded-md ${obstacle ? 'bg-slate-600' : 'bg-white'} ${enabled ? 'hover:bg-blue-100 ring-1 ring-inset ring-blue-300' : ''}`}>
              {owner >= 0 && <span className={`aspect-square w-3/5 rounded-full ${owner === 0 ? 'bg-blue-600' : 'bg-orange-500'}`} />}
            </button>;
          })}
        </div>
      </>}
    </>}
  </div>;
}
