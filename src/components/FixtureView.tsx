import { fixtureSheet, fixtureSheetHeaders } from '../utils/fixtureSheet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  Download,
  Printer,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAMES, getGameLabel } from '../constants/games';
import type { Match, PlayerEntry, Tournament } from '../types/tournament';
import { MatchScoreModal } from './MatchScoreModal';
import { TournamentSettingsModal } from './TournamentSettingsModal';
import { WinnerPodiumBanner } from './WinnerPodiumBanner';

interface FixtureViewProps {
  tournament: Tournament;
  onRecordResult: (
    matchId: string,
    input: {
      winnerId: string | null;
      isDraw: boolean;
      scoreP1?: number;
      scoreP2?: number;
    }
  ) => Promise<void>;
  onResetResult: (matchId: string) => Promise<void>;
  onAdvanceSwissRound: () => Promise<void>;
  onUpdateTournament: (updated: Tournament) => Promise<void>;
  onExportCsv: () => void;
  onDownloadFixture: () => void;
  onPrint: () => void;
}

export function FixtureView({
  tournament,
  onRecordResult,
  onResetResult,
  onAdvanceSwissRound,
  onUpdateTournament,
  onExportCsv,
  onDownloadFixture,
  onPrint,
}: FixtureViewProps) {
  const [selectedRoundNum, setSelectedRoundNum] = useState<number>(
    tournament.rounds[tournament.rounds.length - 1]?.roundNumber ?? 1
  );
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [eliminationDisplayMode, setEliminationDisplayMode] = useState<'bracket' | 'list'>(
    'bracket'
  );
  const [matchSearch, setMatchSearch] = useState('');
  const [pendingFirst, setPendingFirst] = useState(false);
  const [isBoardMode, setIsBoardMode] = useState(false);

  // Classroom Round Timer state
  const [timerDurationMin, setTimerDurationMin] = useState<number>(15);
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const playChime = useCallback(() => {
    if (!soundEnabledRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 gentle bell chime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startAt = ctx.currentTime + idx * 0.16;
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.7);
      });
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }, []);

  useEffect(() => {
    const latestRound = tournament.rounds[tournament.rounds.length - 1]?.roundNumber ?? 1;
    setSelectedRoundNum(latestRound);
  }, [tournament.id, tournament.rounds.length]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, playChime]);

  const playerMap = useMemo(() => {
    const m = new Map<string, PlayerEntry>();
    for (const p of tournament.players) m.set(p.id, p);
    return m;
  }, [tournament.players]);

  const gameMeta = GAMES[tournament.gameType];
  const gameLabel = getGameLabel(tournament.gameType, tournament.customGameName);

  const currentRound =
    tournament.rounds.find((r) => r.roundNumber === selectedRoundNum) ??
    tournament.rounds[tournament.rounds.length - 1];

  const latestSwissRound = tournament.rounds[tournament.rounds.length - 1];
  const allLatestRoundCompleted =
    latestSwissRound?.matches.every((m) => m.status === 'completed') ?? false;
  const canAdvanceSwiss =
    tournament.format === 'swiss' &&
    tournament.status === 'active' &&
    allLatestRoundCompleted &&
    tournament.rounds.length < tournament.totalRounds;

  const filteredRoundMatches = useMemo(() => {
    if (!currentRound) return [];
    let list = [...currentRound.matches];
    if (matchSearch.trim()) {
      const q = matchSearch.trim().toLocaleLowerCase('tr-TR');
      list = list.filter((m) => {
        const p1 = m.player1Id ? playerMap.get(m.player1Id) : undefined;
        const p2 = m.player2Id ? playerMap.get(m.player2Id) : undefined;
        return (
          `masa ${m.boardNumber}`.includes(q) ||
          (p1?.name.toLocaleLowerCase('tr-TR').includes(q) ?? false) ||
          (p2?.name.toLocaleLowerCase('tr-TR').includes(q) ?? false) ||
          (p1?.classroom.toLocaleLowerCase('tr-TR').includes(q) ?? false) ||
          (p2?.classroom.toLocaleLowerCase('tr-TR').includes(q) ?? false)
        );
      });
    }
    if (pendingFirst) {
      list.sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
        return a.boardNumber - b.boardNumber;
      });
    }
    return list;
  }, [currentRound, matchSearch, pendingFirst, playerMap]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSetTimerPreset = (minutes: number) => {
    setTimerRunning(false);
    setTimerDurationMin(minutes);
    setSecondsLeft(minutes * 60);
  };

  const renderMatchCard = (match: Match, compact = false) => {
    const p1 = match.player1Id ? playerMap.get(match.player1Id) : undefined;
    const p2 = match.player2Id ? playerMap.get(match.player2Id) : undefined;
    const isBye = Boolean(match.result?.isBye);
    const isReady = Boolean(p1 && p2);
    const p1Won = match.status === 'completed' && match.result?.winnerId === p1?.id;
    const p2Won = match.status === 'completed' && match.result?.winnerId === p2?.id;
    const isDraw = match.status === 'completed' && Boolean(match.result?.isDraw);

    if (isBye && p1) {
      return (
        <div
          key={match.id}
          className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
              BAY
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">{p1.name}</div>
              <div className="text-xs text-slate-500">
                {p1.classroom} · Otomatik BAY (+{tournament.scoring.win} puan)
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-emerald-700 shrink-0">
            Tur Geçti
          </span>
        </div>
      );
    }

    if (isBye && !p1 && !p2) {
      return null;
    }

    return (
      <div
        key={match.id}
        className={`bg-white border rounded-xl ${
          compact ? 'p-3' : 'p-4'
        } transition-colors ${
          match.status === 'completed' ? 'border-slate-200' : 'border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-3">
          <span className="font-mono tabular-nums">
            {match.isThirdPlaceMatch ? '3.lük Maçı' : `Masa ${match.boardNumber}`}
          </span>
          <div className="flex items-center gap-2">
            {match.status === 'completed' ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Tamamlandı</span>
              </span>
            ) : (
              <span className="text-amber-700 font-medium">
                {isReady ? 'Maç Bekliyor' : 'Eşleşme Bekleniyor'}
              </span>
            )}
            {isReady && (
              <button
                type="button"
                onClick={() => setEditingMatch(match)}
                className="inline-flex size-8 items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-800 rounded-md transition-colors cursor-pointer no-print"
                title="Detaylı Skor Gir / Düzenle"
                aria-label="Detaylı Skor Gir"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {/* Player 1 */}
          <div
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
              p1Won
                ? 'bg-emerald-50/60 border-emerald-200'
                : 'bg-slate-50/70 border-slate-200/70'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {p1 && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    #{p1.seed}
                  </span>
                )}
                <span
                  className={`text-sm truncate ${
                    p1Won ? 'font-bold text-slate-900' : 'font-medium text-slate-800'
                  }`}
                >
                  {p1 ? p1.name : 'Bekleniyor...'}
                </span>
              </div>
              {p1 && (
                <div className="text-[11px] text-slate-500 truncate">
                  {gameMeta.firstSideLabel} · {p1.classroom}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {typeof match.result?.scoreP1 === 'number' && (
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  ({match.result.scoreP1})
                </span>
              )}
              <span className="text-sm font-mono tabular-nums font-bold text-slate-900 w-7 text-right">
                {match.status === 'completed'
                  ? p1Won
                    ? tournament.scoring.win
                    : isDraw
                    ? tournament.scoring.draw
                    : tournament.scoring.loss
                  : '—'}
              </span>
            </div>
          </div>

          {/* Player 2 */}
          <div
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
              p2Won
                ? 'bg-emerald-50/60 border-emerald-200'
                : 'bg-slate-50/70 border-slate-200/70'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {p2 && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    #{p2.seed}
                  </span>
                )}
                <span
                  className={`text-sm truncate ${
                    p2Won ? 'font-bold text-slate-900' : 'font-medium text-slate-800'
                  }`}
                >
                  {p2 ? p2.name : 'Bekleniyor...'}
                </span>
              </div>
              {p2 && (
                <div className="text-[11px] text-slate-500 truncate">
                  {gameMeta.secondSideLabel} · {p2.classroom}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {typeof match.result?.scoreP2 === 'number' && (
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  ({match.result.scoreP2})
                </span>
              )}
              <span className="text-sm font-mono tabular-nums font-bold text-slate-900 w-7 text-right">
                {match.status === 'completed'
                  ? p2Won
                    ? tournament.scoring.win
                    : isDraw
                    ? tournament.scoring.draw
                    : tournament.scoring.loss
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {isReady && p1 && p2 && (
          <div
            className={`mt-3 pt-3 border-t border-slate-100 grid gap-2 no-print ${
              tournament.scoring.allowDraw && tournament.format === 'swiss'
                ? 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'
                : 'grid-cols-2'
            }`}
          >
            <button
              type="button"
              onClick={() =>
                onRecordResult(match.id, {
                  winnerId: p1.id,
                  isDraw: false,
                  scoreP1: match.result?.scoreP1,
                  scoreP2: match.result?.scoreP2,
                })
              }
              className={`inline-flex min-h-10 min-w-0 items-center justify-center px-3 py-2 text-xs font-semibold rounded-lg border transition-colors truncate cursor-pointer ${
                p1Won
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title={`${p1.name} Kazandı`}
            >
              1. Kazandı
            </button>

            {tournament.scoring.allowDraw && tournament.format === 'swiss' && (
              <button
                type="button"
                onClick={() =>
                  onRecordResult(match.id, {
                    winnerId: null,
                    isDraw: true,
                    scoreP1: match.result?.scoreP1,
                    scoreP2: match.result?.scoreP2,
                  })
                }
                className={`inline-flex min-h-10 items-center justify-center px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDraw
                    ? 'bg-amber-600 border-amber-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Berabere
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onRecordResult(match.id, {
                  winnerId: p2.id,
                  isDraw: false,
                  scoreP1: match.result?.scoreP1,
                  scoreP2: match.result?.scoreP2,
                })
              }
              className={`inline-flex min-h-10 min-w-0 items-center justify-center px-3 py-2 text-xs font-semibold rounded-lg border transition-colors truncate cursor-pointer ${
                p2Won
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title={`${p2.name} Kazandı`}
            >
              2. Kazandı
            </button>
          </div>
        )}
      </div>
    );
  };

  // Full-Screen Classroom Smartboard Projection Mode
  if (isBoardMode) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col p-6 sm:p-8 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="text-sm text-slate-400">
              {gameLabel} · {tournament.schoolOrClass} ·{' '}
              {currentRound?.name ?? `${tournament.currentRound}. Tur`}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1">{tournament.title}</h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-5 py-3">
              <Clock className="w-6 h-6 text-blue-400" />
              <span
                className={`text-3xl sm:text-4xl font-mono tabular-nums font-bold ${
                  secondsLeft === 0
                    ? 'text-red-400'
                    : secondsLeft <= 60
                    ? 'text-amber-400'
                    : 'text-white'
                }`}
              >
                {formatTimer(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex size-10 items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                aria-label={timerRunning ? 'Duraklat' : 'Başlat'}
              >
                {timerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => handleSetTimerPreset(timerDurationMin)}
                className="inline-flex size-10 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="Sıfırla"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsBoardMode(false)}
              className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-xl cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Tahta Modundan Çık</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-6">
          {(currentRound?.matches ?? []).map((m) => {
            const p1 = m.player1Id ? playerMap.get(m.player1Id) : undefined;
            const p2 = m.player2Id ? playerMap.get(m.player2Id) : undefined;
            if (m.result?.isBye && !p1 && !p2) return null;

            return (
              <div
                key={m.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                  <span className="font-mono tabular-nums text-sm font-semibold text-blue-400">
                    {m.result?.isBye
                      ? 'BAY'
                      : m.isThirdPlaceMatch
                      ? '3.lük Maçı'
                      : `Masa ${m.boardNumber}`}
                  </span>
                  <span>
                    {m.status === 'completed' ? 'Tamamlandı ✓' : 'Oynanıyor'}
                  </span>
                </div>

                {m.result?.isBye && p1 ? (
                  <div className="text-xl font-bold text-emerald-400">
                    {p1.name} <span className="text-sm font-normal text-slate-400">(Tur Geçti)</span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-lg font-semibold">
                      <span
                        className={
                          m.result?.winnerId === p1?.id ? 'text-emerald-400' : 'text-white'
                        }
                      >
                        {p1?.name ?? 'Bekleniyor'}
                      </span>
                      <span className="text-xs text-slate-400">{gameMeta.firstSideLabel}</span>
                    </div>
                    <div className="border-t border-slate-800" />
                    <div className="flex items-center justify-between text-lg font-semibold">
                      <span
                        className={
                          m.result?.winnerId === p2?.id ? 'text-emerald-400' : 'text-white'
                        }
                      >
                        {p2?.name ?? 'Bekleniyor'}
                      </span>
                      <span className="text-xs text-slate-400">{gameMeta.secondSideLabel}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WinnerPodiumBanner
        tournament={tournament}
        onExportCsv={onExportCsv}
        onPrint={onPrint}
      />

      <div className="physical-fixture-sheet">
        <h1>{tournament.title} · Fikstür</h1>
        <p>{gameLabel} · {tournament.players.length} oyuncu · {tournament.schoolOrClass}</p>
        <table><thead><tr>{fixtureSheetHeaders.map(cell=><th key={cell} scope="col">{cell}</th>)}</tr></thead>
          <tbody>{fixtureSheet(tournament).map((row,index)=><tr key={index}>{Object.values(row).map((cell,column)=><td key={column}>{cell}</td>)}</tr>)}</tbody>
        </table>
        {tournament.format==='swiss'&&<p>Bu belge yalnızca oluşturulmuş turları içerir.</p>}
      </div>
      <section className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-sm">
        <p className="min-w-0 basis-full text-slate-700 sm:basis-auto">Fikstürü indir. Oynanan maçın kartından sonucu gir.</p>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:w-auto">
          <button className="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg brand-action px-3 py-2 text-center text-xs font-bold leading-tight" type="button" onClick={onDownloadFixture}><Download size={16} className="shrink-0" aria-hidden="true"/> Fikstürü indir (CSV)</button>
          <button className="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-xs font-bold leading-tight text-indigo-950" type="button" onClick={onPrint}><Printer size={16} className="shrink-0" aria-hidden="true"/> Yazdır / PDF</button>
        </div>
      </section>
      {/* Fixture Header & Classroom Timer Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-700">{gameLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {tournament.format === 'swiss' ? 'İsviçre Usulü' : 'Tek Eleme Usulü'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {tournament.players.length} Öğrenci
            </span>
            <span aria-hidden="true">·</span>
            <span>{tournament.schoolOrClass}</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 mt-1">{tournament.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {/* Classroom Match Timer */}
          <div className="flex min-h-11 flex-wrap items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-600" />
              <span
                className={`text-base font-mono tabular-nums font-bold ${
                  secondsLeft === 0
                    ? 'text-red-600'
                    : secondsLeft <= 60
                    ? 'text-amber-600'
                    : 'text-slate-900'
                }`}
              >
                {formatTimer(secondsLeft)}
              </span>
            </div>

            <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
              {[10, 15, 20].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => handleSetTimerPreset(min)}
                  className={`inline-flex min-h-8 items-center justify-center px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                    timerDurationMin === min
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {min}d
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex size-8 items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                aria-label={timerRunning ? 'Duraklat' : 'Başlat'}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleSetTimerPreset(timerDurationMin)}
                className="inline-flex size-8 items-center justify-center rounded-md bg-white border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                aria-label="Sıfırla"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className="inline-flex size-8 items-center justify-center rounded-md bg-white border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                title={soundEnabled ? 'Süre bitim zilini kapat' : 'Süre bitim zilini aç'}
                aria-label={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsBoardMode(true)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Tahta Modu</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Ayarlar</span>
          </button>
        </div>
      </div>

      {/* Format-Specific Fixture Views */}
      {tournament.format === 'swiss' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
              {tournament.rounds.map((r) => {
                const done = r.matches.every((m) => m.status === 'completed');
                return (
                  <button
                    key={r.roundNumber}
                    type="button"
                    onClick={() => setSelectedRoundNum(r.roundNumber)}
                    className={`inline-flex min-h-9 items-center justify-center px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedRoundNum === r.roundNumber
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r.name} {done ? '✓' : ''}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={matchSearch}
                  onChange={(e) => setMatchSearch(e.target.value)}
                  placeholder="Masa veya öğrenci ara..."
                  className="min-h-10 w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="button"
                onClick={() => setPendingFirst((v) => !v)}
                className={`inline-flex min-h-10 items-center justify-center px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  pendingFirst
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Bekleyenler Önde
              </button>

              {canAdvanceSwiss && (
                <button
                  type="button"
                  onClick={onAdvanceSwissRound}
                  className="inline-flex min-h-10 items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    {tournament.rounds.length + 1}. Tur Eşleşmelerini Oluştur
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {currentRound && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRoundMatches.map((m) => renderMatchCard(m))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setEliminationDisplayMode('bracket')}
                className={`inline-flex min-h-9 items-center justify-center px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  eliminationDisplayMode === 'bracket'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Eleme Ağacı Görünümü
              </button>
              <button
                type="button"
                onClick={() => setEliminationDisplayMode('list')}
                className={`inline-flex min-h-9 items-center justify-center px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  eliminationDisplayMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tur Liste Görünümü
              </button>
            </div>

            {tournament.status === 'completed' && tournament.podium[0] && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <Trophy className="w-4 h-4 text-amber-600" />
                <span>Kazanan: {tournament.podium[0].playerName}</span>
              </div>
            )}
          </div>

          {eliminationDisplayMode === 'bracket' ? (
            <div className="overflow-x-auto pb-2">
              <div className="flex items-stretch gap-8 min-w-max">
                {tournament.rounds.map((round, roundIdx) => {
                  const mainMatches = round.matches.filter((m) => !m.isThirdPlaceMatch);
                  const thirdMatch = round.matches.find((m) => m.isThirdPlaceMatch);
                  const hasNextRound = roundIdx < tournament.rounds.length - 1;

                  return (
                    <div
                      key={round.roundNumber}
                      className="w-76 shrink-0 flex flex-col justify-around space-y-4 relative"
                    >
                      <div className="text-xs font-semibold text-slate-600 pb-2 border-b border-slate-200 flex items-center justify-between">
                        <span>{round.name}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {round.roundNumber}/{tournament.rounds.length}
                        </span>
                      </div>

                      <div className="flex-1 flex flex-col justify-around gap-4">
                        {mainMatches.map((m) => (
                          <div key={m.id} className="relative">
                            {renderMatchCard(m, true)}
                            {hasNextRound && (
                              <span
                                aria-hidden="true"
                                className="hidden md:block absolute top-1/2 -right-8 w-8 h-px bg-slate-300"
                              />
                            )}
                          </div>
                        ))}
                      </div>

                      {thirdMatch && (
                        <div className="pt-4 border-t border-dashed border-slate-200">
                          <div className="text-xs font-semibold text-slate-600 mb-2">
                            Bronz Madalya · 3.lük Maçı
                          </div>
                          {renderMatchCard(thirdMatch, true)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {tournament.rounds.map((round) => (
                <div key={round.roundNumber} className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-800 border-b border-slate-200 pb-2">
                    {round.name}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {round.matches.map((m) => renderMatchCard(m))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {editingMatch &&
        editingMatch.player1Id &&
        editingMatch.player2Id &&
        playerMap.get(editingMatch.player1Id) &&
        playerMap.get(editingMatch.player2Id) && (
          <MatchScoreModal
            match={editingMatch}
            player1={playerMap.get(editingMatch.player1Id)!}
            player2={playerMap.get(editingMatch.player2Id)!}
            gameType={tournament.gameType}
            scoring={tournament.scoring}
            onClose={() => setEditingMatch(null)}
            onSave={(input) => onRecordResult(editingMatch.id, input)}
            onReset={() => onResetResult(editingMatch.id)}
          />
        )}

      {isSettingsOpen && (
        <TournamentSettingsModal
          tournament={tournament}
          onClose={() => setIsSettingsOpen(false)}
          onSave={onUpdateTournament}
        />
      )}
    </div>
  );
}
