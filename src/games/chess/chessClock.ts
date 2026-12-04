import type { Chess } from 'chess.js';
import type { Player } from '../boardGames.ts';

export const chessTimeControls = {
  untimed: { label: 'Süresiz', minutes: 0, increment: 0 },
  bullet: { label: 'Bullet · 1+0', minutes: 1, increment: 0 },
  'bullet-2': { label: 'Bullet · 2+1', minutes: 2, increment: 1 },
  blitz: { label: 'Blitz · 3+2', minutes: 3, increment: 2 },
  'blitz-5': { label: 'Blitz · 5+0', minutes: 5, increment: 0 },
  rapid: { label: 'Rapid · 10+0', minutes: 10, increment: 0 },
  'rapid-15': { label: 'Rapid · 15+10', minutes: 15, increment: 10 },
  classical: { label: 'Klasik · 30+0', minutes: 30, increment: 0 },
} as const;

export type TimeControl = keyof typeof chessTimeControls;
export type TimedControl = Exclude<TimeControl, 'untimed'>;
export type ChessClockState = {
  control: TimedControl;
  remaining: [number, number];
  runningSince: number | null;
  flagged: Player | null;
};

export function isTimeControl(value: unknown): value is TimeControl {
  return typeof value === 'string' && Object.hasOwn(chessTimeControls, value);
}

export function createChessClock(control: TimeControl): ChessClockState | null {
  if (control === 'untimed') return null;
  const milliseconds = chessTimeControls[control].minutes * 60_000;
  return { control, remaining: [milliseconds, milliseconds], runningSince: null, flagged: null };
}

export function clockRemaining(clock: ChessClockState, turn: Player, now: number): [number, number] {
  const remaining: [number, number] = [...clock.remaining];
  if (clock.runningSince !== null) {
    remaining[turn] = Math.max(0, remaining[turn] - Math.max(0, now - clock.runningSince));
  }
  return remaining;
}

export function flagChessClock(clock: ChessClockState, turn: Player, now: number): ChessClockState {
  if (clock.runningSince === null || clockRemaining(clock, turn, now)[turn] > 0) return clock;
  return { ...clock, remaining: clockRemaining(clock, turn, now), runningSince: null, flagged: turn };
}

export function switchChessClock(clock: ChessClockState, turn: Player, now: number, finished = false): ChessClockState {
  const remaining = clockRemaining(clock, turn, now);
  remaining[turn] += chessTimeControls[clock.control].increment * 1000;
  return { ...clock, remaining, runningSince: finished ? null : now };
}

export function timeoutOutcome(position: Chess, flagged: Player): Player | 'draw' {
  const winner = flagged === 0 ? 1 : 0;
  const color = winner === 0 ? 'w' : 'b';
  const pieces = position.board().flat();
  return position.isInsufficientMaterial() || !pieces.some(piece => piece?.color === color && piece.type !== 'k') ? 'draw' : winner;
}

export function clockDisplay(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
