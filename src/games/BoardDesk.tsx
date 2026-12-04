import type { GameResult } from '../classroom/protocol';
import { newResultId } from '../classroom/client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PieceSymbol, Square } from 'chess.js';
import { Maximize, Minimize, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import {
  boardActions, boardTitles, chessActions, chessOutcome, computerAction, gamePosition,
  type Action, type BoardGame, type Difficulty, type Player,
} from './boardGames';
import { ClassicBoard } from './ClassicBoard';
import { isClassic } from './classicGames';
import { isTraditional } from './traditionalGames';
import { TraditionalBoard } from './TraditionalBoard';
import { useGameRoom } from './useGameRoom';
import { ChessBoard } from './chess/ChessBoard';
import { ChessNotation } from './chess/ChessNotation';
import { ChessSettings } from './chess/ChessSettings';
import type { ChessSettingsState } from './chess/chessPreferences';
import { ChessPiece, pieceNames } from './chess/ChessPiece';
import { useChessAudio } from './chess/useChessAudio';
import { ClockFace, TableClock, TimeControlPicker, useClockTick } from './chess/ChessClock';
import { chessTimeControls, createChessClock, flagChessClock, switchChessClock, timeoutOutcome, type ChessClockState, type TimeControl } from './chess/chessClock';

export const primaryButton = 'rounded-lg brand-action px-3 py-2.5 text-sm font-semibold disabled:opacity-45';
export const secondaryButton = 'rounded-lg border border-indigo-200 bg-white px-3 py-2.5 text-sm font-semibold text-indigo-950 hover:bg-indigo-50 disabled:opacity-45';
const instructions: Record<BoardGame, string> = {
  chess: 'Taşa, ardından gideceği kareye dokunun. Piyon son sıraya ulaşınca terfi edeceği taşı seçin.',
  mangala: 'Taş dağıtmak için kendi kuyularınızdan birini seçin. Hazinenizde daha çok taş biriktirmeye çalışın. Bir oyun tek set sürer.',
  dama: 'Taşınızı yatay veya ileri oynatın. En çok taşı alabileceğiniz hamleyi seçmeniz gerekir. Son sıraya ulaşan taş dama olur.',
  'dokuz-tas': 'Sırayla birer taş yerleştirin. Aynı çizgide üç taş dizince rakipten bir taş alın. Yerleştirme bitince taşları komşu noktalara taşıyın. Üç taşı kalan oyuncu boş noktalara sıçrayabilir.',
  orbit: 'Boş kareye taş koyun. Satırınız bir kare döner. Mavi sağa, bordo sola kaydırır. Yatay, dikey veya çapraz beşli sıra kazanır.',
  nim: 'Bir yığın seçin ve o yığından kaç taş alacağınızı belirleyin. Son taşı alan kazanır.',
  reversi: 'Rakip taşları iki kendi taşınızın arasına sıkıştırabileceğiniz boş kareyi seçin.',
  'uc-tas': 'Üç taşınızı aynı çizgiye dizin. Taşlar yerleşince komşu boş noktaya kaydırın.',
  'nokta-kutu': 'İki komşu nokta arasına bir çizgi çekin. Kareyi tamamlayan oyuncu yeniden oynar.',
  path: 'Piyonunuzu bir kare ilerletin veya bir engel koyun. Karşı piyon önünüzdeyse üzerinden atlayın. Her oyuncunun altı engeli var. Her iki tarafın da yolu açık kalmalı. Karşı sıraya ilk ulaşan kazanır.',
};

function playerName(game: BoardGame, side: Player) {
  return game === 'chess' ? side === 0 ? 'Beyaz' : 'Siyah' : side === 0 ? 'Mavi' : 'Bordo';
}

function ChessDialog({ title, large = false, onClose, children }: {
  title: string; large?: boolean; onClose: () => void; children: ReactNode;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => { element.current?.showModal(); }, []);
  return <dialog ref={element} aria-label={title} onClose={onClose}
    className={large ? 'chess-focus-dialog' : 'chess-clock-dialog'}>
    <div className="chess-dialog-layout">
      <div className="chess-dialog-header">
        <h2 className="text-base font-bold text-indigo-950">{title}</h2>
        <button type="button" className={secondaryButton} onClick={() => element.current?.close()}>
          {large && <Minimize className="mr-1 inline size-4" aria-hidden="true" />} Kapat
        </button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function BoardDesk({ selectedGame, difficulty, invitation, onResult, chessSettings }: {
  selectedGame: BoardGame; difficulty: Difficulty; invitation: string; onResult?: (result: GameResult) => void; chessSettings: ChessSettingsState;
}) {
  const online = useGameRoom();
  const audio = useChessAudio(chessSettings.preferences);
  const [soloId, setSoloId] = useState(newResultId);
  const [mode, setMode] = useState<'solo' | 'online'>(() => invitation || online.session ? 'online' : 'solo');
  const [control, setControl] = useState<TimeControl>('untimed');
  const [roomControl, setRoomControl] = useState<TimeControl>('untimed');
  const [local, setLocal] = useState<{ moves: Action[]; clock: ChessClockState | null }>({ moves: [], clock: null });
  const [focusBoard, setFocusBoard] = useState(false);
  const [tableClock, setTableClock] = useState(false);
  const [from, setFrom] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<string[]>([]);
  const [barrier, setBarrier] = useState(false);
  const [code, setCode] = useState(invitation);
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const room = mode === 'online' ? online.room : null;
  const game = mode === 'online' ? online.session?.game ?? selectedGame : selectedGame;
  const side = room ? online.session?.side ?? 0 : 0;
  const moves = room?.moves ?? local.moves;
  const position = useMemo(() => gamePosition(game, moves), [game, moves]);
  const chess = 'board' in position ? position : null;
  const board = 'walls' in position ? position : null;
  const traditional = 'reserves' in position ? position : null;
  const classic = 'kind' in position ? position : null;
  const positionResult = 'outcome' in position ? position.outcome : chessOutcome(position);
  const turn = 'outcome' in position ? position.turn : position.turn() === 'w' ? 0 : 1;
  const clock = chess ? mode === 'solo' ? local.clock : room?.clock : null;
  const now = useClockTick(clock?.runningSince != null && positionResult === null);
  const clockNow = room?.serverNow != null ? room.serverNow + Math.max(0, now - room.receivedAt) : now;
  const expired = clock && positionResult === null ? flagChessClock(clock, turn, clockNow) : clock;
  const flagged = mode === 'solo' ? expired?.flagged : clock?.flagged;
  const result = chess && flagged != null ? timeoutOutcome(chess, flagged) : positionResult;
  const clockWaiting = mode === 'solo' && clock?.runningSince === null && flagged == null && !moves.length;
  const canPlay = result === null && !clockWaiting && expired?.flagged == null && turn === side &&
    (mode === 'solo' || Boolean(room?.ready && !online.busy && !online.connectionError));

  useEffect(() => {
    online.setEnded(mode === 'online' && Boolean(room) && result !== null);
  }, [result, mode, Boolean(room), online.setEnded]);

  useEffect(() => {
    if (!onResult || result === null || (mode === 'online' && !room?.ready)) return;
    const id = room ? 'online-' + room.code : soloId;
    onResult({ id, game, mode, outcome: result === 'draw' ? 'draw' : result === side ? 'win' : 'loss' });
  }, [game, mode, onResult, result, room?.code, room?.ready, side, soloId]);

  function applyLocalMove(action: Action, expected: Action[], player: Player) {
    const at = performance.now();
    setLocal(current => {
      if (current.moves !== expected) return current;
      const running = current.clock && flagChessClock(current.clock, player, at);
      if (running && (running.flagged !== null || running.runningSince === null)) return current;
      const nextMoves = [...current.moves, action];
      if (!running) return { moves: nextMoves, clock: null };
      const nextPosition = gamePosition('chess', nextMoves);
      const finished = 'board' in nextPosition && chessOutcome(nextPosition) !== null;
      return { moves: nextMoves, clock: switchChessClock(running, player, at, finished) };
    });
  }

  useEffect(() => {
    if (mode !== 'solo' || turn !== 1 || result !== null) return;
    let active = true;
    let worker: Worker | undefined;
    const apply = (action: Action | undefined) => {
      if (active && action !== undefined) applyLocalMove(action, moves, 1);
    };
    const timer = window.setTimeout(() => {
      try {
        worker = new Worker(new URL('./opponent.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (event: MessageEvent<Action | undefined>) => apply(event.data);
        worker.onerror = () => apply(computerAction(game, moves, difficulty, 180));
        worker.postMessage({ game, moves, difficulty });
      } catch {
        apply(computerAction(game, moves, difficulty, 180));
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); worker?.terminate(); };
  }, [mode, turn, result, game, moves, difficulty]);

  function play(action: Action) {
    if (!canPlay) return;
    setFrom(null);
    setPromotion([]);
    if (mode === 'online') void online.play(action);
    else applyLocalMove(action, moves, side);
  }

  function changeMode(next: 'solo' | 'online') {
    setMode(next);
    setFrom(null);
    setBarrier(false);
    setPromotion([]);
  }

  function reset(nextControl = control) {
    setSoloId(newResultId());
    setLocal({ moves: [], clock: createChessClock(nextControl) });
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

  const validMoves = board && game !== 'chess' && !isTraditional(game) && !isClassic(game) ? boardActions(game, board) : [];
  const destinations = from && chess ? chessActions(chess, from).map((move) => move.slice(2, 4)) : [];
  const waiting = mode === 'online' && !room?.ready;
  const status = room && waiting ? 'Oda hazır. İkinci oyuncu bekleniyor.' :
    flagged != null ? `${playerName(game, flagged)} süreyi doldurdu. ${result === 'draw' ? 'Berabere.' : `${playerName(game, result!)} kazandı.`}` :
    result === 'draw' ? 'Oyun berabere bitti.' : result !== null ? `${playerName(game, result)} kazandı.` :
    clockWaiting ? 'Başlamak için saati başlatın.' : expired?.flagged != null ? 'Süre doldu. Sunucu bekleniyor…' :
    canPlay ? `Sıra sizde · ${playerName(game, turn)}` :
    mode === 'solo' ? 'Bilgisayar düşünüyor…' : `Sıra ${playerName(game, turn)} oyuncuda.`;

  const chessSurface = chess && <div className="chess-play-surface">
    {clock && <div className="chess-match-clock">
      <ClockFace clock={expired ?? clock} now={clockNow} turn={turn} side={side} />
      {clockWaiting && <button type="button" className={primaryButton} onClick={() => {
        const at = performance.now();
        setLocal(current => current.clock && current.clock.runningSince === null ?
          { ...current, clock: { ...current.clock, runningSince: at } } : current);
      }}>Saati başlat</button>}
    </div>}
    <ChessBoard key={room?.code ?? soloId} position={chess} moveCount={moves.length} side={side}
      selected={from} destinations={destinations} canPlay={canPlay && !promotion.length}
      status={status} finished={result !== null} onSquare={clickSquare} playSound={audio.play} preferences={chessSettings.preferences} />
    {canPlay && promotion.length > 0 && <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Piyon terfisi">
      {promotion.map((move) => {
        const type = move[4] as PieceSymbol;
        return <button type="button" key={move} className={`${secondaryButton} flex items-center gap-1.5 py-1.5`} onClick={() => play(move)}>
          <span className="chess-promotion-piece"><ChessPiece type={type} color={chess.turn()} style={chessSettings.preferences.pieces} /></span>{pieceNames[type]}
        </button>;
      })}
      <button type="button" className={secondaryButton} onClick={() => { setPromotion([]); setFrom(null); }}>İptal</button>
    </div>}
  </div>;

  return <div className="space-y-4"
    onPointerDownCapture={chess && audio.enabled ? audio.unlock : undefined}
    onKeyDownCapture={chess && audio.enabled ? audio.unlock : undefined}>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={mode === 'solo'} className={mode === 'solo' ? primaryButton : secondaryButton} onClick={() => changeMode('solo')}>Bilgisayara karşı</button>
      <button type="button" aria-pressed={mode === 'online'} className={mode === 'online' ? primaryButton : secondaryButton} onClick={() => changeMode('online')}>Çevrimiçi</button>
      {mode === 'solo' && (chess
        ? <button type="button" aria-label="Yeniden başlat" title="Yeniden başlat" className={secondaryButton} onClick={() => reset()}><RotateCcw className="size-5" aria-hidden="true" /></button>
        : <button type="button" className={secondaryButton} onClick={() => reset()}>Yeniden başlat</button>)}
      {chess && <button type="button" aria-pressed={audio.enabled} aria-label="Oyun sesi" title={audio.enabled ? 'Sesi kapat' : 'Sesi aç'} className={secondaryButton} onClick={() => {
        if (chessSettings.preferences.muted) void audio.unlock();
        chessSettings.update('muted', !chessSettings.preferences.muted);
      }}>
        {audio.enabled ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
      </button>}
    </div>
    {chess && <div className="flex flex-wrap items-end gap-2">
      {mode === 'solo' || !room ? <TimeControlPicker value={mode === 'solo' ? control : roomControl}
        disabled={mode === 'solo' && (local.moves.length > 0 || local.clock?.runningSince != null) && result === null}
        onChange={next => {
          if (mode === 'online') { setRoomControl(next); return; }
          setControl(next);
          reset(next);
        }} /> :
        <p className="rounded-lg border border-indigo-100 bg-white px-3 py-2 text-sm font-semibold">
          {chessTimeControls[room.clock?.control ?? 'untimed'].label}
        </p>}
      {(mode === 'solo' || room) && <button type="button" className={secondaryButton} onClick={() => setFocusBoard(true)}>
        <Maximize className="mr-1 inline size-4" aria-hidden="true" /> Tahta modu
      </button>}
      <button type="button" className={secondaryButton} onClick={() => setTableClock(true)}>
        <Timer className="mr-1 inline size-4" aria-hidden="true" /> Masa saati
      </button>
    </div>}
    {tableClock && <ChessDialog title="Masa saati" onClose={() => setTableClock(false)}>
      <TableClock initialControl={control === 'untimed' ? 'rapid' : control} actionClass={primaryButton} secondaryClass={secondaryButton} />
    </ChessDialog>}
    {mode === 'online' && !room && <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <p className="text-sm text-slate-700">Yeni bir oda açıp oluşan 10 haneli kodu arkadaşına ver veya arkadaşının verdiği oda kodunu girip hemen bağlan.</p>
      <button disabled={online.busy || Boolean(online.session)} type="button" className={primaryButton} onClick={() => online.connect(selectedGame, undefined, roomControl)}>{boardTitles[selectedGame]} odası aç</button>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void online.connect(selectedGame, code); }}>
        <input aria-label="Oda kodu" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} maxLength={120} placeholder="10 haneli oda kodunu girin" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono uppercase" />
        <button disabled={online.busy || Boolean(online.session)} className={secondaryButton}>Odaya katıl</button>
      </form>
      {online.session && <button type="button" className={secondaryButton} onClick={online.leave}>Oturumu kapat</button>}
    </div>}
    {mode === 'online' && room && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-sm">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-semibold text-slate-900">{boardTitles[room.game]} · {playerName(game, side)}</span>
        <span className="rounded-md bg-white border border-blue-200 px-2.5 py-1 font-mono font-bold tracking-wider text-blue-900 select-all">
          {room.code}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={secondaryButton} type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(room.code);
            setCopied(true);
          } catch { setCopied(false); }
        }}>{copied ? 'Kod kopyalandı' : 'Oda kodunu kopyala'}</button>
        <button className={secondaryButton} type="button" onClick={async () => {
          const invite = new URL(location.pathname, location.origin);
          invite.searchParams.set('room', room.code);
        invite.searchParams.set('oyun', room.game);
          try {
            await navigator.clipboard.writeText(invite.href);
            setCopied(true);
          } catch { setCopied(false); }
        }}>Davet linki</button>
        {!confirmLeave ? <button className={secondaryButton} disabled={online.busy} type="button" onClick={() => setConfirmLeave(true)}>Ayrıl</button> :
          <><button className={secondaryButton} type="button" onClick={() => { online.leave(); setConfirmLeave(false); setCopied(false); }}>Odadan ayrılmayı onayla</button>
            <button className={secondaryButton} type="button" onClick={() => setConfirmLeave(false)}>İptal</button></>}
      </div>
    </div>}
    {mode === 'online' && (online.error || online.connectionError) &&
      <p role="alert" className="max-w-xl rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{online.error ?? online.connectionError}</p>}
    {(mode === 'solo' || room) && <>
      {chess ? <>
        {focusBoard ? <ChessDialog title="Tahta modu" large onClose={() => setFocusBoard(false)}>
          <div className="chess-focus-area" data-promotion={canPlay && promotion.length > 0} data-clock={Boolean(clock)} data-clock-waiting={clockWaiting}>
            {chessSurface}
          </div>
        </ChessDialog> : chessSurface}
        <ChessNotation position={chess} />
        <ChessSettings {...chessSettings} />
        <p className="max-w-xl text-sm text-slate-600">{instructions.chess}</p>
      </> : <>
        <p className="max-w-xl text-sm text-slate-600">{instructions[game]}</p>
        <p role="status" className="text-base font-semibold text-slate-900">{status}</p>
      </>}
      {classic && <ClassicBoard key={room?.code ?? mode} position={classic} canPlay={canPlay} onPlay={play} />}
      {traditional && isTraditional(game) && <TraditionalBoard key={room?.code ?? mode} game={game} position={traditional} side={side} canPlay={canPlay} onPlay={play} />}
      {board && game === 'mangala' && <div className="max-w-xl space-y-2 rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-100 to-orange-200 p-3 shadow-inner" aria-label="Mangala tahtası">
        {([side === 0 ? 1 : 0, side] as Player[]).map((row) => {
          const indices = row === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
          if (row !== side) indices.reverse();
          return <div key={row}>
            <p className="mb-1 text-sm font-semibold text-amber-950">{playerName(game, row)} hazine {board.cells[row === 0 ? 6 : 13]}</p>
            <div className="grid grid-cols-6 gap-1.5">{indices.map((pit) =>
              <button key={pit} type="button" aria-label={`${playerName(game, row)} kuyu ${pit % 7 + 1}, ${board.cells[pit]} taş`}
                disabled={!canPlay || !validMoves.includes(pit)} onClick={() => play(pit)}
                className="min-h-12 rounded-full border-2 border-amber-800 bg-amber-700 font-bold text-white shadow-sm enabled:hover:bg-amber-900 disabled:border-amber-300 disabled:bg-orange-50 disabled:text-amber-950">{board.cells[pit]}</button>)}</div>
          </div>;
        })}
      </div>}
      {board && (game === 'orbit' || game === 'path') && <>
        {game === 'path' && <div className="flex flex-wrap gap-2 items-center">
          <button type="button" className={!barrier ? primaryButton : secondaryButton} onClick={() => setBarrier(false)}>Piyonu oynat</button>
          <button type="button" className={barrier ? primaryButton : secondaryButton} onClick={() => setBarrier(true)}>Engel koy ({board.walls[side]})</button>
        </div>}
        <div className="grid aspect-square w-full max-w-[500px] grid-cols-7 gap-1 rounded-2xl bg-gradient-to-br from-[#76284f] to-sky-700 p-2 shadow-sm" aria-label={boardTitles[game] + ' tahtası'}>
          {(side === 0 ? board.cells : board.cells.slice().reverse()).map((cell, index) => {
            const i = side === 0 ? index : 48 - index;
            const owner = game === 'orbit' ? cell - 1 : board.pawns.indexOf(i);
            const obstacle = game === 'path' && cell;
            const action = game === 'path' && barrier ? 49 + i : i;
            const enabled = canPlay && validMoves.includes(action);
            return <button type="button" key={i} disabled={!enabled} onClick={() => play(action)}
              aria-label={`${Math.floor(i / 7) + 1}. sıra, ${i % 7 + 1}. sütun${owner === 0 ? ', Mavi' : owner === 1 ? ', Bordo' : obstacle ? ', engel' : ''}`}
              className={`grid place-items-center rounded-md ${obstacle ? 'bg-fuchsia-800' : (index % 2 ? 'bg-sky-100' : 'bg-sky-50')} ${enabled ? 'hover:bg-blue-100 ring-1 ring-inset ring-blue-300' : ''}`}>
              {owner >= 0 && <span className={`aspect-square w-3/5 rounded-full ${owner === 0 ? 'bg-gradient-to-br from-cyan-300 to-blue-700 ring-1 ring-blue-800 shadow-sm' : 'bg-gradient-to-br from-rose-300 to-[#80254d] ring-1 ring-[#6a1c3b] shadow-sm'}`} />}
            </button>;
          })}
        </div>
      </>}
    </>}
  </div>;
}
