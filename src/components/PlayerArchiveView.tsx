import { useMemo, useState } from 'react';
import { Download, Printer, Search, Trophy } from 'lucide-react';
import { getGameLabel } from '../constants/games';
import type { Tournament } from '../types/tournament';
import { computeCareerStats, exportCareerArchiveCsv } from '../utils/tournamentEngine';
import { User, Award, X } from 'lucide-react';
import { GAME_LIST } from '../constants/games';
import type { GameType, PlayerCareerStats } from '../types/tournament';

interface PlayerArchiveViewProps {
  tournaments: Tournament[];
  onOpenTournament: (id: string) => void;
}

export function PlayerArchiveView({
  tournaments,
  onOpenTournament,
}: PlayerArchiveViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState<'all' | GameType>('all');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerCareerStats | null>(null);

  const careerStats = useMemo(() => computeCareerStats(tournaments), [tournaments]);

  const filtered = useMemo(() => {
    return careerStats.filter((p) => {
      if (gameFilter !== 'all' && p.byGame[gameFilter].played === 0) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
        if (
          !p.name.toLocaleLowerCase('tr-TR').includes(q) &&
          !p.classroom.toLocaleLowerCase('tr-TR').includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [careerStats, gameFilter, searchQuery]);

  const handleExportArchive = () => {
    const csv = exportCareerArchiveCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yap-hamleni-ogrenci-istatistik-arsivi.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Öğrenci İstatistikleri ve Başarı Arşivi
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Tüm turnuvalardan otomatik derlenen kalıcı öğrenci performansı, branş dağılımı ve okul reyting puanları.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto no-print">
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value as 'all' | GameType)}
            aria-label="Branşa göre filtrele"
            className="col-span-2 min-h-10 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
          >
            <option value="all">Tüm Branşlar</option>
            {GAME_LIST.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>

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
            onClick={handleExportArchive}
            disabled={filtered.length === 0}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold leading-none text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>CSV İndir</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold leading-none text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Yazdır</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <User className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Eşleşen öğrenci kaydı bulunamadı
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Farklı bir arama terimi veya branş filtresi deneyin.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-14">Sıra</th>
                  <th className="py-3 px-4">Öğrenci</th>
                  <th className="py-3 px-3">Sınıf</th>
                  <th className="py-3 px-3 text-right">Reyting</th>
                  <th className="py-3 px-3 text-right">Turnuva</th>
                  <th className="py-3 px-3 text-right">Şampiyonluk</th>
                  <th className="py-3 px-3 text-right">Kürsü</th>
                  <th className="py-3 px-3 text-right">Maç (G/B/M)</th>
                  <th className="py-3 px-4 text-right">Performans</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p, index) => {
                  const total = Math.max(1, p.totalMatches);
                  const winPct = (p.wins / total) * 100;
                  const drawPct = (p.draws / total) * 100;
                  const lossPct = (p.losses / total) * 100;

                  return (
                    <tr
                      key={p.nameKey}
                      onClick={() => setSelectedPlayer(p)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-500">
                        {index + 1}.
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {p.name}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {p.classroom}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-blue-700">
                        {p.rating}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {p.tournamentsPlayed}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-amber-700">
                        {p.championships > 0 ? (
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            <span>{p.championships}</span>
                          </span>
                        ) : (
                          '0'
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {p.podiums}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {p.totalMatches} ({p.wins}/{p.draws}/{p.losses})
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2.5">
                          <div
                            className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden flex"
                            title={`${p.wins} Galibiyet · ${p.draws} Beraberlik · ${p.losses} Mağlubiyet`}
                          >
                            {p.totalMatches > 0 && (
                              <>
                                <div
                                  className="h-full bg-emerald-600"
                                  style={{ width: `${winPct}%` }}
                                />
                                <div
                                  className="h-full bg-amber-500"
                                  style={{ width: `${drawPct}%` }}
                                />
                                <div
                                  className="h-full bg-slate-300"
                                  style={{ width: `${lossPct}%` }}
                                />
                              </>
                            )}
                          </div>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 w-10 text-right">
                            %{p.winRate}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
            Detaylı branş karnesini ve katıldığı turnuvaları görmek için herhangi bir öğrenci satırına tıklayın.
          </div>
        </div>
      )}

      {/* Student Detail Modal */}
      {selectedPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="player-detail-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 id="player-detail-title" className="text-lg font-bold text-slate-900">
                  {selectedPlayer.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPlayer.classroom} · Okul Reytingi:{' '}
                  <span className="font-mono font-semibold text-blue-700">
                    {selectedPlayer.rating}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayer(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs text-slate-500">Şampiyonluk</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                    {selectedPlayer.championships}
                  </div>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs text-slate-500">Kürsü Derecesi</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {selectedPlayer.podiums}
                  </div>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs text-slate-500">Toplam Galibiyet</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {selectedPlayer.wins}
                  </div>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs text-slate-500">Kazanma Oranı</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    %{selectedPlayer.winRate}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2.5">
                  Branş Bazlı Performans
                </h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {GAME_LIST.filter((g) => selectedPlayer.byGame[g.id].played > 0).map(
                    (g) => {
                      const stat = selectedPlayer.byGame[g.id];
                      return (
                        <div
                          key={g.id}
                          className="flex items-center justify-between px-4 py-2.5 text-sm"
                        >
                          <span className="font-medium text-slate-800">{g.label}</span>
                          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-600">
                            <span>{stat.played} Maç</span>
                            <span className="text-emerald-700 font-semibold">
                              {stat.wins}G
                            </span>
                            <span>{stat.draws}B</span>
                            <span>{stat.losses}M</span>
                            {stat.titles > 0 && (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                <Award className="w-3.5 h-3.5" />
                                <span>{stat.titles}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2.5">
                  Katıldığı Turnuvalar
                </h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {selectedPlayer.recentTournaments.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlayer(null);
                        onOpenTournament(rt.id);
                      }}
                      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {rt.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {getGameLabel(rt.gameType)} ·{' '}
                          {rt.status === 'completed' ? 'Tamamlandı' : 'Devam Ediyor'}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-bold text-slate-900">
                          {rt.rank}. Sıra
                        </div>
                        <div className="text-xs text-slate-500">{rt.points} Puan</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
