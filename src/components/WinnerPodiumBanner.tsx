import { Award, Download, Printer, Trophy } from 'lucide-react';
import { getGameLabel } from '../constants/games';
import type { Tournament } from '../types/tournament';

interface WinnerPodiumBannerProps {
  tournament: Tournament;
  onExportCsv: () => void;
  onPrint: () => void;
}

export function WinnerPodiumBanner({
  tournament,
  onExportCsv,
  onPrint,
}: WinnerPodiumBannerProps) {
  if (tournament.status !== 'completed' || tournament.podium.length === 0) {
    return null;
  }

  const champion = tournament.podium[0];
  const runnerUp = tournament.podium[1];
  const thirdPlace = tournament.podium[2];
  const gameLabel = getGameLabel(tournament.gameType, tournament.customGameName);

  return (
    <section
      aria-label="Resmi Turnuva Şampiyonu İlanı"
      className="bg-white border border-slate-200 rounded-xl p-6 mb-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-6 border-b border-slate-100">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-semibold text-emerald-700">Turnuva Tamamlandı · Resmi Sonuç</span>
              <span aria-hidden="true">·</span>
              <span>{gameLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {tournament.format === 'swiss' ? 'İsviçre Usulü' : 'Tek Eleme Usulü'}
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Şampiyon: {champion.playerName}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {champion.classroom ? `${champion.classroom} · ` : ''}
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {champion.points} puan
              </span>{' '}
              ({champion.wins} galibiyet) ile {tournament.title} birincisi olarak otomatik ilan edildi.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5 shrink-0 no-print">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>CSV İndir</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Sonuç Belgesi Yazdır</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
        {champion && (
          <div className="bg-amber-50/50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-amber-800 font-semibold mb-1.5">
              <span>1. Şampiyon</span>
              <Award className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-lg font-bold text-slate-900 truncate">
              {champion.playerName}
            </div>
            <div className="text-xs text-slate-600 mt-1 flex items-center gap-2 font-mono tabular-nums">
              <span>{champion.classroom || 'Sınıf belirtilmedi'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900">{champion.points} Puan</span>
              <span aria-hidden="true">·</span>
              <span>{champion.wins}G</span>
            </div>
          </div>
        )}

        {runnerUp && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-600 font-semibold mb-1.5">
              <span>2. İkinci</span>
            </div>
            <div className="text-lg font-bold text-slate-900 truncate">
              {runnerUp.playerName}
            </div>
            <div className="text-xs text-slate-600 mt-1 flex items-center gap-2 font-mono tabular-nums">
              <span>{runnerUp.classroom || 'Sınıf belirtilmedi'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900">{runnerUp.points} Puan</span>
              <span aria-hidden="true">·</span>
              <span>{runnerUp.wins}G</span>
            </div>
          </div>
        )}

        {thirdPlace && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-600 font-semibold mb-1.5">
              <span>3. Üçüncü</span>
            </div>
            <div className="text-lg font-bold text-slate-900 truncate">
              {thirdPlace.playerName}
            </div>
            <div className="text-xs text-slate-600 mt-1 flex items-center gap-2 font-mono tabular-nums">
              <span>{thirdPlace.classroom || 'Sınıf belirtilmedi'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900">{thirdPlace.points} Puan</span>
              <span aria-hidden="true">·</span>
              <span>{thirdPlace.wins}G</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
