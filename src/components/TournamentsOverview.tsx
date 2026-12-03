import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CopyPlus,
  Plus,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { GAME_LIST, getGameLabel } from '../constants/games';
import type { GameType, Tournament } from '../types/tournament';
import { GameThumbnail } from './GameThumbnail';

interface TournamentsOverviewProps {
  tournaments: Tournament[];
  activeTournamentId: string | null;
  onSelectTournament: (id: string, tab: 'fixture' | 'standings') => void;
  onOpenCreate: () => void;
  onCloneRoster: (tournament: Tournament) => void;
  onDeleteTournament: (id: string) => Promise<void>;
}

export function TournamentsOverview({
  tournaments,
  activeTournamentId,
  onSelectTournament,
  onOpenCreate,
  onCloneRoster,
  onDeleteTournament,
}: TournamentsOverviewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [gameFilter, setGameFilter] = useState<'all' | GameType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const activeCount = tournaments.filter((t) => t.status === 'active').length;
    const completedCount = tournaments.filter((t) => t.status === 'completed').length;
    const totalMatchesPlayed = tournaments.reduce(
      (acc, t) =>
        acc +
        t.rounds.reduce(
          (rAcc, r) =>
            rAcc +
            r.matches.filter((m) => m.status === 'completed' && !m.result?.isBye).length,
          0
        ),
      0
    );
    const uniqueStudents = new Set<string>();
    for (const t of tournaments) {
      for (const p of t.players) {
        uniqueStudents.add(p.name.trim().toLocaleLowerCase('tr-TR'));
      }
    }
    return {
      total: tournaments.length,
      activeCount,
      completedCount,
      totalMatchesPlayed,
      studentCount: uniqueStudents.size,
    };
  }, [tournaments]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (gameFilter !== 'all' && t.gameType !== gameFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
        const matchesTitle = t.title.toLocaleLowerCase('tr-TR').includes(q);
        const matchesSchool = t.schoolOrClass.toLocaleLowerCase('tr-TR').includes(q);
        const matchesGame = getGameLabel(t.gameType, t.customGameName)
          .toLocaleLowerCase('tr-TR')
          .includes(q);
        if (!matchesTitle && !matchesSchool && !matchesGame) return false;
      }
      return true;
    });
  }, [tournaments, statusFilter, gameFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section
        aria-label="Genel Turnuva Özeti"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Toplam Turnuva</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.total}
            </span>
            <span className="text-xs text-slate-500">
              {summary.activeCount} devam eden
            </span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Tamamlanan Kupa</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.completedCount}
            </span>
            <span className="text-xs text-emerald-700 font-medium">
              Şampiyon ilan edildi
            </span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Oynanan Maç</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.totalMatchesPlayed}
            </span>
            <span className="text-xs text-slate-500">kayıtlı karşılaşma</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Katılan Öğrenci</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.studentCount}
            </span>
            <span className="text-xs text-slate-500">benzersiz oyuncu</span>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                { key: 'all', label: 'Tümü' },
                { key: 'active', label: 'Devam Edenler' },
                { key: 'completed', label: 'Tamamlananlar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value as 'all' | GameType)}
            aria-label="Branşa göre filtrele"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
          >
            <option value="all">Tüm Branşlar</option>
            {GAME_LIST.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Turnuva, sınıf veya oyun ara..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Tournament Grid or Empty State */}
      {filteredTournaments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
            <Trophy className="w-6 h-6 text-slate-500" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            Görüntülenecek turnuva bulunamadı
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Mangala, Satranç, Pentago veya Koridor branşlarında yeni bir sınıf ya da okul turnuvası başlatarak fikstür oluşturabilirsiniz.
          </p>
          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>İlk Turnuvayı Oluştur</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredTournaments.map((t) => {
            const gameLabel = getGameLabel(t.gameType, t.customGameName);
            const currentRoundObj = t.rounds[t.rounds.length - 1];
            const completedInRound =
              currentRoundObj?.matches.filter((m) => m.status === 'completed').length ?? 0;
            const totalInRound = currentRoundObj?.matches.length ?? 0;
            const champion = t.podium[0];
            const isSelected = t.id === activeTournamentId;

            return (
              <article
                key={t.id}
                className={`bg-white border rounded-xl overflow-hidden flex flex-col transition-colors ${
                  isSelected ? 'border-blue-600' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <GameThumbnail
                  gameType={t.gameType}
                  customGameName={t.customGameName}
                  className="w-full aspect-[4/3] border-b border-slate-100"
                />

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
                    <span className="truncate">
                      {gameLabel} · {t.format === 'swiss' ? 'İsviçre Usulü' : 'Tek Eleme'} ·{' '}
                      <span className="font-mono tabular-nums">{t.players.length}</span> Öğrenci
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        t.status === 'completed' ? 'text-emerald-700' : 'text-blue-700'
                      }`}
                    >
                      {t.status === 'completed' ? 'Tamamlandı' : 'Devam Ediyor'}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-snug">
                    {t.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 truncate">{t.schoolOrClass}</p>

                  <div className="mt-4 pt-4 border-t border-slate-100 text-xs">
                    {t.status === 'completed' && champion ? (
                      <div className="flex items-center justify-between gap-2 text-slate-700">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                          <Trophy className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Şampiyon: {champion.playerName}</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {champion.points} Puan
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-slate-600">
                          <span>
                            {currentRoundObj?.name || `${t.currentRound}. Tur`} ({t.currentRound}/
                            {t.totalRounds})
                          </span>
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {completedInRound}/{totalInRound} Maç
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all"
                            style={{
                              width: `${
                                totalInRound > 0
                                  ? Math.round((completedInRound / totalInRound) * 100)
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTournament(t.id, 'fixture')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Fikstür</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTournament(t.id, 'standings')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Tablo</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onCloneRoster(t)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                        title="Bu öğrenci kadrosuyla yeni turnuva aç"
                        aria-label="Kadroyla yeni turnuva oluştur"
                      >
                        <CopyPlus className="w-4 h-4" />
                      </button>

                      {confirmDeleteId === t.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTournament(t.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-xs font-semibold text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                          >
                            Sil
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Vazgeç
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(t.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                          aria-label="Turnuvayı sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
