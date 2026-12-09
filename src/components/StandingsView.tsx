import { useMemo, useState } from 'react';
import { Download, Printer, Search, Trophy } from 'lucide-react';
import { getGameLabel } from '../constants/games';
import type { Tournament } from '../types/tournament';
import { computeStandings } from '../utils/tournamentEngine';
import { WinnerPodiumBanner } from './WinnerPodiumBanner';

interface StandingsViewProps {
  tournament: Tournament;
  onExportCsv: () => void;
  onPrint: () => void;
}

export function StandingsView({
  tournament,
  onExportCsv,
  onPrint,
}: StandingsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const standings = useMemo(() => computeStandings(tournament), [tournament]);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return standings;
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return standings.filter(
      (row) =>
        row.player.name.toLocaleLowerCase('tr-TR').includes(q) ||
        row.player.classroom.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [standings, searchQuery]);

  const gameLabel = getGameLabel(tournament.gameType, tournament.customGameName);
  const withdrawnSet = useMemo(
    () => new Set(tournament.withdrawnPlayerIds ?? []),
    [tournament.withdrawnPlayerIds]
  );

  const formatFormLabel = (code: 'W' | 'D' | 'L' | 'B') => {
    switch (code) {
      case 'W':
        return { text: 'G', title: 'Galibiyet', cls: 'text-emerald-700 bg-emerald-50' };
      case 'D':
        return { text: 'B', title: 'Beraberlik', cls: 'text-amber-700 bg-amber-50' };
      case 'L':
        return { text: 'M', title: 'Mağlubiyet', cls: 'text-red-700 bg-red-50' };
      case 'B':
        return { text: 'BAY', title: 'BAY Turu', cls: 'text-slate-600 bg-slate-100' };
    }
  };

  return (
    <div className="space-y-6">
      <WinnerPodiumBanner
        tournament={tournament}
        onExportCsv={onExportCsv}
        onPrint={onPrint}
      />

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">Canlı Puan Tablosu</span>
            <span aria-hidden="true">·</span>
            <span>{gameLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {tournament.currentRound}/{tournament.totalRounds} Tur
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">{tournament.title}</h2>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto no-print">
          <div className="relative col-span-2 w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Öğrenci veya sınıf ara..."
              className="min-h-10 w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold leading-none text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>CSV İndir</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold leading-none text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Yazdır</span>
          </button>
        </div>
      </div>

      {/* High-Density Leaderboard Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-14">Sıra</th>
                <th className="py-3 px-4">Öğrenci</th>
                <th className="py-3 px-3">Sınıf</th>
                <th className="py-3 px-3 text-right">O</th>
                <th className="py-3 px-3 text-right">G</th>
                <th className="py-3 px-3 text-right">B</th>
                <th className="py-3 px-3 text-right">M</th>
                <th className="py-3 px-4 text-right text-slate-900">Puan</th>
                <th
                  className="py-3 px-3 text-right"
                  title="Rakiplerin toplam puanı (Buchholz)"
                >
                  Buchholz
                </th>
                <th
                  className="py-3 px-3 text-right"
                  title="Sonneborn-Berger eşitlik bozma puanı"
                >
                  S-B
                </th>
                <th className="py-3 px-3 text-right" title="Oyun içi taş/skor averajı">
                  Averaj
                </th>
                <th className="py-3 px-4">Son Turlar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((row) => {
                const isFirst = row.rank === 1;
                const isWithdrawn = withdrawnSet.has(row.player.id);
                return (
                  <tr
                    key={row.player.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      isFirst && tournament.status === 'completed' ? 'bg-amber-50/30' : ''
                    } ${isWithdrawn ? 'opacity-65' : ''}`}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{row.rank}.</span>
                        {isFirst && tournament.status === 'completed' && (
                          <Trophy className="w-3.5 h-3.5 text-amber-600" />
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      <span>{row.player.name}</span>
                      {isWithdrawn && (
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          (Çekildi)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                      {row.player.classroom}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.played + row.byes}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.wins}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                      {row.draws}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500">
                      {row.losses}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-blue-700 text-base">
                      {row.points}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.buchholz}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.sonnebornBerger}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.scoreDiff > 0 ? `+${row.scoreDiff}` : row.scoreDiff}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        {row.form.length === 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          row.form.map((f, idx) => {
                            const info = formatFormLabel(f);
                            return (
                              <span
                                key={idx}
                                title={`${idx + 1}. Tur: ${info.title}`}
                                className={`px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded ${info.cls}`}
                              >
                                {info.text}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            Sıralama Ölçütü: Puan → Buchholz (Rakiplerin Puan Toplamı) → Sonneborn-Berger → Galibiyet → Averaj.
          </span>
          <span className="font-mono tabular-nums">
            Puanlama: Galibiyet {tournament.scoring.win} · Beraberlik {tournament.scoring.draw} · Mağlubiyet {tournament.scoring.loss}
          </span>
        </div>
      </div>
    </div>
  );
}
