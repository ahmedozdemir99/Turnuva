import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CopyPlus,
  Plus,
  Search,
  Trash2,
  Trophy,
  Swords,
  Users,
  LayoutGrid,
} from 'lucide-react';
import { GAME_LIST, getGameLabel } from '../constants/games';
import type { GameType, Tournament } from '../types/tournament';
import { GameThumbnail } from './GameThumbnail';

interface TournamentsOverviewProps {
  compact?:boolean;
  tournaments: Tournament[];
  activeTournamentId: string | null;
  onSelectTournament: (id: string, tab: 'fixture' | 'standings') => void;
  onOpenCreate: () => void;
  onCloneRoster: (tournament: Tournament) => void;
  onDeleteTournament: (id: string) => Promise<void>;
}

export function TournamentsOverview({
  compact=false,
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
    <div className={compact?"tm-overview":"space-y-6"}>
      <div className="tm-overview-hero zekalig-banner flex items-center justify-between gap-4 p-5 sm:p-8">
        <div>
          <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{compact?'Turnuvaların':'Turnuvalar'}</h1>
          <p className="mt-2 text-sm font-medium text-indigo-50 sm:text-base">{compact?'Fikstürleri ve sonuçları yönet. Kayıtlar bu tarayıcıda kalır.':'Sınıfının fikstürünü, maçlarını ve sonuçlarını buradan takip et.'}</p>
        </div>
        <Trophy aria-hidden="true" className="size-11 shrink-0 text-amber-200 sm:size-16" strokeWidth={1.7} />
      </div>
      <section aria-label="Genel Turnuva Özeti" className="tm-stat-grid grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {[
          { label: 'Toplam Turnuva', value: summary.total, detail: `${summary.activeCount} devam eden`, tone: 'violet', icon: LayoutGrid },
          { label: 'Tamamlanan Kupa', value: summary.completedCount, detail: '', tone: 'amber', icon: Trophy },
          { label: 'Oynanan Maç', value: summary.totalMatchesPlayed, detail: '', tone: 'sky', icon: Swords },
          { label: 'Katılan Öğrenci', value: summary.studentCount, detail: '', tone: 'teal', icon: Users },
        ].map(({ label, value, detail, tone, icon: Icon }) => (
          <div data-tone={tone} key={label} className="zekalig-stat rounded-2xl border p-3 sm:p-4">
            <div className="game-icon grid size-9 place-items-center rounded-xl"><Icon aria-hidden="true" className="size-5" /></div>
            <p className="mt-2 text-xs font-semibold sm:text-sm">{label}</p>
            <p className="mt-0.5 font-display text-2xl font-bold leading-tight tabular-nums sm:text-3xl">{value}</p>
            {detail && <p className="mt-0.5 text-xs">{detail}</p>}
          </div>
        ))}
      </section>

      {/* Filter Toolbar */}
      {(!compact||tournaments.length>0)&&<div className="tm-filters flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="tm-filter-controls flex flex-wrap items-center gap-2">
          <div className="tm-status-filter inline-flex min-h-10 items-center p-1 bg-indigo-100 rounded-lg">
            {(
              [
                { key: 'all', label: 'Tümü' },
                { key: 'active', label: compact?'Süren':'Devam Edenler' },
                { key: 'completed', label: compact?'Biten':'Tamamlananlar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={statusFilter===tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex min-h-8 items-center justify-center px-3 py-1.5 text-xs font-medium leading-none rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-white text-indigo-950 shadow-xs'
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
            className="min-h-10 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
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
            className="min-h-10 w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>}

      {/* Tournament Grid or Empty State */}
      {filteredTournaments.length === 0 ? (
        <div className="tm-empty bg-white border border-violet-200 rounded-2xl px-4 py-9 text-center sm:p-12">
          <div className="w-12 h-12 rounded-xl bg-violet-100 flex items-center justify-center mx-auto mb-3">
            <Trophy className="w-6 h-6 text-violet-700" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {compact?(tournaments.length?'Bu filtreye uygun turnuva yok':'Henüz turnuva yok'):'Görüntülenecek turnuva bulunamadı'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Bir oyun seçip yeni sınıf veya okul turnuvası başlatarak fikstür oluşturabilirsiniz.
          </p>
          {(!compact||tournaments.length===0)&&<button
            type="button"
            onClick={onOpenCreate}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium brand-action rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>İlk Turnuvayı Oluştur</span>
          </button>}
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
                className={`tm-tournament-card bg-white border rounded-xl overflow-hidden flex flex-col transition-colors ${
                  isSelected ? 'border-blue-600' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {!compact&&<GameThumbnail
                  gameType={t.gameType}
                  customGameName={t.customGameName}
                  className="w-full aspect-[4/3] border-b border-slate-100"
                />}

                <div className="tm-card-body p-5 flex-1 flex flex-col">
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

                  <div className="tm-card-actions mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="tm-match-links flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTournament(t.id, 'fixture')}
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold leading-none text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Fikstür</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTournament(t.id, 'standings')}
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium leading-none text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                        <span>Tablo</span>
                      </button>
                    </div>

                    <div className="tm-manage-links flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onCloneRoster(t)}
                        className="inline-flex size-10 items-center justify-center text-slate-400 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                        title="Bu öğrenci kadrosuyla yeni turnuva aç"
                        aria-label="Kadroyla yeni turnuva oluştur"
                      >
                        <CopyPlus className="w-4 h-4" />
                      </button>

                      {confirmDeleteId === t.id ? (
                        <div className="tm-delete-choice flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTournament(t.id);
                              setConfirmDeleteId(null);
                            }}
                            className="inline-flex min-h-10 items-center justify-center px-3 py-2 text-xs font-semibold leading-none text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer whitespace-nowrap"
                          >
                            Sil
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-10 items-center justify-center px-3 py-2 text-xs font-medium leading-none text-slate-600 border border-slate-200 hover:text-slate-900 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Vazgeç
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(t.id)}
                          className="inline-flex size-10 items-center justify-center text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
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
