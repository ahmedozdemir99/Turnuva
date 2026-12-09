import { isClubBuild, supportsQuickOnlineRooms } from '../clubMode';
import { saveGameArchive } from './gameArchive';
import { archiveChessPgn } from './chess/archiveNotation';
import { FullScreenPlay } from './FullScreenPlay';
import './mangalaBoard.css';
import { GameNotice } from './GameNotice';
import type { GameResult } from '../classroom/protocol';
import { newResultId } from '../classroom/client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Chess, PieceSymbol, Square } from 'chess.js';
import { ArrowUpDown, Bot, Check, Copy, Link2, RotateCcw, Swords, Timer, Trophy, Undo2, User, Volume2, VolumeX } from 'lucide-react';
import {
  boardActions, boardTitles, chessActions, chessOutcome, computerAction, gamePosition,
  type Action, type BoardGame, type Difficulty, type Player,
} from './boardGames';
import { ClassicBoard } from './ClassicBoard';
import { isClassic } from './classicGames';
import { isTraditional } from './traditionalGames';
import { TraditionalBoard } from './TraditionalBoard';
import { useGameRoom } from './useGameRoom';
import type { RoomSnapshot } from './roomProtocol';
import { putClubGame } from './chess/chessClubData';
import { ChessBoard } from './chess/ChessBoard';
import { ChessNotation } from './chess/ChessNotation';
import { ChessSettings } from './chess/ChessSettings';
import type { ChessPreferences, ChessSettingsState } from './chess/chessPreferences';
import { ChessPiece, pieceNames } from './chess/ChessPiece';
import { useChessAudio } from './chess/useChessAudio';
import { PlayerClockBadge, TableClock, TimeControlPicker, useClockTick } from './chess/ChessClock';
import { chessTimeControls, createChessClock, flagChessClock, switchChessClock, timeoutOutcome, type ChessClockState, type TimeControl } from './chess/chessClock';

export const primaryButton = 'inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg brand-action px-2.5 py-2 text-[13px] font-semibold leading-none sm:px-3.5 sm:text-sm disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors';
export const secondaryButton = 'game-secondary inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-white px-2.5 py-2 text-[13px] font-semibold leading-none text-indigo-950 hover:bg-indigo-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors';
export const guideButton = 'inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-300 bg-sky-100 px-2.5 py-2 text-[13px] font-semibold leading-none text-sky-950 hover:bg-sky-200 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors';

const instructions: Record<BoardGame, string> = {
  chess: 'Taşa tıklayarak veya sürükleyerek hamle yapın. Piyon son sıraya ulaşınca terfi edeceği taşı seçin.',
  mangala: 'Kendi kuyularınızdan birini seçip taşları dağıtın. Hazinesinde daha çok taş biriktiren oyuncu kazanır.',
  dama: 'Taşınızı yatay veya ileri oynatın. En çok taşı alabileceğiniz hamleyi seçmeniz gerekir. Son sıraya ulaşan taş dama olur.',
  'dokuz-tas': 'Sırayla birer taş yerleştirin. Aynı çizgide üç taş dizince rakipten bir taş alın. Yerleştirme bitince taşları komşu noktalara taşıyın. Üç taşı kalan oyuncu boş noktalara sıçrayabilir.',
  orbit: 'Boş kareye taş koyun. Satırınız bir kare döner. Mavi sağa, bordo sola kaydırır. Yatay, dikey veya çapraz beşli sıra kazanır.',
  nim: 'Bir yığın seçin ve o yığından kaç taş alacağınızı belirleyin. Son taşı alan kazanır.',
  reversi: 'Rakip taşları iki kendi taşınızın arasına sıkıştırabileceğiniz boş kareyi seçin.',
  'uc-tas': 'Üç taşınızı aynı çizgiye dizin. Taşlar yerleşince komşu boş noktaya kaydırın.',
  'nokta-kutu': 'İki komşu nokta arasına bir çizgi çekin. Kareyi tamamlayan oyuncu yeniden oynar.',
  path: 'Piyonunuzu bir kare ilerletin veya bir engel koyun. Karşı piyon önünüzdeyse üzerinden atlayın. Her oyuncunun altı engeli var. Her iki tarafın da yolu açık kalmalı. Karşı sıraya ilk ulaşan kazanır.',
};

const difficultyNames: Record<Difficulty, string> = {
  easy: 'Kolay',
  normal: 'Orta',
  hard: 'Zor',
};

const pieceOrder: Exclude<PieceSymbol, 'k'>[] = ['q', 'r', 'b', 'n', 'p'];
const pieceWeights: Record<Exclude<PieceSymbol, 'k'>, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };
const startPieceCounts: Record<Exclude<PieceSymbol, 'k'>, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 };

function computeMaterial(position: Chess) {
  const counts = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };
  for (const row of position.board()) {
    for (const cell of row) {
      if (!cell || cell.type === 'k') continue;
      counts[cell.color][cell.type] += 1;
    }
  }
  const capturedByWhite: Exclude<PieceSymbol, 'k'>[] = [];
  const capturedByBlack: Exclude<PieceSymbol, 'k'>[] = [];
  let whiteScore = 0;
  let blackScore = 0;
  for (const type of pieceOrder) {
    const missingBlack = Math.max(0, startPieceCounts[type] - counts.b[type]);
    const missingWhite = Math.max(0, startPieceCounts[type] - counts.w[type]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(type);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(type);
    whiteScore += counts.w[type] * pieceWeights[type];
    blackScore += counts.b[type] * pieceWeights[type];
  }
  return {
    capturedByWhite,
    capturedByBlack,
    advantage: [
      Math.max(0, whiteScore - blackScore),
      Math.max(0, blackScore - whiteScore),
    ] as [number, number],
  };
}

function playerName(game: BoardGame, side: Player) {
  return game === 'chess' ? side === 0 ? 'Beyaz' : 'Siyah' : side === 0 ? 'Mavi' : 'Bordo';
}

function ChessDialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => { element.current?.showModal(); }, []);
  return <dialog ref={element} aria-label={title} onClose={onClose}
    className="chess-clock-dialog">
    <div className="chess-dialog-layout">
      <div className="chess-dialog-header">
        <h2 className="text-base font-bold text-indigo-950">{title}</h2>
        <button type="button" className={secondaryButton} onClick={() => element.current?.close()}>
          Kapat
        </button>
      </div>
      {children}
    </div>
  </dialog>;
}

function PlayerStrip({
  label,
  subtitle,
  isBot,
  player,
  isTurn,
  captured,
  advantage,
  clock,
  clockNow,
  turn,
  pieceStyle,
}: {
  label: string;
  subtitle: string;
  isBot: boolean;
  player: Player;
  isTurn: boolean;
  captured: Exclude<PieceSymbol, 'k'>[];
  advantage: number;
  clock: ChessClockState | null | undefined;
  clockNow: number;
  turn: Player;
  pieceStyle: ChessPreferences['pieces'];
}) {
  const opponentColor = player === 0 ? 'b' : 'w';
  return (
    <div className="chess-player-strip" data-turn={isTurn}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`grid size-9 shrink-0 place-items-center rounded-lg border ${
            player === 0
              ? 'border-slate-300 bg-slate-50 text-slate-900'
              : 'border-slate-700 bg-slate-800 text-white'
          }`}
        >
          {isBot ? <Bot className="size-4" /> : <User className="size-4" />}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-bold text-slate-900">{label}</span>
            <span className="text-xs font-medium text-slate-500">{subtitle}</span>
          </div>
          <div className="mt-0.5 flex min-h-4 flex-wrap items-center gap-0.5">
            {captured.map((type, idx) => (
              <span key={`${type}-${idx}`} className="inline-grid size-4 place-items-center">
                <ChessPiece type={type} color={opponentColor} style={pieceStyle} />
              </span>
            ))}
            {advantage > 0 && (
              <span className="ml-1 text-xs font-bold tabular-nums text-slate-700">+{advantage}</span>
            )}
          </div>
        </div>
      </div>
      <div className="shrink-0">
        {clock ? (
          <PlayerClockBadge clock={clock} now={clockNow} turn={turn} player={player} />
        ) : (
          <span
            className={`inline-block rounded-md px-2.5 py-1 text-xs font-semibold ${
              isTurn
                ? 'bg-sky-100 text-sky-950 border border-sky-300'
                : 'text-slate-400'
            }`}
          >
            {isTurn ? 'Sıra' : 'Bekliyor'}
          </span>
        )}
      </div>
    </div>
  );
}

/** Read/write access for a server-assigned tournament match; the normal room client stays disabled. */
type TournamentMatch = {
  id: string;
  side: Player;
  moves: Action[];
  busy: boolean;
  onMove: (move: Action) => void;
};

export function BoardDesk({
  selectedGame,
  difficulty,
  invitation,
  onResult,
  onRoomGameChange,
  chessSettings,
  initialMode = 'solo', initialControl = 'untimed',
  onlineAllowed = supportsQuickOnlineRooms, onChessAnalyze, tournamentMatch,
}: {
  selectedGame: BoardGame;
  difficulty: Difficulty;
  invitation: string;
  onResult?: (result: GameResult) => void;
  onRoomGameChange?: (game: BoardGame) => void;
  chessSettings: ChessSettingsState;
  initialMode?: 'solo' | 'local' | 'online';
  initialControl?: TimeControl;
  onlineAllowed?: boolean;
  onChessAnalyze?: (pgn: string) => void;
  tournamentMatch?: TournamentMatch;
}) {
  const online = useGameRoom(onlineAllowed && !tournamentMatch);
  const assignedRoom = useMemo<RoomSnapshot & {receivedAt:number} | null>(()=>tournamentMatch ? {
    code:tournamentMatch.id, game:selectedGame, ready:true, moves:tournamentMatch.moves, receivedAt:0,
  } : null,[tournamentMatch?.id,tournamentMatch?.moves,selectedGame]);
  const audio = useChessAudio(chessSettings.preferences);
  const [soloId, setSoloId] = useState(newResultId);
  const [mode, setMode] = useState<'solo' | 'local' | 'online'>(() => tournamentMatch || onlineAllowed && (invitation || online.session) ? 'online' : initialMode);
  const [control, setControl] = useState<TimeControl>(initialControl);
  const [roomControl, setRoomControl] = useState<TimeControl>('untimed');
  const [local, setLocal] = useState<{ moves: Action[]; clock: ChessClockState | null }>(() => ({ moves: [], clock: createChessClock(initialControl) }));
  const [tableClock, setTableClock] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [from, setFrom] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<string[]>([]);
  const [barrier, setBarrier] = useState(false);
  const [code, setCode] = useState(invitation);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const room = mode === 'online' ? assignedRoom ?? online.room : null;
  const game = mode === 'online' ? online.session?.game ?? selectedGame : selectedGame;
  const side = room ? tournamentMatch?.side ?? online.session?.side ?? 0 : 0;
  const displaySide: Player = flipped ? (side === 0 ? 1 : 0) : side;
  const moves = room?.moves ?? local.moves;
  const mangalaStones = room?.mangalaStones;
  const position = useMemo(() => gamePosition(game, moves, mangalaStones), [game, moves, mangalaStones]);
  const chess = 'board' in position ? position : null;
  const board = 'walls' in position ? position : null;
  const traditional = 'reserves' in position ? position : null;
  const classic = 'kind' in position ? position : null;
  const positionResult = 'outcome' in position ? position.outcome : chessOutcome(position);
  const turn = 'outcome' in position ? position.turn : position.turn() === 'w' ? 0 : 1;
  const clock = chess ? mode !== 'online' ? local.clock : room?.clock : null;
  const now = useClockTick(clock?.runningSince != null && positionResult === null);
  const clockNow = room?.serverNow != null ? room.serverNow + Math.max(0, now - room.receivedAt) : now;
  const expired = clock && positionResult === null ? flagChessClock(clock, turn, clockNow) : clock;
  const flagged = mode !== 'online' ? expired?.flagged : clock?.flagged;
  const result = chess && flagged != null ? timeoutOutcome(chess, flagged) : positionResult;
  const clockWaiting = mode !== 'online' && clock?.runningSince === null && flagged == null && !moves.length;
  const reviewing = chess !== null && viewPly !== null && viewPly < moves.length;
  const displayedChess = useMemo(() => {
    if (!chess) return null;
    if (viewPly === null || viewPly >= moves.length) return chess;
    const preview = gamePosition('chess', moves.slice(0, viewPly));
    return 'board' in preview ? preview : chess;
  }, [chess, viewPly, moves]);
  const canPlay = !reviewing && result === null && !clockWaiting && expired?.flagged == null && (mode === 'local' || turn === side) &&
    (mode !== 'online' || Boolean(room?.ready && !tournamentMatch?.busy && !online.busy && !online.connectionError));
  const material = useMemo(() => displayedChess ? computeMaterial(displayedChess) : null, [displayedChess]);

  useEffect(() => {
    if (mode === 'online' && online.session?.game) {
      onRoomGameChange?.(online.session.game);
    }
  }, [mode, online.session?.game, onRoomGameChange]);

  useEffect(() => {
    online.setEnded(mode === 'online' && Boolean(room) && result !== null);
  }, [result, mode, Boolean(room), online.setEnded]);

  useEffect(() => {
    if (!onResult || mode === 'local' || result === null || (mode === 'online' && !room?.ready)) return;
    const id = room ? 'online-' + room.code : soloId;
    onResult({ id, game, mode, outcome: result === 'draw' ? 'draw' : result === side ? 'win' : 'loss' });
  }, [game, mode, onResult, result, room?.code, room?.ready, side, soloId]);

  useEffect(() => {
    setViewPly(null);
  }, [moves.length, room?.code, mode]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const [savedStatus,setSavedStatus]=useState('');
  function saveChess(pgn:string, finished:boolean) {
    try {
      putClubGame({id:room?'online-'+room.code:soloId,pgn,date:new Date().toISOString(),
        label:mode==='local'?'Aynı cihaz':mode==='online'?'Çevrimiçi':'Bilgisayar · '+difficultyNames[difficulty],
        result:finished?(result==='draw'?'Berabere':result===0?'Beyaz kazandı':'Siyah kazandı'):'İnceleme için kaydedildi',plies:moves.length});
      if(!finished){
        if(isClubBuild)saveGameArchive({id:room?'online-'+room.code:soloId,game:'chess',mode,outcome:'unfinished',pgn});
        setSavedStatus('Maç geçmişine kaydedildi.');
      }
    }catch{if(!finished)setSavedStatus('Tarayıcıya kaydedilemedi. PGN dosyasını indirebilirsin.');}
  }
  useEffect(()=>{
    if(tournamentMatch||result===null||(mode==='online'&&!room?.ready))return;
    const matchId=room?'online-'+room.code:soloId;
    const outcome=result==='draw'?'draw':mode!=='local'?(result===side?'win':'loss'):
      game==='chess'?(result===0?'white':'black'):(result===0?'blue':'burgundy');
    const pgn=chess?archiveChessPgn(moves,result):undefined;
    if(isClubBuild)saveGameArchive({id:matchId,game,mode,outcome,pgn});
    if(pgn)saveChess(pgn,true);
  },[chess,result,mode,room?.ready,room?.code,soloId,moves,side,game,tournamentMatch]);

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
    setViewPly(null);
    if (tournamentMatch) tournamentMatch.onMove(action);
    else if (mode === 'online') void online.play(action);
    else applyLocalMove(action, moves, turn);
  }

  function undoSoloMoves() {
    if (mode !== 'solo' || result !== null || turn !== side || moves.length < 2) return;
    setFrom(null);
    setPromotion([]);
    setViewPly(null);
    setLocal(current => ({
      ...current,
      moves: current.moves.slice(0, -2),
    }));
  }

  function changeMode(next: 'solo' | 'local' | 'online') {
    if (next === mode || (next === 'online' && !onlineAllowed)) return;
    if (mode !== 'online' && next !== 'online' && moves.length && result === null &&
        !window.confirm('Oyun modu değişince yeni maç başlayacak. Devam edilsin mi?')) return;
    if (next !== 'online') reset();
    else setSavedStatus('');
    setMode(next);
    setFrom(null);
    setBarrier(false);
    setPromotion([]);
    setViewPly(null);
  }

  function reset(nextControl = control) {
    setSoloId(newResultId());
    setLocal({ moves: [], clock: createChessClock(nextControl) });
    setFrom(null);
    setPromotion([]);
    setBarrier(false);
    setViewPly(null);
    setSavedStatus('');
  }

  function clickSquare(square: Square) {
    if (!chess || !canPlay || promotion.length) return;
    const match = from ? chessActions(chess, from).filter((move) => move.slice(2, 4) === square) : [];
    if (match.length > 1) { setPromotion(match); return; }
    if (match.length === 1) { play(match[0]); return; }
    setFrom(chess.get(square)?.color === chess.turn() ? square : null);
  }

  function dropMove(fromSquare: Square, toSquare: Square) {
    if (!chess || !canPlay || promotion.length) return;
    const match = chessActions(chess, fromSquare).filter((move) => move.slice(2, 4) === toSquare);
    if (match.length > 1) { setFrom(fromSquare); setPromotion(match); return; }
    if (match.length === 1) { play(match[0]); return; }
    setFrom(chess.get(toSquare)?.color === chess.turn() ? toSquare : null);
  }

  function rematchOnline() {
    if (!room) return;
    const nextGame = room.game;
    const nextControl = room.clock?.control ?? roomControl;
    online.leave();
    setConfirmLeave(false);
    setCopied(null);
    void online.connect(nextGame, undefined, nextControl);
  }

  const validMoves = board && game !== 'chess' && !isTraditional(game) && !isClassic(game) ? boardActions(game, board) : [];
  const destinations = from && chess && canPlay ? chessActions(chess, from).map((move) => move.slice(2, 4)) : [];
  const waiting = mode === 'online' && !room?.ready;
  const status = reviewing ? `İnceleme modu · ${viewPly}. hamle` :
    room && waiting ? 'Oda hazır. İkinci oyuncu bekleniyor.' :
    flagged != null ? `${playerName(game, flagged)} süreyi doldurdu. ${result === 'draw' ? 'Berabere.' : `${playerName(game, result!)} kazandı.`}` :
    result === 'draw' ? 'Oyun berabere bitti.' : result !== null ? `${playerName(game, result)} kazandı.` :
    clockWaiting ? 'Başlamak için saati başlatın.' : expired?.flagged != null ? 'Süre doldu. Sunucu bekleniyor…' :
    canPlay ? (mode === 'local' ? 'Sıra '+playerName(game,turn)+' oyuncuda.' : `Sıra sizde · ${playerName(game,turn)}`) :
    mode === 'solo' ? 'Bilgisayar düşünüyor…' : `Sıra ${playerName(game, turn)} oyuncuda.`;

  const topPlayer: Player = displaySide === 0 ? 1 : 0;
  const bottomPlayer: Player = displaySide;

  const describePlayer = (player: Player) => {
    if (mode === 'local') return { label: playerName('chess',player), subtitle: 'Aynı cihaz', isBot: false };
    if (mode === 'solo') {
      return player === 0
        ? { label: 'Siz', subtitle: 'Beyaz', isBot: false }
        : { label: 'Bilgisayar', subtitle: `Siyah · ${difficultyNames[difficulty]}`, isBot: true };
    }
    return player === side
      ? { label: 'Siz', subtitle: playerName('chess', player), isBot: false }
      : { label: room?.ready ? 'Rakip' : 'Bekleniyor', subtitle: playerName('chess', player), isBot: false };
  };

  const renderStrip = (player: Player) => {
    if (!material) return null;
    const meta = describePlayer(player);
    const captured = player === 0 ? material.capturedByWhite : material.capturedByBlack;
    return (
      <PlayerStrip
        label={meta.label}
        subtitle={meta.subtitle}
        isBot={meta.isBot}
        player={player}
        isTurn={result === null && turn === player && (mode !== 'online' || Boolean(room?.ready))}
        captured={captured}
        advantage={material.advantage[player]}
        clock={expired ?? clock}
        clockNow={clockNow}
        turn={turn}
        pieceStyle={chessSettings.preferences.pieces}
      />
    );
  };

  const chessBoardBlock = displayedChess && (
    <div className="chess-play-surface">
      {renderStrip(topPlayer)}
      <FullScreenPlay title="Satranç tahtası" boardOnly
        feedback={!reviewing && (result!==null ? <GameNotice compact tone={result==='draw'?'info':'award'}
          title={flagged!=null?status:displayedChess.isCheckmate()?'Şah mat! '+status:status}/> :
          displayedChess.inCheck()?<GameNotice compact tone="warning" title="Şah tehdidi"/> : undefined)}>
        <div className="chess-board-stage" data-chess-start-clock={clockWaiting||undefined}>
          {clockWaiting && (
            <button
              type="button"
              className={primaryButton}
              onClick={() => {
                const at = performance.now();
                setLocal(current => current.clock && current.clock.runningSince === null
                  ? { ...current, clock: { ...current.clock, runningSince: at } }
                  : current);
              }}
            >
              Saati başlat ve oyuna başla
            </button>
          )}
          <ChessBoard
            key={room?.code ?? soloId}
            position={displayedChess}
            moveCount={reviewing ? viewPly ?? 0 : moves.length}
            side={displaySide}
            selected={canPlay ? from : null}
            destinations={destinations}
            canPlay={canPlay && !promotion.length}
            status={status}
            finished={result !== null}
            suppressTerminalNotice
            onSquare={clickSquare}
            onDropMove={dropMove}
            playSound={audio.play}
            preferences={chessSettings.preferences}
          />
          {canPlay && promotion.length > 0 && (
            <div className="chess-stage-promotion flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-2.5" role="group" aria-label="Piyon terfisi">
              <span className="text-xs font-semibold text-indigo-950">Terfi seçin:</span>
              {promotion.map((move) => {
                const type = move[4] as PieceSymbol;
                return (
                  <button type="button" key={move} className={secondaryButton} onClick={() => play(move)}>
                    <span className="chess-promotion-piece"><ChessPiece type={type} color={displayedChess.turn()} style={chessSettings.preferences.pieces} /></span>
                    <span>{pieceNames[type]}</span>
                  </button>
                );
              })}
              <button type="button" className={secondaryButton} onClick={() => { setPromotion([]); setFrom(null); }}>İptal</button>
            </div>
          )}
        </div>
      </FullScreenPlay>
      {renderStrip(bottomPlayer)}
    </div>
  );

  return (
    <div
      className="space-y-4"
      onPointerDownCapture={chess && audio.enabled ? audio.unlock : undefined}
      onKeyDownCapture={chess && audio.enabled ? audio.unlock : undefined}
    >
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          {!tournamentMatch && <div className="board-mode-actions">
            <button type="button" aria-pressed={mode === 'solo'} className={`${mode === 'solo' ? primaryButton : secondaryButton} w-full sm:w-auto`} onClick={() => changeMode('solo')}>
              Bilgisayara karşı
            </button>
            {(chess || isClubBuild || !onlineAllowed) && <button type="button" aria-pressed={mode === 'local'} className={`${mode === 'local' ? primaryButton : secondaryButton} w-full sm:w-auto`} onClick={() => changeMode('local')}>Aynı cihazda iki kişi</button>}
            {onlineAllowed && <button type="button" aria-pressed={mode === 'online'} className={`${mode === 'online' ? primaryButton : secondaryButton} w-full sm:w-auto`} onClick={() => changeMode('online')}>Çevrimiçi</button>}
            {mode !== 'online' && !chess && (
              <button type="button" className={`${secondaryButton} col-span-2 w-full sm:col-span-1 sm:w-auto`} onClick={() => reset()}>
                <RotateCcw className="size-4 shrink-0" aria-hidden="true" /> Yeniden başlat
              </button>
            )}
          </div>}

          {chess && (
            <div className="chess-desk-actions">
              {mode !== 'online' && (
                <>
                  <button type="button" className={`${secondaryButton} w-full sm:w-auto`} onClick={() => reset()}>
                    <RotateCcw className="size-4 shrink-0" aria-hidden="true" /> Yeniden başlat
                  </button>
                  <button
                    type="button"
                    className={`${secondaryButton} w-full sm:w-auto`}
                    disabled={mode !== 'solo' || result !== null || turn !== side || moves.length < 2}
                    onClick={undoSoloMoves}
                    title="Son hamleyi geri al"
                  >
                    <Undo2 className="size-4 shrink-0" aria-hidden="true" /> Geri al
                  </button>
                </>
              )}
              <button
                type="button"
                aria-pressed={flipped}
                className={`${secondaryButton} w-full sm:w-auto`}
                onClick={() => setFlipped(f => !f)}
                title="Tahtayı çevir"
              >
                <ArrowUpDown className="size-4 shrink-0" aria-hidden="true" /> Çevir
              </button>
              <button type="button" className={`${secondaryButton} w-full sm:w-auto`} onClick={() => setTableClock(true)}>
                <Timer className="size-4 shrink-0" aria-hidden="true" /> Masa saati
              </button>
              <button
                type="button"
                aria-pressed={audio.enabled}
                aria-label="Oyun sesi"
                title={audio.enabled ? 'Sesi kapat' : 'Sesi aç'}
                className={`${secondaryButton} w-full sm:w-auto`}
                onClick={() => {
                  if (chessSettings.preferences.muted) void audio.unlock();
                  chessSettings.update('muted', !chessSettings.preferences.muted);
                }}
              >
                {audio.enabled ? <Volume2 className="size-4 shrink-0" aria-hidden="true" /> : <VolumeX className="size-4 shrink-0" aria-hidden="true" />}
                <span className="sm:hidden">{audio.enabled ? 'Ses: Açık' : 'Ses: Kapalı'}</span>
              </button>
            </div>
          )}
        </div>

        {chess && (
          <div className="flex flex-wrap items-end gap-3">
            {mode !== 'online' || !room ? (
              <div className="w-full sm:w-auto">
                <TimeControlPicker
                  value={mode !== 'online' ? control : roomControl}
                  disabled={mode !== 'online' && (local.moves.length > 0 || local.clock?.runningSince != null) && result === null}
                  onChange={next => {
                    if (mode === 'online') { setRoomControl(next); return; }
                    setControl(next);
                    reset(next);
                  }}
                />
              </div>
            ) : (
              <p className="inline-flex min-h-10 items-center rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 text-xs font-semibold text-indigo-950">
                Süre: {chessTimeControls[room.clock?.control ?? 'untimed'].label}
              </p>
            )}
          </div>
        )}
      </div>

      {tableClock && (
        <ChessDialog title="Masa saati" onClose={() => setTableClock(false)}>
          <TableClock initialControl={control === 'untimed' ? 'rapid' : control} actionClass={primaryButton} secondaryClass={secondaryButton} />
        </ChessDialog>
      )}

      {!tournamentMatch && mode === 'online' && !room && (
        <div className="max-w-xl space-y-3 rounded-xl border border-indigo-200 bg-white p-4 shadow-xs">
          <p className="text-sm text-slate-700">
            Yeni bir oda açıp oluşan 10 haneli kodu arkadaşına ver veya arkadaşının gönderdiği oda kodunu/linkini yapıştırıp hemen bağlan.
          </p>
          <button
            disabled={online.busy || Boolean(online.session)}
            type="button"
            className={`${primaryButton} w-full sm:w-auto`}
            onClick={() => online.connect(selectedGame, undefined, roomControl)}
          >
            <Swords className="size-4 shrink-0" aria-hidden="true" /> {boardTitles[selectedGame]} odası aç
          </button>
          <form className="grid grid-cols-1 items-center gap-2 sm:flex" onSubmit={(e) => { e.preventDefault(); void online.connect(selectedGame, code); }}>
            <input
              aria-label="Oda kodu"
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={120}
              placeholder="10 haneli oda kodu veya davet linki"
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
            />
            <button disabled={online.busy || Boolean(online.session)} className={`${secondaryButton} w-full sm:w-auto`}>Odaya katıl</button>
          </form>
          {online.session && <button type="button" className={`${secondaryButton} w-full sm:w-auto`} onClick={online.leave}>Eski oda oturumunu kapat</button>}
        </div>
      )}

      {!tournamentMatch && mode === 'online' && room && (
        <div className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-start">
            <span className="font-semibold text-slate-900">{boardTitles[room.game]} · {playerName(game, side)}</span>
            <span className="inline-flex min-h-10 items-center rounded-lg border border-sky-300 bg-white px-3 font-mono font-bold tracking-wider text-sky-950 select-all">
              {room.code}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              className={`${guideButton} w-full sm:w-auto`}
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(room.code);
                  setCopied('code');
                } catch { setCopied(null); }
              }}
            >
              {copied === 'code' ? <Check className="size-4 shrink-0 text-emerald-700" aria-hidden="true" /> : <Copy className="size-4 shrink-0" aria-hidden="true" />}
              {copied === 'code' ? 'Kod kopyalandı' : 'Kodu kopyala'}
            </button>
            <button
              className={`${secondaryButton} w-full sm:w-auto`}
              type="button"
              onClick={async () => {
                const invite = new URL(location.pathname, location.origin);
                invite.searchParams.set('room', room.code);
                invite.searchParams.set('oyun', room.game);
                try {
                  await navigator.clipboard.writeText(invite.href);
                  setCopied('link');
                } catch { setCopied(null); }
              }}
            >
              {copied === 'link' ? <Check className="size-4 shrink-0 text-emerald-700" aria-hidden="true" /> : <Link2 className="size-4 shrink-0" aria-hidden="true" />}
              {copied === 'link' ? 'Link kopyalandı' : 'Davet linki'}
            </button>
            {!confirmLeave ? (
              <button className={`${secondaryButton} col-span-2 w-full sm:col-span-1 sm:w-auto`} disabled={online.busy} type="button" onClick={() => setConfirmLeave(true)}>Ayrıl</button>
            ) : (
              <>
                <button className={`${secondaryButton} w-full sm:w-auto`} type="button" onClick={() => { online.leave(); setConfirmLeave(false); setCopied(null); }}>
                  Ayrılmayı onayla
                </button>
                <button className={`${secondaryButton} w-full sm:w-auto`} type="button" onClick={() => setConfirmLeave(false)}>İptal</button>
              </>
            )}
          </div>
        </div>
      )}

      {mode === 'online' && (online.error || online.connectionError) && (
        <GameNotice tone="warning" urgent label="BAĞLANTI" title={online.error ?? online.connectionError ?? undefined}/>
      )}

      {(mode !== 'online' || room) && (
        <>
          {chess ? (
            <div className="chess-arena">
              <div className="min-w-0 space-y-2">
                {chessBoardBlock}
                <p className="text-xs text-slate-600">{instructions.chess}</p>
              </div>

              <aside className="min-w-0 space-y-3" aria-label="Maç kontrol ve notasyon paneli">
                {reviewing && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2.5 text-xs font-semibold text-sky-950">
                    <span>İnceleme modu ({viewPly}. hamle)</span>
                    <button type="button" className="underline cursor-pointer" onClick={() => setViewPly(null)}>
                      Canlı konuma dön
                    </button>
                  </div>
                )}

                <GameNotice tone={result === 'draw' ? 'info' : 'award'} label="MAÇ SONU" announce={false}
                  title={result === null ? undefined : result === 'draw' ? 'Berabere!' : `${playerName('chess', result)} kazandı!`}
                  detail={flagged != null ? 'Süre doldu.' : chess.isCheckmate() ? 'Şah mat ile oyun tamamlandı.' : 'Oyun sona erdi.'}
                  actions={tournamentMatch ? undefined : mode !== 'online'
                    ? <button type="button" className={primaryButton} onClick={()=>reset()}>Yeni maç başlat</button>
                    : <button type="button" className={primaryButton} onClick={rematchOnline} disabled={online.busy}>Yeni oda ile rövanş</button>}
                />

                {chess && moves.length>0 && onChessAnalyze && (
                  <div className="club-inline-actions">
                    <button type="button" className={secondaryButton} onClick={()=>onChessAnalyze(chess.pgn())}>Oyunu Analiz Et</button>
                    <button type="button" className={secondaryButton} onClick={()=>saveChess(chess.pgn(),false)}>Oyunu Kaydet</button>
                    <GameNotice tone="success" label="MAÇ ARŞİVİ" title={savedStatus||undefined}/>
                  </div>
                )}
                {moves.length > 0 && (
                  <ChessNotation position={chess} viewPly={viewPly} onSelectPly={setViewPly} />
                )}
                <ChessSettings {...chessSettings} />
              </aside>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <GameNotice tone={result === 'draw' ? 'info' : result !== null ? 'award' : canPlay ? 'turn' : 'info'}
                  label={result === null ? 'OYUN DURUMU' : 'MAÇ SONU'} title={status}/>
                {!tournamentMatch && result !== null && mode === 'online' && room && (
                  <button type="button" className={primaryButton} onClick={rematchOnline} disabled={online.busy}>
                    Yeni oda ile rövanş
                  </button>
                )}
              </div>
              <p className="max-w-xl text-sm text-slate-600">{instructions[game]}</p>
            </div>
          )}

          {!chess && <FullScreenPlay title={boardTitles[game]} playOnly>
            <div className="non-chess-play" data-play-game={game}>
              <div className="fullscreen-turn"><GameNotice compact title={status} tone={result===null?'turn':result==='draw'?'info':'award'}/></div>
              {classic && <ClassicBoard key={room?.code ?? mode} position={classic} canPlay={canPlay} onPlay={play} />}
              {traditional && isTraditional(game) && (
                <TraditionalBoard key={room?.code ?? mode} game={game} position={traditional} side={side} canPlay={canPlay} onPlay={play} />
              )}
              {board && game === 'mangala' && (() => {
                const topPlayer: Player = side === 0 ? 1 : 0;
                const bottomPlayer: Player = side;
                const topPits = (topPlayer === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]).reverse();
                const bottomPits = bottomPlayer === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
                const colors = [
                  'border-[#80c8ef] bg-gradient-to-b from-[#245f9e] to-[#123c70]',
                  'border-[#eb9fbe] bg-gradient-to-b from-[#922855] to-[#591638]',
                ] as const;
                const renderTreasury = (player: Player) => {
                  const count = board.cells[player === 0 ? 6 : 13];
                  return (
                    <div
                      data-club-treasury={player}
                      role="group"
                      aria-label={`${playerName(game, player)} hazine kuyusu, ${count} taş`}
                      className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border py-2 text-white shadow-inner sm:rounded-xl sm:px-2 ${colors[player]}`}
                    >
                      <span className="hidden text-xs font-bold sm:inline">{playerName(game, player)}</span>
                      <span key={count} className="game-value-enter font-mono text-sm font-extrabold tabular-nums sm:text-2xl">{count}</span>
                      <span className="text-[9px] font-semibold [writing-mode:vertical-rl] sm:text-[10px] sm:[writing-mode:horizontal-tb]">Hazine</span>
                    </div>
                  );
                };
                const renderRow = (player: Player, pitsList: number[]) => (
                  <div data-club-pit-row={player} data-mangala-current={turn===player||undefined} className={`min-w-0 rounded-xl border px-1 pb-1.5 pt-1 text-white sm:px-2.5 sm:pb-2.5 ${colors[player]}`}>
                    <p className="mb-1 px-0.5 text-xs font-bold">{playerName(game, player)} kuyuları</p>
                    <div className="grid grid-cols-6 gap-0.5 sm:gap-2">
                      {pitsList.map(pit => {
                        const playable = canPlay && validMoves.includes(pit);
                        const count = board.cells[pit];
                        return (
                          <button
                            key={pit}
                            type="button"
                            data-club-pit={player}
                            aria-label={`${playerName(game, player)} kuyu ${pit % 7 + 1}, ${count} taş`}
                            disabled={!playable}
                            onClick={() => play(pit)}
                            className={`flex min-h-12 min-w-0 flex-col items-center justify-center rounded-full border font-bold tabular-nums text-white shadow-inner enabled:cursor-pointer enabled:ring-1 enabled:ring-white/65 enabled:hover:brightness-125 disabled:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white sm:min-h-14 ${colors[player]}`}
                          >
                            <span key={count} className="game-value-enter text-sm leading-none sm:text-base">{count}</span>
                            {count > 0 && <span aria-hidden="true" className="mt-1 flex max-w-6 flex-wrap justify-center gap-0.5">
                              {Array.from({ length: Math.min(count, 6) }, (_, idx) =>
                                <span key={idx} className="size-1 rounded-full bg-white/90" />)}
                            </span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
                return (
                  <div
                    className="-mx-1.5 grid max-w-2xl grid-cols-[clamp(1.55rem,8vw,2.5rem)_minmax(0,1fr)_clamp(1.55rem,8vw,2.5rem)] gap-1 rounded-2xl border border-[#a16699] bg-gradient-to-br from-[#621439] via-[#34234d] to-[#164d81] p-1.5 shadow-inner sm:mx-0 sm:grid-cols-[5rem_minmax(0,1fr)_5rem] sm:gap-3 sm:p-4"
                    role="group"
                    data-club-board="mangala"
                    aria-label="Mangala tahtası"
                  >
                    {renderTreasury(topPlayer)}
                    <div className="flex min-w-0 flex-col gap-2">
                      {renderRow(topPlayer, topPits)}
                      {renderRow(bottomPlayer, bottomPits)}
                    </div>
                    {renderTreasury(bottomPlayer)}
                  </div>
                );
              })()}
              {board && (game === 'orbit' || game === 'path') && (() => {
                const activeSide = mode === 'local' ? turn : side;
                const hasWalls = board.walls[activeSide] > 0;
                const placingWall = game === 'path' && barrier && hasWalls;
                return (
                  <>
                    {game === 'path' && (
                      <div className="path-play-actions">
                        <button type="button" className={!placingWall ? primaryButton : secondaryButton} onClick={() => setBarrier(false)}>Piyonu oynat</button>
                        <button
                          type="button"
                          disabled={!hasWalls}
                          className={placingWall ? primaryButton : secondaryButton}
                          onClick={() => setBarrier(true)}
                        >
                          Engel koy ({board.walls[activeSide]})
                        </button>
                      </div>
                    )}
                    <div className="grid aspect-square w-full max-w-[500px] grid-cols-7 grid-rows-7 gap-1 rounded-2xl bg-gradient-to-br from-[#76284f] to-sky-700 p-2 shadow-sm" data-club-board={game} aria-label={boardTitles[game] + ' tahtası'}>
                      {(side === 0 ? board.cells : board.cells.slice().reverse()).map((cell, index) => {
                        const i = side === 0 ? index : 48 - index;
                        const owner = game === 'orbit' ? cell - 1 : board.pawns.indexOf(i);
                        const obstacle = game === 'path' && cell;
                        const action = placingWall ? 49 + i : i;
                        const enabled = canPlay && validMoves.includes(action);
                        const isGoalRow = game === 'path' && Math.floor(index / 7) === 0;
                        return (
                          <button
                            type="button"
                            key={i}
                            disabled={!enabled}
                            onClick={() => play(action)}
                            data-club-cell={obstacle ? 'wall' : isGoalRow ? 'goal' : index % 2 ? 'shade' : 'light'}
                            aria-label={`${Math.floor(i / 7) + 1}. sıra, ${i % 7 + 1}. sütun${owner === 0 ? ', Mavi' : owner === 1 ? ', Bordo' : obstacle ? ', engel' : ''}${isGoalRow ? ', hedef sıranız' : ''}`}
                            className={`grid aspect-square place-items-center rounded-md ${
                              obstacle
                                ? 'bg-fuchsia-800'
                                : isGoalRow
                                  ? (index % 2 ? 'bg-amber-100/90' : 'bg-amber-50/90')
                                  : (index % 2 ? 'bg-sky-100' : 'bg-sky-50')
                            } ${enabled ? 'hover:bg-blue-100 ring-1 ring-inset ring-blue-300 cursor-pointer' : ''}`}
                          >
                            {owner >= 0 && (
                              <span
                                className={`aspect-square w-3/5 rounded-full ${
                                  owner === 0
                                    ? 'bg-gradient-to-br from-cyan-300 to-blue-700 ring-1 ring-blue-800 shadow-sm'
                                    : 'bg-gradient-to-br from-rose-300 to-[#80254d] ring-1 ring-[#6a1c3b] shadow-sm'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          </FullScreenPlay>}
        </>
      )}
    </div>
  );
}
