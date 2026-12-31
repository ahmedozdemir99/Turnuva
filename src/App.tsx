import { isAiStudioClub, isClubBuild } from './clubMode';
import { PhysicalBackupPanel } from './components/PhysicalBackupPanel';
import { mergePhysicalBackup } from './utils/physicalBackup';
import { exportFixtureCsv } from './utils/fixtureSheet';
import { GameNotice } from './games/GameNotice';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Gamepad2,
  GitBranch,
  LayoutGrid,
  Menu,
  Plus,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  CreateTournamentModal,
  type TournamentRosterPreset,
} from './components/CreateTournamentModal';
import { FixtureView } from './components/FixtureView';
import { TournamentSharing } from './components/TournamentSharing';
import { PlayerArchiveView } from './components/PlayerArchiveView';
import { StandingsView } from './components/StandingsView';
import { TournamentsOverview } from './components/TournamentsOverview';
import { getGameLabel } from './constants/games';
import { createInitialSeedTournaments, updateLegacySampleSchool } from './data/seedData';
import type { Tournament } from './types/tournament';
import {
  advanceSwissRoundInTournament,
  exportStandingsCsv,
  recordMatchResultInTournament,
  resetMatchResultInTournament,
} from './utils/tournamentEngine';

import { getAuthHeaders } from './classroom/client';
import { GameHall } from './games/GameHall';
import { useKalici } from './useKalici';
import './tournamentBrand.css';

type WorkspaceTab = 'overview' | 'fixture' | 'standings' | 'archive' | 'games';

const LEGACY_STORAGE_KEY = 'zekalig_tournaments_v1';
const AI_PHYSICAL_STORAGE_KEY = 'oyun-kulubu:ai-studio-fiziksel:v1';

function readStoredTournaments(storageKey:string,deviceStorage:boolean): Tournament[] {
  try {
    const saved = localStorage.getItem(storageKey);
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    if (Array.isArray(parsed) && parsed.every((tournament) =>
      tournament && typeof tournament.id === 'string' && Array.isArray(tournament.players)
    )) return (parsed as Tournament[]).map(updateLegacySampleSchool);
  } catch {
    // Use the initial list if saved data is unavailable.
  }
  return deviceStorage ? [] : createInitialSeedTournaments();
}

export default function App() {
  const STATIC_CLUB=isClubBuild;
  const DEVICE_STORAGE=import.meta.env.MODE==='cloudflare'||STATIC_CLUB;
  // A browser archive must never overwrite the older classroom workspace's fallback.
  const storageKey=isAiStudioClub&&STATIC_CLUB?AI_PHYSICAL_STORAGE_KEY:LEGACY_STORAGE_KEY;
  const [tournaments, setTournaments] = useState<Tournament[]>(() => DEVICE_STORAGE ? readStoredTournaments(storageKey,DEVICE_STORAGE) : []);
  const [activeTournamentId, setActiveTournamentId] = useKalici<string | null>('turnuva', null);
  const [invitation] = useState(() => new URLSearchParams(window.location.search).get('room') ?? '');
  const [activeTab, setActiveTab] = useKalici<WorkspaceTab>('tab', () =>
    invitation || ['1', 'resfebe'].includes(new URLSearchParams(window.location.search).get('oyun') ?? '') ? 'games' : 'overview',
  { urlParams: ['room', 'oyun'] });
  const [isLoading, setIsLoading] = useState<boolean>(!DEVICE_STORAGE);
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [rosterPreset, setRosterPreset] = useState<TournamentRosterPreset | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [announcementToast, setAnnouncementToast] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  const [storageWarning, setStorageWarning] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(tournaments));
      setStorageWarning(false);
    } catch {
      setStorageWarning(true);
    }
  }, [isLoading, tournaments, storageKey]);

  useEffect(() => {
    if (DEVICE_STORAGE) return;
    const controller = new AbortController();
    let mounted = true;
    async function load() {
      try {
        const res = await fetch('/api/tournaments', {
          signal: controller.signal,
          headers: getAuthHeaders(),
          credentials: 'same-origin',
        });
        if (!res.ok) throw new Error('API error');
        const data = (await res.json()) as { tournaments: Tournament[] };
        if (!mounted) return;
        const list = Array.isArray(data.tournaments) ? data.tournaments : [];
        setTournaments(list);
        if (list.length > 0) {
          setActiveTournamentId(list[0].id);
        }
      } catch {
        if (!mounted) return;
        const list = readStoredTournaments(storageKey,DEVICE_STORAGE);
        setTournaments(list);
        setActiveTournamentId(list[0]?.id ?? null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [DEVICE_STORAGE, storageKey]);

  useEffect(() => {
    if (!announcementToast) return;
    const timer = window.setTimeout(() => setAnnouncementToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [announcementToast]);

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === activeTournamentId) ?? tournaments[0] ?? null,
    [tournaments, activeTournamentId]
  );

  const persistUpdate = useCallback(async (updated: Tournament) => {
    setTournaments((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (DEVICE_STORAGE) return;
    try {
      const res = await fetch(`/api/tournaments/${encodeURIComponent(updated.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error('Save failed');
      setSyncWarning(null);
    } catch {
      setSyncWarning('Sunucu bağlantısı geçici olarak kurulamadı; değişiklikler tarayıcı belleğine kaydedildi.');
    }
  }, [DEVICE_STORAGE]);

  const handleCreateTournament = useCallback(async (newTournament: Tournament) => {
    setTournaments((prev) => [newTournament, ...prev]);
    setActiveTournamentId(newTournament.id);
    setActiveTab('fixture');
    setRosterPreset(null);

    if (DEVICE_STORAGE) return;
    try {
      const res = await fetch('/api/tournaments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify(newTournament),
      });
      if (!res.ok) throw new Error('Create failed');
      setSyncWarning(null);
    } catch {
      setSyncWarning('Sunucu bağlantısı geçici olarak kurulamadı; yeni turnuva tarayıcı belleğine kaydedildi.');
    }
  }, [DEVICE_STORAGE]);

  const handleDeleteTournament = useCallback(async (id: string) => {
    setTournaments((prev) => prev.filter((tournament) => tournament.id !== id));
    setActiveTournamentId((current) => current === id ? null : current);
    if (DEVICE_STORAGE) return;
    try {
      const response = await fetch(`/api/tournaments/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'same-origin',
      });
      if (!response.ok) throw new Error('Delete failed');
      setSyncWarning(null);
    } catch {
      setSyncWarning('Turnuva cihazdan kaldırıldı. Sunucudaki kayıt silinemedi.');
    }
  }, [DEVICE_STORAGE]);

  function replacePhysicalArchive(next:Tournament[]){
    localStorage.setItem(storageKey,JSON.stringify(next));
    setTournaments(next);
    setActiveTournamentId(current=>next.find(t=>t.id===current)?.id??next[0]?.id??null);
  }

  const handleRecordResult = useCallback(
    async (
      matchId: string,
      input: {
        winnerId: string | null;
        isDraw: boolean;
        scoreP1?: number;
        scoreP2?: number;
      }
    ) => {
      if (!activeTournament) return;
      const wasCompleted = activeTournament.status === 'completed';
      const updated = recordMatchResultInTournament(activeTournament, matchId, input);
      await persistUpdate(updated);

      if (!wasCompleted && updated.status === 'completed' && updated.podium[0]) {
        setAnnouncementToast(
          `${updated.title} tamamlandı! Şampiyon otomatik ilan edildi: ${updated.podium[0].playerName}`
        );
      }
    },
    [activeTournament, persistUpdate]
  );

  const handleResetResult = useCallback(
    async (matchId: string) => {
      if (!activeTournament) return;
      const updated = resetMatchResultInTournament(activeTournament, matchId);
      await persistUpdate(updated);
    },
    [activeTournament, persistUpdate]
  );

  const handleAdvanceSwissRound = useCallback(async () => {
    if (!activeTournament) return;
    const updated = advanceSwissRoundInTournament(activeTournament);
    await persistUpdate(updated);
  }, [activeTournament, persistUpdate]);

  const handleCloneRoster = useCallback((source: Tournament) => {
    setRosterPreset({
      schoolOrClass: source.schoolOrClass,
      players: source.players.map((p) => ({
        name: p.name,
        classroom: p.classroom,
      })),
    });
    setIsCreateOpen(true);
  }, []);

  const handleExportCsv = useCallback((fixture=false) => {
    if (!activeTournament) return;
    const csv = fixture?exportFixtureCsv(activeTournament):exportStandingsCsv(activeTournament);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = activeTournament.title
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9ğüşıöç]+/gi, '-')
      .replace(/^-|-$/g, '');
    link.download = `${safeName || 'turnuva'}-${fixture?'fikstur':'puan-tablosu'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [activeTournament]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const navItems: { id: WorkspaceTab; label: string; icon: typeof LayoutGrid; tone: string }[] = [
    { id: 'overview', label: 'Turnuvalar', icon: LayoutGrid, tone: 'violet' },
    { id: 'games', label: STATIC_CLUB ? 'Oyunlara Dön' : 'Oyun Salonu', icon: Gamepad2, tone: 'teal' },
    { id: 'fixture', label: 'Fikstür ve Maçlar', icon: GitBranch, tone: 'indigo' },
    { id: 'standings', label: STATIC_CLUB ? 'Puan Durumu' : 'Canlı Puan Tablosu', icon: BarChart3, tone: 'orange' },
    { id: 'archive', label: 'Oyuncu Arşivi', icon: Users, tone: 'pink' },
  ];

  const currentTabTitle =
    navItems.find((item) => item.id === activeTab)?.label ?? 'Turnuvalar';

  const drawerRef = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const wide = window.matchMedia('(min-width: 1024px)');
    if (wide.matches) { setMobileMenuOpen(false); document.body.style.overflow = priorOverflow; return; }
    menuClose.current?.focus();
    const onWide = () => { if (wide.matches) setMobileMenuOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMobileMenuOpen(false); return; }
      if (event.key !== 'Tab') return;
      const controls = [...(drawerRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]') ?? [])];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    wide.addEventListener('change', onWide);
    document.addEventListener('keydown', onKey);
    return () => {
      wide.removeEventListener('change', onWide);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = priorOverflow;
      if (!wide.matches) menuTrigger.current?.focus({preventScroll:true});
    };
  }, [mobileMenuOpen]);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="tournament-brand-row px-5 h-16 flex items-center border-b border-indigo-200/65 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveTab('overview');
            setMobileMenuOpen(false);
          }}
          className="tournament-brand flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-indigo-950 font-display whitespace-nowrap cursor-pointer"
        >
          <img src={isClubBuild ? "/icons/turnuva-chess.svg?v=3" : "/icons/matris-favicon.png"} width="36" height="36" className="rounded-lg" alt="" />
          <span>{isClubBuild ? "Oyun Kulübü" : "Yap Hamleni"}{STATIC_CLUB && <small>Fiziksel Turnuvalar</small>}</span>
        </button>
      </div>

      <nav className="p-3 space-y-1" aria-label="Ana menü">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isDisabled =
            (item.id === 'fixture' || item.id === 'standings') && !activeTournament;

          if (STATIC_CLUB && item.id === 'games') return (
            <a key={item.id} className="tournament-nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm" href="/">
              <span data-tone={item.tone} className="game-icon grid size-7 shrink-0 place-items-center rounded-lg"><Icon aria-hidden="true" className="size-4"/></span>
              <span>{item.label}</span>
            </a>
          );
          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`tournament-nav-item w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive
                  ? 'brand-action shadow-sm'
                  : 'text-slate-700 hover:text-indigo-950 hover:bg-indigo-100'
              }`}
            >
              <span data-tone={item.tone} className="game-icon grid size-7 shrink-0 place-items-center rounded-lg">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="tournament-saved mt-4 px-3 flex-1 overflow-y-auto border-t border-slate-200 pt-4">
        <div className="px-2 text-xs font-semibold text-slate-500 mb-2">
          Kayıtlı Turnuvalar
        </div>
        {tournaments.length === 0 ? (
          <div className="px-2 py-3 text-xs text-slate-400">
            Henüz turnuva oluşturulmadı.
          </div>
        ) : (
          <div className="space-y-1">
            {tournaments.map((t) => {
              const selected = activeTournament?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTournamentId(t.id);
                    if (activeTab === 'overview' || activeTab === 'archive') {
                      setActiveTab('fixture');
                    }
                    setMobileMenuOpen(false);
                  }}
                  data-tournament-current={selected}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-50 text-blue-900 border border-blue-200'
                      : 'text-slate-700 hover:bg-slate-100 border border-transparent'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{t.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {getGameLabel(t.gameType, t.customGameName)} ·{' '}
                    {t.status === 'completed' ? 'Tamamlandı' : `${t.currentRound}. Tur`}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="tournament-sidebar-footer p-4 border-t border-slate-200 text-[11px] text-slate-500">
        {STATIC_CLUB ? 'Oyun Kulübü · Okul ve sınıf turnuvaları' : 'Okul ve Sınıf Zeka Oyunları Turnuva Sistemi'}
      </div>
    </div>
  );

  return (
    <div className={`zekalig-shell min-h-screen flex text-slate-900 ${STATIC_CLUB ? 'tournament-brand-shell' : ''}`}>
      {!STATIC_CLUB&&<aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 zekalig-sidebar border-r border-indigo-200/75 z-30">
        {renderSidebarContent()}
      </aside>}

      {!STATIC_CLUB&&mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="tournament-drawer-scrim fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside ref={drawerRef} role="dialog" aria-modal="true" aria-label="Turnuva menüsü" id="tournament-mobile-menu" className="tournament-drawer relative w-72 max-w-[85vw] zekalig-sidebar h-full border-r border-indigo-200 z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              ref={menuClose}
              className="tournament-menu-close absolute top-4 right-4 p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="Menüyü kapat"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div inert={mobileMenuOpen||isCreateOpen} className={`flex-1 flex flex-col min-w-0 ${STATIC_CLUB?'':'lg:pl-64'}`}>
        {STATIC_CLUB?<header className="tm-header no-print">
          <div className="tm-head-inner">
            <a href="/?turnuva=ogrenci" className="tm-back" aria-label="Turnuva merkezine dön"><ArrowLeft size={19} aria-hidden="true"/></a>
            <div className="tm-head-title"><small>OYUN KULÜBÜ</small><strong>Fiziksel turnuvalar</strong></div>
            <button className="tm-create" type="button" onClick={()=>{setRosterPreset(null);setIsCreateOpen(true);}}><Plus size={17} aria-hidden="true"/> Yeni Turnuva</button>
            <nav className="tm-tabs" aria-label="Fiziksel turnuva menüsü">
              {([
                ['overview','Turnuvalar',LayoutGrid],['fixture','Fikstür',GitBranch],
                ['standings','Puan',BarChart3],['archive','Arşiv',Users],
              ] as const).map(([id,label,Icon])=><button key={id} type="button" aria-label={id==='standings'?'Puan durumu':undefined} aria-current={activeTab===id?'page':undefined}
                disabled={(id==='fixture'||id==='standings')&&!activeTournament}
                onClick={()=>setActiveTab(id)}><Icon size={16} aria-hidden="true"/>{label}</button>)}
            </nav>
          </div>
        </header>:<>
        <header className="zekalig-topbar sticky top-0 z-20 grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 border-b border-indigo-200/60 px-4 py-2 sm:px-6 lg:flex lg:gap-4">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            ref={menuTrigger}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? 'tournament-mobile-menu' : undefined}
            className="-ml-2 grid size-11 place-items-center rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer lg:hidden"
            aria-label="Menüyü aç"
          >
            <Menu className="w-5 h-5" />
          </button>

          <span className="tournament-toolbar-title min-w-0 text-sm font-semibold text-indigo-800 [overflow-wrap:anywhere] lg:shrink-0">
            {currentTabTitle}
          </span>

          {activeTournament && (activeTab === 'fixture' || activeTab === 'standings') && (
            <div className="col-span-full row-start-2 flex min-w-0 items-baseline gap-2 pb-1 text-sm lg:flex-1 lg:pb-0">
              <span className="hidden shrink-0 text-slate-300 lg:inline" aria-hidden="true">/</span>
              <span className="min-w-0 font-semibold text-slate-900 [overflow-wrap:anywhere] lg:truncate" title={activeTournament.title}>
                {activeTournament.title}
              </span>
            </div>
          )}

          {activeTab !== 'games' && <button
            type="button"
            onClick={() => {
              setRosterPreset(null);
              setIsCreateOpen(true);
            }}
            className="col-start-3 row-start-1 inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl brand-action px-3 py-2 text-xs font-semibold transition-colors cursor-pointer sm:px-4 sm:text-sm lg:ml-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Yeni Turnuva</span>
          </button>}
        </header>

        {activeTab !== 'games' && (
          <div className="tournament-device-note no-print flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/80 px-4 py-2 sm:px-6">
            {DEVICE_STORAGE && <p className="text-xs text-slate-600">Fiziksel turnuvalar ve maç sonuçları bu tarayıcıda saklanır.</p>}
            {STATIC_CLUB ? <div className="flex min-w-0 flex-wrap gap-2">
              <a href="/?turnuva=ogrenci" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 text-sm font-bold text-indigo-950"><Trophy aria-hidden="true" size={16}/> Turnuvalara dön</a>
              <a href="/" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 text-sm font-bold text-indigo-950"><Gamepad2 aria-hidden="true" size={16}/> Oyun Kulübüne Dön</a>
            </div> : <button type="button" onClick={() => setActiveTab('games')}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-sky-300 bg-sky-100 px-3.5 py-2 text-sm font-semibold leading-none text-sky-950 hover:bg-sky-200 cursor-pointer transition-colors">
              <Gamepad2 className="size-4 shrink-0" aria-hidden="true" /> Oyun Salonu
            </button>}
          </div>
        )}
        </>}
        {STATIC_CLUB&&activeTournament&&(activeTab==='fixture'||activeTab==='standings')&&
          <div className="tm-tournament-picker no-print">
            <label htmlFor="tm-active">Seçili turnuva</label>
            <select id="tm-active" value={activeTournament.id} onChange={event=>setActiveTournamentId(event.currentTarget.value)}>
              {tournaments.map(t=><option value={t.id} key={t.id}>{t.title}</option>)}
            </select>
          </div>}
        {STATIC_CLUB && activeTournament && (activeTab==='fixture'||activeTab==='standings') && <TournamentSharing key={activeTournament.id} tournament={activeTournament}/>}
        {(storageWarning||announcementToast||syncWarning)&&<div className="no-print grid gap-2 px-4 py-2 sm:px-6">
          {storageWarning&&<GameNotice tone="warning" urgent label="KAYITLAR"
            title="Tarayıcı kayıtları saklayamadı." detail="Sayfayı kapatırsanız son değişiklikler kaybolabilir."/>}
          {announcementToast&&<GameNotice tone="award" label="TURNUVA" title={announcementToast}
            actions={<button type="button" className="rounded-md border border-current px-2 py-1 text-xs font-bold"
              aria-label="Bildirimi kapat" onClick={()=>setAnnouncementToast(null)}>Kapat</button>}/>}
          {syncWarning&&<GameNotice tone="warning" label="EŞİTLEME" title={syncWarning}
            actions={<button type="button" className="rounded-md border border-current px-2 py-1 text-xs font-bold"
              aria-label="Uyarıyı kapat" onClick={()=>setSyncWarning(null)}>Kapat</button>}/>}
        </div>}

        <main className="tm-main flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeTab === 'games' && <GameHall invitation={invitation} />}
          {activeTab !== 'games' && (isLoading ? (
            <div className="space-y-6 motion-safe:animate-pulse">
              <div className="h-24 bg-white border border-slate-200 rounded-xl" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="h-72 bg-white border border-slate-200 rounded-xl" />
                <div className="h-72 bg-white border border-slate-200 rounded-xl" />
                <div className="h-72 bg-white border border-slate-200 rounded-xl" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <TournamentsOverview compact={STATIC_CLUB}
                  tournaments={tournaments}
                  activeTournamentId={activeTournament?.id ?? null}
                  onSelectTournament={(id, tab) => {
                    setActiveTournamentId(id);
                    setActiveTab(tab);
                  }}
                  onOpenCreate={() => {
                    setRosterPreset(null);
                    setIsCreateOpen(true);
                  }}
                  onCloneRoster={handleCloneRoster}
                  onDeleteTournament={handleDeleteTournament}
                />
              )}

              {activeTab === 'fixture' &&
                (activeTournament ? (
                  <FixtureView
                    tournament={activeTournament}
                    key={activeTournament.id}
                    onRecordResult={handleRecordResult}
                    onResetResult={handleResetResult}
                    onAdvanceSwissRound={handleAdvanceSwissRound}
                    onUpdateTournament={persistUpdate}
                    onDownloadFixture={()=>handleExportCsv(true)}
                    onExportCsv={()=>handleExportCsv()}
                    onPrint={handlePrint}
                  />
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                    <p className="text-sm text-slate-600">
                      Fikstür görüntülemek için önce bir turnuva seçin veya oluşturun.
                    </p>
                  </div>
                ))}

              {activeTab === 'standings' &&
                (activeTournament ? (
                  <StandingsView
                    tournament={activeTournament}
                    onExportCsv={()=>handleExportCsv()}
                    onPrint={handlePrint}
                  />
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                    <p className="text-sm text-slate-600">
                      Puan tablosu için önce bir turnuva seçin veya oluşturun.
                    </p>
                  </div>
                ))}

              {activeTab === 'archive' && <div className="grid min-w-0 gap-3">
                {STATIC_CLUB&&<PhysicalBackupPanel tournaments={tournaments}
                  onRestore={incoming=>replacePhysicalArchive(mergePhysicalBackup(tournaments,incoming))}
                  onClear={()=>replacePhysicalArchive([])}/>}
                <PlayerArchiveView
                  tournaments={tournaments}
                  onOpenTournament={(id) => {
                    setActiveTournamentId(id);
                    setActiveTab('standings');
                  }}
                />
              </div>}
            </>
          ))}
        </main>
      </div>

      <CreateTournamentModal
        compact={STATIC_CLUB}
        isOpen={isCreateOpen}
        initialPreset={rosterPreset}
        onClose={() => {
          setIsCreateOpen(false);
          setRosterPreset(null);
        }}
        onCreate={handleCreateTournament}
      />
    </div>
  );
}
