import { useState } from 'react';
import { X } from 'lucide-react';
import { GAMES } from '../constants/games';
import type { GameType, Match, PlayerEntry, ScoringRule } from '../types/tournament';

interface MatchScoreModalProps {
  match: Match;
  player1: PlayerEntry;
  player2: PlayerEntry;
  gameType: GameType;
  scoring: ScoringRule;
  onClose: () => void;
  onSave: (input: {
    winnerId: string | null;
    isDraw: boolean;
    scoreP1?: number;
    scoreP2?: number;
  }) => void;
  onReset: () => void;
}

export function MatchScoreModal({
  match,
  player1,
  player2,
  gameType,
  scoring,
  onClose,
  onSave,
  onReset,
}: MatchScoreModalProps) {
  const gameMeta = GAMES[gameType];
  const [outcome, setOutcome] = useState<'p1' | 'draw' | 'p2'>(() => {
    if (match.result?.isDraw) return 'draw';
    if (match.result?.winnerId === player2.id) return 'p2';
    return 'p1';
  });
  const [scoreP1, setScoreP1] = useState<string>(
    match.result?.scoreP1 !== undefined ? String(match.result.scoreP1) : ''
  );
  const [scoreP2, setScoreP2] = useState<string>(
    match.result?.scoreP2 !== undefined ? String(match.result.scoreP2) : ''
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s1 = scoreP1.trim() !== '' ? Number(scoreP1) : undefined;
    const s2 = scoreP2.trim() !== '' ? Number(scoreP2) : undefined;
    onSave({
      winnerId: outcome === 'p1' ? player1.id : outcome === 'p2' ? player2.id : null,
      isDraw: outcome === 'draw',
      scoreP1: Number.isFinite(s1) ? s1 : undefined,
      scoreP2: Number.isFinite(s2) ? s2 : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-score-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h3 id="match-score-modal-title" className="text-base font-bold text-slate-900">
              Maç Sonucu ve Skor Girişi
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Masa {match.boardNumber} · {match.roundNumber}. Tur
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-2">
              Karşılaşma Kazananı
            </label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setOutcome('p1')}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  outcome === 'p1'
                    ? 'border-blue-600 bg-blue-50/60 text-slate-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">{player1.name}</div>
                  <div className="text-xs text-slate-500">
                    {gameMeta.firstSideLabel} · {player1.classroom}
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-blue-700">
                  +{scoring.win} Puan
                </span>
              </button>

              {scoring.allowDraw && (
                <button
                  type="button"
                  onClick={() => setOutcome('draw')}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    outcome === 'draw'
                      ? 'border-amber-600 bg-amber-50/70 text-slate-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold">Beraberlik</div>
                  <span className="text-xs font-mono font-semibold text-amber-700">
                    +{scoring.draw} / +{scoring.draw} Puan
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setOutcome('p2')}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  outcome === 'p2'
                    ? 'border-blue-600 bg-blue-50/60 text-slate-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">{player2.name}</div>
                  <div className="text-xs text-slate-500">
                    {gameMeta.secondSideLabel} · {player2.classroom}
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-blue-700">
                  +{scoring.win} Puan
                </span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Detaylı Oyun Skoru (İsteğe Bağlı · Averaj için: {gameMeta.scoreUnitLabel})
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-xs text-slate-500 mb-1 truncate">
                  {player1.name}
                </span>
                <input
                  type="number"
                  min="0"
                  value={scoreP1}
                  onChange={(e) => setScoreP1(e.target.value)}
                  placeholder="Örn: 28"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <span className="block text-xs text-slate-500 mb-1 truncate">
                  {player2.name}
                </span>
                <input
                  type="number"
                  min="0"
                  value={scoreP2}
                  onChange={(e) => setScoreP2(e.target.value)}
                  placeholder="Örn: 20"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
            {match.status === 'completed' ? (
              <button
                type="button"
                onClick={() => {
                  onReset();
                  onClose();
                }}
                className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 text-xs sm:text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
              >
                Sonucu Geri Al
              </button>
            ) : (
              <div />
            )}
            <div className="grid grid-cols-2 sm:flex items-center gap-2 ml-auto w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-10 items-center justify-center px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                İptal
              </button>
              <button
                type="submit"
                className="inline-flex min-h-10 items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
              >
                Sonucu Kaydet
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
