import { useEffect, useState } from 'react';
import type { Player } from '../boardGames';
import { chessTimeControls, clockDisplay, clockRemaining, createChessClock, flagChessClock, switchChessClock, type ChessClockState, type TimeControl, type TimedControl } from './chessClock';

export function useClockTick(running: boolean) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

export function TimeControlPicker({ value, onChange, timedOnly = false, disabled = false }: {
  value: TimeControl; onChange: (control: TimeControl) => void; timedOnly?: boolean; disabled?: boolean;
}) {
  return <label className="grid gap-1 text-xs font-semibold text-indigo-950">
    Süre kontrolü
    <select className="min-h-10 w-full max-w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-normal sm:w-auto disabled:opacity-60"
      value={value} disabled={disabled} onChange={event => onChange(event.target.value as TimeControl)}>
      {Object.entries(chessTimeControls).filter(([key]) => !timedOnly || key !== 'untimed').map(([key, { label }]) =>
        <option key={key} value={key}>{label}</option>)}
    </select>
  </label>;
}

export function PlayerClockBadge({ clock, now, turn, player }: {
  clock: ChessClockState;
  now: number;
  turn: Player;
  player: Player;
}) {
  const remaining = clockRemaining(clock, turn, now);
  const active = clock.runningSince !== null && turn === player;
  const time = clockDisplay(remaining[player]);
  const low = remaining[player] <= 10_000;
  return (
    <div
      className="chess-clock-badge"
      data-active={active}
      data-low={low}
      role="timer"
      aria-label={`${player === 0 ? 'Beyaz' : 'Siyah'} kalan süre ${time}`}
    >
      <span className="tabular-nums">{time}</span>
    </div>
  );
}

export function ClockFace({ clock, now, turn, side, onPress }: {
  clock: ChessClockState; now: number; turn: Player; side: Player; onPress?: (player: Player) => void;
}) {
  const remaining = clockRemaining(clock, turn, now);
  const players: Player[] = [side === 0 ? 1 : 0, side];
  return <div className="chess-clock" role="group" aria-label="Satranç maç saati">
    {players.map(player => {
      const name = player === 0 ? 'Beyaz' : 'Siyah';
      const active = clock.runningSince !== null && turn === player;
      const time = clockDisplay(remaining[player]);
      const face = <><span>{name}{active && <span className="sr-only"> · Süre işliyor</span>}</span>
        <span className="chess-clock-time">{time}</span></>;
      const state = { 'data-active': active, 'data-low': remaining[player] <= 10_000 };
      return onPress ? <button key={player} type="button" className="chess-clock-face" {...state} onClick={() => onPress(player)}
        disabled={!active || clock.flagged !== null} aria-label={`${name} saati ${time}, sırayı değiştir`}>{face}</button> :
        <div key={player} className="chess-clock-face" {...state} role="timer" aria-label={`${name} saati ${time}`}>{face}</div>;
    })}
  </div>;
}

export function TableClock({ initialControl, actionClass, secondaryClass }: {
  initialControl: TimedControl; actionClass: string; secondaryClass: string;
}) {
  const [clock, setClock] = useState(() => createChessClock(initialControl)!);
  const [turn, setTurn] = useState<Player>(0);
  const running = clock.runningSince !== null;
  const now = useClockTick(running);
  const shownClock = flagChessClock(clock, turn, now);

  function reset(control: TimeControl) {
    setClock(createChessClock(control)!);
    setTurn(0);
  }
  function tapClock(player: Player) {
    if (player !== turn || !running) return;
    const at = performance.now();
    const current = flagChessClock(clock, turn, at);
    if (current.flagged !== null) { setClock(current); return; }
    setClock(switchChessClock(current, turn, at));
    setTurn(turn === 0 ? 1 : 0);
  }
  function toggleRunning() {
    const at = performance.now();
    const current = flagChessClock(clock, turn, at);
    if (current.flagged !== null) { setClock(current); return; }
    setClock(running ? { ...clock, remaining: clockRemaining(clock, turn, at), runningSince: null } :
      { ...clock, runningSince: at });
  }

  return <div className="space-y-4">
    <TimeControlPicker value={clock.control} disabled={running && shownClock.flagged === null} onChange={reset} timedOnly />
    <ClockFace clock={shownClock} side={0} now={now} turn={turn} onPress={tapClock} />
    <p className="text-sm text-slate-600" role="status">{shownClock.flagged === null
      ? 'Hamle bitince kendi saatine dokun. Sıra rakibe geçer.'
      : `${shownClock.flagged === 0 ? 'Beyazın' : 'Siyahın'} süresi doldu.`}</p>
    <div className="flex flex-wrap gap-2">
      <button className={actionClass} type="button" disabled={shownClock.flagged !== null} onClick={toggleRunning}>
        {running ? 'Duraklat' : 'Başlat'}
      </button>
      <button className={secondaryClass} type="button" onClick={() => reset(clock.control)}>Saati sıfırla</button>
    </div>
  </div>;
}
