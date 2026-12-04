import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Chess, Move, Square } from 'chess.js';
import type { Player } from '../boardGames';
import { ChessPiece, pieceNames } from './ChessPiece';
import type { ChessSound } from './useChessAudio';
import './chess.css';

function offset(from: Square, to: Square, side: Player) {
  const direction = side === 0 ? 1 : -1;
  return [
    (from.charCodeAt(0) - to.charCodeAt(0)) * direction * 100,
    (Number(to[1]) - Number(from[1])) * direction * 100,
  ];
}

function movePiece(element: Element | null, from: Square, to: Square, side: Player, duration: number) {
  const [x, y] = offset(from, to, side);
  return element?.animate?.([
    { transform: `translate(${x}%, ${y}%) scale(1.05)` },
    { transform: 'translate(0, 0) scale(1)' },
  ], { duration, easing: 'cubic-bezier(.22,.72,.25,1)' });
}

function capturedSquare(move: Move) {
  return move.isEnPassant() ? `${move.to[0]}${move.from[1]}` as Square : move.to;
}

const letters = 'abcdefgh';
const arrowSteps: Record<string, [number, number]> = {
  ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0],
};

export function ChessBoard({ position, moveCount, side, selected, destinations, canPlay, status, finished, onSquare, playSound }: {
  position: Chess;
  moveCount: number;
  side: Player;
  selected: Square | null;
  destinations: string[];
  canPlay: boolean;
  status: string;
  finished: boolean;
  onSquare: (square: Square) => void;
  playSound: (sound: ChessSound, delay: number, captured: boolean) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const previousCount = useRef(moveCount);
  const [focusIndex, setFocusIndex] = useState(52);
  const lastMove = useMemo(() => position.history({ verbose: true }).at(-1), [position]);
  const checked = position.inCheck();
  const pieces = position.board().flat();
  if (side === 1) pieces.reverse();
  const castle = lastMove?.isKingsideCastle() ? { from: 'h', to: 'f' } :
    lastMove?.isQueensideCastle() ? { from: 'a', to: 'd' } : null;
  const rookFrom = castle && lastMove ? `${castle.from}${lastMove.from[1]}` as Square : null;
  const rookTo = castle && lastMove ? `${castle.to}${lastMove.from[1]}` as Square : null;
  const captured = lastMove?.captured && capturedSquare(lastMove);

  useLayoutEffect(() => {
    const advanced = previousCount.current + 1 === moveCount;
    previousCount.current = moveCount;
    if (!advanced || !lastMove || !frame.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduceMotion ? 0 : 240;
    const board = frame.current;
    const motions: (Animation | undefined)[] = [];
    if (duration) {
      const piece = (square: Square) => board.querySelector(`[data-square="${square}"] .chess-piece-holder`);
      motions.push(movePiece(piece(lastMove.to), lastMove.from, lastMove.to, side, duration));
      if (rookTo && rookFrom) motions.push(movePiece(piece(rookTo), rookFrom, rookTo, side, duration));
      if (captured) {
        const ghost = board.querySelector('.chess-captured');
        motions.push(ghost?.animate?.(
          [{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6) translateY(10%)' }],
          { duration: 265, easing: 'ease-out' },
        ));
      }
      const arrival = board.querySelector(`[data-square="${lastMove.to}"] .chess-arrival`);
      motions.push(arrival?.animate?.([{ opacity: 0.8, scale: '0.7' }, { opacity: 0, scale: '1.25' }],
        { duration: 305, delay: 130, easing: 'ease-out' }));
    }
    playSound(finished ? 'finish' : checked ? 'check' : captured ? 'capture' : 'move', duration * 0.0008, Boolean(captured));
    return () => { for (const motion of motions) motion?.cancel(); };
  }, [moveCount, lastMove, side, rookFrom, rookTo, checked, captured, finished, playSound]);

  return <div className="chess-frame">
    <div className="chess-status">
      <p role="status">{status}{checked && !finished && ' · Şah tehdidi'}</p>
      {lastMove && <span aria-label={'Son hamle ' + lastMove.san} className="chess-notation">{lastMove.san}</span>}
    </div>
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
        return <button key={square} type="button" aria-disabled={!canPlay} data-square={square} data-animated={arrived || rookTo === square}
          data-dark={dark} data-last={last} data-check={kingInCheck} title={square} aria-pressed={selected === square}
          aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'beyaz' : 'siyah'} ${pieceNames[piece.type]}` : ''}`}
          className="chess-square" onFocus={() => setFocusIndex(index)} tabIndex={focusIndex === index ? 0 : -1}
          onClick={() => { if (canPlay) onSquare(square); }}
          onKeyDown={(event) => {
            const step = arrowSteps[event.key];
            if (!step) return;
            event.preventDefault();
            const row = Math.floor(index / 8) + step[0];
            const col = index % 8 + step[1];
            if (row < 0 || row > 7 || col < 0 || col > 7) return;
            (frame.current?.children[row * 8 + col] as HTMLElement | undefined)?.focus();
          }}>
          {outgoing && lastMove?.captured && <span className="chess-captured" aria-hidden="true">
            <ChessPiece type={lastMove.captured} color={lastMove.color === 'w' ? 'b' : 'w'} />
          </span>}
          {arrived && <span className="chess-arrival" aria-hidden="true" />}
          {piece && <span className="chess-piece-holder"><ChessPiece type={piece.type} color={piece.color} /></span>}
          {target && <span className={piece ? 'chess-target chess-target-capture' : 'chess-target'} aria-hidden="true" />}
          {index % 8 === 0 && <span aria-hidden="true" className="chess-rank">{8 - r}</span>}
          {index >= 56 && <span aria-hidden="true" className="chess-file">{letters[c]}</span>}
        </button>;
      })}
    </div>
  </div>;
}
