import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Chess, PieceSymbol, Square } from 'chess.js';
import { Crown, Equal, Footprints, Shield, Trophy } from 'lucide-react';
import type { Player } from '../boardGames';
import { turkishNotation } from './ChessNotation';
import { ChessPiece, pieceNames } from './ChessPiece';
import { capturedSquare, castleRook, chessMoments } from './chessMoments';
import type { ChessSound } from './useChessAudio';
import { defaultChessPreferences, type ChessPreferences } from './chessPreferences';
import './chess.css';
import '../gameMotion.css';

function offset(from: Square, to: Square, side: Player) {
  const direction = side === 0 ? 1 : -1;
  return [
    (from.charCodeAt(0) - to.charCodeAt(0)) * direction * 100,
    (Number(to[1]) - Number(from[1])) * direction * 100,
  ];
}

const motionProfiles: Record<ChessPreferences['motion'], { duration: number; easing: string; lift: number }> = {
  smooth: { duration: 220, easing: 'cubic-bezier(.22,.72,.25,1)', lift: 1.05 },
  spring: { duration: 290, easing: 'cubic-bezier(.34,1.42,.64,1)', lift: 1.11 },
  glide: { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)', lift: 1.04 },
  fast: { duration: 115, easing: 'cubic-bezier(.2,0,0,1)', lift: 1.02 },
  none: { duration: 0, easing: 'linear', lift: 1 },
};

function movePiece(
  element: Element | null,
  from: Square,
  to: Square,
  side: Player,
  profile: { duration: number; easing: string; lift: number },
) {
  const [x, y] = offset(from, to, side);
  return element?.animate?.([
    { transform: `translate(${x}%, ${y}%) scale(${profile.lift})` },
    { transform: 'translate(0, 0) scale(1)' },
  ], { duration: profile.duration, easing: profile.easing });
}

const momentIcons = { castle: Shield, queen: Crown, 'en-passant': Footprints, mate: Trophy, draw: Equal };
const momentAnimations = {
  castle: [{ opacity: 0, scale: '0.75' }, { opacity: 1, scale: '1.08', offset: .37 }, { opacity: 0, scale: '1.35' }],
  queen: [{ opacity: 0, transform: 'scale(.55) rotate(-20deg)' }, { opacity: 1, offset: .38 }, { opacity: 0, transform: 'scale(1.65) rotate(28deg)' }],
  'en-passant': [{ opacity: 0, scale: '0.45' }, { opacity: 1, offset: .26 }, { opacity: 0, scale: '1.18' }],
  mate: [{ opacity: 0, scale: '1.4' }, { opacity: 1, scale: '0.9', offset: .4 }, { opacity: .7, scale: '1' }, { opacity: 0, scale: '1.1' }],
  draw: [{ opacity: 0, scale: '0.72' }, { opacity: .88, scale: '1.08', offset: .38 }, { opacity: 0, scale: '1.28' }],
};

const letters = 'abcdefgh';
const arrowSteps: Record<string, [number, number]> = {
  ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0],
};

export function ChessBoard({
  position,
  moveCount,
  side,
  selected,
  destinations,
  canPlay,
  status,
  finished,
  resultInParent = false,
  onSquare,
  onDropMove,
  playSound,
  preferences = defaultChessPreferences,
}: {
  position: Chess;
  moveCount: number;
  side: Player;
  selected: Square | null;
  destinations: string[];
  canPlay: boolean;
  status: string;
  finished: boolean;
  resultInParent?: boolean;
  onSquare: (square: Square) => void;
  onDropMove?: (from: Square, to: Square) => void;
  playSound: (sound: ChessSound, delay: number, captured: boolean) => void;
  preferences?: ChessPreferences;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const previousCount = useRef(moveCount);
  const [focusIndex, setFocusIndex] = useState(52);
  const [drag, setDrag] = useState<{
    from: Square;
    piece: { type: PieceSymbol; color: 'w' | 'b' };
    startX: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
    hover: Square | null;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const lastMove = useMemo(() => position.history({ verbose: true }).at(-1), [position]);
  const checked = position.inCheck();
  const pieces = position.board().flat();
  if (side === 1) pieces.reverse();
  const rook = lastMove ? castleRook(lastMove) : null;
  const rookFrom = rook?.from;
  const rookTo = rook?.to;
  const captured = lastMove && capturedSquare(lastMove);
  const moments = useMemo(() => chessMoments(position, lastMove), [position, lastMove]);
  const terminal = moments.find(({ kind }) => kind === 'mate' || kind === 'draw');
  // Puzzle feedback owns the outcome announcement; keep special-move cues and audio.
  const visibleMoments = resultInParent ? moments.filter(moment => moment !== terminal) : moments;

  useEffect(() => {
    if (!drag) return;
    function onMove(event: PointerEvent) {
      setDrag(current => {
        if (!current) return null;
        const moved = Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 7;
        const active = current.active || moved;
        if (active && !current.active && selected !== current.from) {
          onSquare(current.from);
        }
        const hoveredEl = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-square]');
        const hover = (hoveredEl?.getAttribute('data-square') as Square | null) ?? null;
        return { ...current, x: event.clientX, y: event.clientY, active, hover };
      });
    }
    function onUp(event: PointerEvent) {
      const current = drag;
      setDrag(null);
      if (!current || !current.active) return;
      const targetEl = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-square]');
      const target = targetEl?.getAttribute('data-square') as Square | null;
      if (target && target !== current.from) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 0);
        if (onDropMove) onDropMove(current.from, target);
        else onSquare(target);
      }
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag?.from, drag?.active, onDropMove, onSquare, selected]);

  useLayoutEffect(() => {
    const advanced = previousCount.current + 1 === moveCount;
    previousCount.current = moveCount;
    if (!advanced || !lastMove || !frame.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const profile = reduceMotion ? motionProfiles.none : motionProfiles[preferences.motion];
    const duration = profile.duration;
    const effectEnabled = preferences.effects && preferences.effectStyle !== 'none';
    const board = frame.current;
    const motions: (Animation | undefined)[] = [];
    if (duration) {
      const piece = (square: Square) => board.querySelector(`[data-square="${square}"] .chess-piece-holder`);
      const movingPiece = piece(lastMove.to);
      const pawn = board.querySelector('.chess-promoting-pawn');
      if (pawn && lastMove.promotion === 'q') {
        motions.push(movePiece(pawn, lastMove.from, lastMove.to, side, profile));
        motions.push(pawn.animate?.([{ opacity: 1, offset: 0 }, { opacity: 1, offset: .8 }, { opacity: 0 }],
          { duration: duration + 55, fill: 'backwards' }));
        motions.push(movingPiece?.animate?.([{ opacity: 0, scale: '.8' }, { opacity: 1, scale: '1.1', offset: .62 }, { opacity: 1, scale: '1' }],
          { duration: 235, delay: duration - 12, fill: 'backwards', easing: 'ease-out' }));
      } else {
        motions.push(movePiece(movingPiece, lastMove.from, lastMove.to, side, profile));
      }
      if (rookTo && rookFrom) motions.push(movePiece(piece(rookTo), rookFrom, rookTo, side, profile));
      if (captured) {
        const ghost = board.querySelector('.chess-captured');
        motions.push(ghost?.animate?.(
          lastMove.isEnPassant()
            ? [{ opacity: .95, transform: 'translateX(0) scale(1)' }, { opacity: 0, transform: 'translateX(38%) scale(.6)' }]
            : [{ opacity: .9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6) translateY(10%)' }],
          { duration: 265, delay: lastMove.isEnPassant() ? 90 : 0, fill: 'backwards', easing: 'ease-out' },
        ));
      }
      const arrival = effectEnabled && board.querySelector(`[data-square="${lastMove.to}"] .chess-arrival`);
      if (arrival) {
        const arrivalKeyframes =
          preferences.effectStyle === 'shockwave'
            ? [{ opacity: .9, transform: 'scale(.45)' }, { opacity: .65, transform: 'scale(1.12)', offset: .45 }, { opacity: 0, transform: 'scale(1.5)' }]
            : preferences.effectStyle === 'royal'
              ? [{ opacity: .88, transform: 'scale(.6) rotate(-18deg)' }, { opacity: .55, transform: 'scale(1.22) rotate(12deg)', offset: .5 }, { opacity: 0, transform: 'scale(1.38) rotate(24deg)' }]
              : preferences.effectStyle === 'classic'
                ? [{ opacity: .5, transform: 'scale(.92)' }, { opacity: 0, transform: 'scale(1.06)' }]
                : [{ opacity: .8, transform: 'scale(.7)' }, { opacity: 0, transform: 'scale(1.28)' }];
        motions.push(arrival.animate?.(arrivalKeyframes, {
          duration: preferences.effectStyle === 'classic' ? 220 : 340,
          delay: Math.max(40, duration - 90),
          easing: 'ease-out',
        }));
      }
      for (const { kind } of effectEnabled ? moments : []) {
        for (const effect of board.querySelectorAll(`[data-chess-effect="${kind}"]`)) {
          motions.push(effect.animate?.(momentAnimations[kind], {
            duration: kind === 'mate' || kind === 'draw' ? 950 : 660, delay: Math.max(0, duration - 30), easing: 'ease-out',
          }));
        }
      }
      const momentBar = board.parentElement?.querySelector('.chess-moments');
      motions.push(momentBar?.animate?.([{ opacity: .65, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 330, easing: 'ease-out' }));
    }
    const sound = terminal?.kind ?? moments[0]?.kind ?? (checked ? 'check' : captured ? 'capture' : 'move');
    playSound(sound, duration * 0.0008, Boolean(captured));
    return () => { for (const motion of motions) motion?.cancel(); };
  }, [moveCount, lastMove, side, rookFrom, rookTo, checked, captured, moments, terminal, playSound, preferences.motion, preferences.effects, preferences.effectStyle]);

  return (
    <div className="chess-frame" data-result={terminal?.kind} data-check-state={checked && !finished} data-board-theme={preferences.board} data-effect-style={preferences.effectStyle}>
      {(!resultInParent || lastMove) && <div className="chess-status">
        {!resultInParent && <p role="status">{status}{checked && !finished && <> <span className="chess-check-note"><Shield size={12} aria-hidden="true"/> Şah tehdidi</span></>}</p>}
        {lastMove && <span aria-label={'Son hamle ' + turkishNotation(lastMove.san)} className="chess-notation">{turkishNotation(lastMove.san)}</span>}
      </div>}
      <div className="chess-board" ref={frame} role="group" aria-label="Satranç tahtası">
        {pieces.map((piece, index) => {
          const squareIndex = side === 0 ? index : 63 - index;
          const r = Math.floor(squareIndex / 8);
          const c = squareIndex % 8;
          const square = (letters[c] + String(8 - r)) as Square;
          const dark = (r + c) % 2 === 1;
          const target = canPlay && destinations.includes(square);
          const last = lastMove?.from === square || lastMove?.to === square || rookTo === square;
          const kingInCheck = checked && piece?.type === 'k' && piece.color === position.turn();
          const arrived = lastMove?.to === square;
          const outgoing = lastMove?.captured && captured === square;
          const draggable = Boolean(canPlay && piece && piece.color === position.turn());
          const beingDragged = Boolean(drag?.active && drag.from === square);
          const hoveredDrop = Boolean(drag?.active && drag.hover === square && target);
          return (
            <button
              key={square}
              type="button"
              aria-disabled={!canPlay}
              data-square={square}
              data-animated={arrived || rookTo === square}
              data-dark={dark}
              data-last={last}
              data-check={kingInCheck && terminal?.kind !== 'mate'}
              data-mated={kingInCheck && terminal?.kind === 'mate'}
              data-draggable={draggable}
              data-drop-hover={hoveredDrop}
              title={square}
              aria-pressed={selected === square}
              aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'beyaz' : 'siyah'} ${pieceNames[piece.type]}` : ''}`}
              className="chess-square"
              onFocus={() => setFocusIndex(index)}
              tabIndex={focusIndex === index ? 0 : -1}
              onPointerDown={(event) => {
                if (!draggable || !piece || event.button !== 0) return;
                setDrag({
                  from: square,
                  piece: { type: piece.type, color: piece.color },
                  startX: event.clientX,
                  startY: event.clientY,
                  x: event.clientX,
                  y: event.clientY,
                  active: false,
                  hover: square,
                });
              }}
              onClick={() => {
                if (suppressClickRef.current) return;
                if (canPlay) onSquare(square);
              }}
              onKeyDown={(event) => {
                const step = arrowSteps[event.key];
                if (!step) return;
                event.preventDefault();
                const row = Math.floor(index / 8) + step[0];
                const col = index % 8 + step[1];
                if (row < 0 || row > 7 || col < 0 || col > 7) return;
                (frame.current?.children[row * 8 + col] as HTMLElement | undefined)?.focus();
              }}
            >
              {outgoing && lastMove?.captured && (
                <span className="chess-captured" aria-hidden="true">
                  <ChessPiece style={preferences.pieces} type={lastMove.captured} color={lastMove.color === 'w' ? 'b' : 'w'} />
                </span>
              )}
              {moments.filter(({ squares }) => squares.includes(square)).map(({ kind }) =>
                <span key={kind} className="chess-effect" data-chess-effect={kind} aria-hidden="true" />)}
              {arrived && <span className="chess-arrival" aria-hidden="true" />}
              {arrived && lastMove?.promotion === 'q' && (
                <span className="chess-promoting-pawn" aria-hidden="true">
                  <ChessPiece style={preferences.pieces} type="p" color={lastMove.color} />
                </span>
              )}
              {piece && (
                <span className={`chess-piece-holder ${beingDragged ? 'opacity-30' : ''}`}>
                  <ChessPiece style={preferences.pieces} type={piece.type} color={piece.color} />
                </span>
              )}
              {target && preferences.targets && (
                <span className={piece ? 'chess-target chess-target-capture' : 'chess-target'} aria-hidden="true" />
              )}
              {preferences.coordinates && index % 8 === 0 && <span aria-hidden="true" className="chess-rank">{8 - r}</span>}
              {preferences.coordinates && index >= 56 && <span aria-hidden="true" className="chess-file">{letters[c]}</span>}
            </button>
          );
        })}
      </div>
      {drag?.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 size-14 -translate-x-1/2 -translate-y-1/2 drop-shadow-lg"
          style={{ left: drag.x, top: drag.y }}
        >
          <ChessPiece style={preferences.pieces} type={drag.piece.type} color={drag.piece.color} />
        </div>
      )}
      {visibleMoments.length > 0 && (
        <div className="chess-moments" role="status">
          {visibleMoments.map(({ kind, title, detail }) => {
            const Icon = momentIcons[kind];
            return (
              <div key={kind} data-moment={kind} className="chess-moment">
                <Icon aria-hidden="true" className="chess-moment-icon" />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
