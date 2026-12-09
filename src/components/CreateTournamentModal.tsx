import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Shuffle, Trash2, Users, X } from 'lucide-react';
import { GAME_LIST, PUZZLE_GAME_IDS, SCHOOL_GAME_IDS } from '../constants/games';
import type {
  GameType,
  PlayerEntry,
  ScoringRule,
  Tournament,
  TournamentFormat,
} from '../types/tournament';
import {
  createEliminationBracket,
  createSwissRound,
  getDefaultScoring,
  suggestSwissRounds,
} from '../utils/tournamentEngine';
import { GameThumbnail } from './GameThumbnail';
import { sampleClassroom, sampleSchoolAndClass } from '../data/seedData';

export interface TournamentRosterPreset {
  schoolOrClass: string;
  players: { name: string; classroom: string }[];
}

interface CreateTournamentModalProps {
  isOpen: boolean;
  compact?:boolean;
  initialPreset?: TournamentRosterPreset | null;
  onClose: () => void;
  onCreate: (tournament: Tournament) => Promise<void>;
}

const SAMPLE_8_STUDENTS: { name: string; classroom: string }[] = [
  { name: 'Ada Karaca', classroom: sampleClassroom },
  { name: 'Bora Yıldırım', classroom: sampleClassroom },
  { name: 'Cemre Aydın', classroom: sampleClassroom },
  { name: 'Doruk Aktaş', classroom: sampleClassroom },
  { name: 'Eylül Şimşek', classroom: sampleClassroom },
  { name: 'Furkan Kaya', classroom: sampleClassroom },
  { name: 'Gökçe Demir', classroom: sampleClassroom },
  { name: 'Hakan Tunç', classroom: sampleClassroom },
];

const SAMPLE_10_STUDENTS: { name: string; classroom: string }[] = [
  ...SAMPLE_8_STUDENTS,
  { name: 'İpek Koçak', classroom: sampleClassroom },
  { name: 'Kuzey Özkan', classroom: sampleClassroom },
];

export function CreateTournamentModal({
  isOpen,
  compact=false,
  initialPreset,
  onClose,
  onCreate,
}: CreateTournamentModalProps) {
  const [title, setTitle] = useState('');
  const [schoolOrClass, setSchoolOrClass] = useState(sampleSchoolAndClass);
  const [gameCategory, setGameCategory] = useState<'all' | 'school' | 'puzzles'>('all');
  const [gameType, setGameType] = useState<GameType>('mangala');
  const [customGameName, setCustomGameName] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('swiss');
  const [scoring, setScoring] = useState<ScoringRule>(() => getDefaultScoring('mangala'));
  const [customRounds, setCustomRounds] = useState<number>(3);
  const [players, setPlayers] = useState<{ name: string; classroom: string }[]>([
    { name: '', classroom: '' },
    { name: '', classroom: '' },
  ]);
  const [newName, setNewName] = useState('');
  const [newClassroom, setNewClassroom] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [showBulkInput, setShowBulkInput] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialPreset && initialPreset.players.length > 0) {
      setSchoolOrClass(initialPreset.schoolOrClass);
      setPlayers(initialPreset.players.map((p) => ({ ...p })));
      setCustomRounds(suggestSwissRounds(initialPreset.players.length));
      setTitle('');
      setErrorMsg(null);
    }
  }, [isOpen, initialPreset]);

  const dialogRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    if(!isOpen||!compact)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const dialog=dialogRef.current;
    dialog?.focus();
    const keyboard=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current();return;}
      if(event.key!=='Tab'||!dialog)return;
      const items=Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select,textarea,summary'))
        .filter(el=>el.getClientRects().length>0);
      const first=items[0],last=items.at(-1);
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    };
    dialog?.addEventListener('keydown',keyboard);
    return ()=>{dialog?.removeEventListener('keydown',keyboard);document.body.style.overflow=previousOverflow;requestAnimationFrame(()=>previous?.focus());};
  },[compact,isOpen]);

  const validPlayers = useMemo(
    () => players.filter((p) => p.name.trim().length > 0),
    [players]
  );

  if (!isOpen) return null;

  const defaultClassroom = schoolOrClass.trim() === sampleSchoolAndClass ? sampleClassroom : schoolOrClass.trim();

  const handleSelectGame = (nextGame: GameType) => {
    setGameType(nextGame);
    setScoring(getDefaultScoring(nextGame));
  };

  const handleSelectFormat = (nextFormat: TournamentFormat) => {
    setFormat(nextFormat);
    if (nextFormat === 'elimination') {
      setScoring((prev) => ({ ...prev, allowDraw: false, draw: 0 }));
    } else {
      setScoring(getDefaultScoring(gameType));
    }
  };

  const handleAddSinglePlayer = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setPlayers((prev) => [
      ...prev.filter((p) => p.name.trim().length > 0),
      { name: trimmed, classroom: newClassroom.trim() },
    ]);
    setNewName('');
    setErrorMsg(null);
  };

  const handleApplyBulk = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsed = lines.map((line) => {
      const separator = line.search(/[-–|,;]/);
      if (separator !== -1) {
        return {
          name: line.slice(0, separator).trim(),
          classroom: line.slice(separator).replace(/^[-–|,;]+/, '').trim(),
        };
      }
      return { name: line, classroom: defaultClassroom };
    });

    setPlayers((prev) => [
      ...prev.filter((p) => p.name.trim().length > 0),
      ...parsed,
    ]);
    setBulkText('');
    setShowBulkInput(false);
    setErrorMsg(null);
  };

  const handleLoadSample = (sample: { name: string; classroom: string }[]) => {
    setPlayers(sample.map((s) => ({ ...s })));
    setSchoolOrClass(current => current.trim() ? current : sampleSchoolAndClass);
    setCustomRounds(suggestSwissRounds(sample.length));
    setErrorMsg(null);
  };

  const handleShufflePlayers = () => {
    const filled = players.filter((p) => p.name.trim().length > 0);
    for (let i = filled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [filled[i], filled[j]] = [filled[j], filled[i]];
    }
    setPlayers(filled);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPlayers = players
      .map((p) => ({ name: p.name.trim(), classroom: p.classroom.trim() }))
      .filter((p) => p.name.length > 0);

    if (!title.trim()) {
      setErrorMsg('Lütfen turnuva adını girin.');
      return;
    }
    if (cleanedPlayers.length < 2) {
      setErrorMsg('Turnuva başlatmak için en az 2 öğrenci eklemelisiniz.');
      return;
    }
    if (gameType === 'diger' && !customGameName.trim()) {
      setErrorMsg('Lütfen özel oyun adını yazın.');
      return;
    }

    const normalizedNames = cleanedPlayers.map((p) => p.name.toLocaleLowerCase('tr-TR'));
    const uniqueNames = new Set(normalizedNames);
    if (uniqueNames.size !== normalizedNames.length) {
      setErrorMsg('Aynı isimde birden fazla öğrenci görünüyor. Lütfen adları ayırt edici yazın.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const id = `trn-${Date.now()}`;
      const playerEntries: PlayerEntry[] = cleanedPlayers.map((p, idx) => ({
        id: `${id}-p${idx + 1}`,
        name: p.name,
        classroom: p.classroom || defaultClassroom || 'Genel',
        seed: idx + 1,
      }));

      const totalRounds =
        format === 'swiss'
          ? Math.max(1, Math.min(cleanedPlayers.length - 1, customRounds))
          : Math.ceil(Math.log2(Math.max(2, playerEntries.length)));

      const baseTournament: Tournament = {
        id,
        title: title.trim(),
        schoolOrClass: schoolOrClass.trim() || 'Okul Turnuvası',
        gameType,
        customGameName: gameType === 'diger' ? customGameName.trim() : undefined,
        format,
        status: 'active',
        totalRounds,
        currentRound: 1,
        scoring: format === 'elimination' ? { win: 1, draw: 0, loss: 0, allowDraw: false } : scoring,
        players: playerEntries,
        rounds: [],
        winnerId: null,
        podium: [],
        createdAt: new Date().toISOString(),
      };

      if (format === 'swiss') {
        baseTournament.rounds = [createSwissRound(baseTournament)];
      } else {
        baseTournament.rounds = createEliminationBracket(playerEntries);
        baseTournament.totalRounds = baseTournament.rounds.length;
      }

      await onCreate(baseTournament);
      onClose();
    } catch {
      setErrorMsg('Turnuva oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className={compact?"tm-create-overlay fixed inset-0 z-50":"fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-tournament-title"
    >
      <div className={compact?"tm-create-dialog":"bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"}>
        <div className="tm-dialog-heading flex items-center justify-between gap-2 px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 id="create-tournament-title" className="text-lg font-bold text-slate-900">
              {compact?'Yeni fiziksel turnuva':'Yeni Zeka Oyunları Turnuvası Oluştur'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {compact?'Oyunu seç, katılımcıları ekle.':'Oyun branşını, fikstür usulünü ve katılımcı listesini belirleyip hemen ilk turu başlatın.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={compact?"tm-create-form":"overflow-y-auto p-6"}>
          <div className={compact?"tm-form-body":"space-y-6"}>
          {/* 1. Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="create-event-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Turnuva Adı
              </label>
              <input
                type="text"
                id="create-event-name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Örn: ${sampleClassroom} Sınıfı Mangala Şampiyonası`}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="create-event-class" className="block text-sm font-medium text-slate-700 mb-1.5">
                Okul / Sınıf / Kulüp Bilgisi
              </label>
              <input
                type="text"
                id="create-event-class"
                value={schoolOrClass}
                onChange={(e) => setSchoolOrClass(e.target.value)}
                placeholder={`Örn: ${sampleSchoolAndClass}`}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>

          {/* 2. Game Selection */}
          <div>
            <h3 id="game-branch-title" className="mb-2 text-base font-semibold text-slate-900">
              Zekâ Oyunu Branşı
            </h3>
            {compact?<select aria-labelledby="game-branch-title" value={gameType} onChange={event=>handleSelectGame(event.target.value as GameType)} className="w-full rounded-lg border px-3 py-2 text-sm">
              {GAME_LIST.map(game=><option key={game.id} value={game.id}>{game.label}</option>)}
            </select>:<>
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Branş kategorisi">
              {([
                ['all', 'Tümü'], ['school', 'Okul oyunları'], ['puzzles', 'Bulmacalar'],
              ] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={gameCategory === id} onClick={() => setGameCategory(id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${gameCategory === id ? 'brand-action border-transparent' : 'border-slate-200 bg-white text-slate-700 hover:bg-sky-50'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="group" aria-labelledby="game-branch-title">
              {GAME_LIST.filter(({ id }) => gameCategory === 'all' || (gameCategory === 'school' ? SCHOOL_GAME_IDS : PUZZLE_GAME_IDS).includes(id)).map((g) => {
                const selected = gameType === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectGame(g.id)}
                    className={`text-left rounded-lg border overflow-hidden transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#781e48] ring-2 ring-[#781e48]/25 bg-rose-50'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <GameThumbnail gameType={g.id} decorative className="w-full aspect-[16/10]" />
                    <div className="p-2.5">
                      <div className="min-h-8 text-sm font-semibold leading-tight text-slate-900">
                        {g.label}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            </>}
            {gameType === 'diger' && (
              <div className="mt-3">
                <input
                  type="text"
                  value={customGameName}
                  onChange={(e) => setCustomGameName(e.target.value)}
                  placeholder="Oyun adını yazın (örn. Tangram, Reversi)"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}
          </div>

          {/* 3. Format & Rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Turnuva Sistemi
              </label>
              <div className="grid grid-cols-2 gap-2.5 items-stretch">
                <button
                  type="button"
                  aria-pressed={format==='swiss'}
                  onClick={() => handleSelectFormat('swiss')}
                  className={`flex h-full flex-col justify-start p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    format === 'swiss'
                      ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold">İsviçre Usulü</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Herkes elenmeden eşit tur oynar, Buchholz puanlı
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={format==='elimination'}
                  onClick={() => handleSelectFormat('elimination')}
                  className={`flex h-full flex-col justify-start p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    format === 'elimination'
                      ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold">Tek Eleme Usulü</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Klasik eleme ağacı, 3.lük maçı ve hızlı final
                  </div>
                </button>
              </div>
            </div>

            {format === 'swiss' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Toplam Tur Sayısı (Önerilen: {suggestSwissRounds(Math.max(4, validPlayers.length))})
                  </label>
                  <div className="tm-round-options flex items-center gap-2">
                    {[3, 4, 5, 6, 7].map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={customRounds===r}
                        onClick={() => setCustomRounds(r)}
                        className={`px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border transition-colors cursor-pointer ${
                          customRounds === r
                            ? 'border-blue-600 bg-blue-600 text-white font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {r}{compact?'':' Tur'}
                      </button>
                    ))}
                  </div>
                </div>

                <details open={!compact} className="tm-scoring">
                <summary>Puan ayarları</summary>
                <div className="tm-scoring-fields flex flex-wrap items-center gap-4 text-xs text-slate-700">
                  <label className="flex items-center gap-1.5">
                    <span>Galibiyet:</span>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="10"
                      value={scoring.win}
                      onChange={(e) =>
                        setScoring((s) => ({ ...s, win: Number(e.target.value) || 1 }))
                      }
                      className="w-16 px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scoring.allowDraw}
                      onChange={(e) =>
                        setScoring((s) => ({
                          ...s,
                          allowDraw: e.target.checked,
                          draw: e.target.checked ? (s.draw || 0.5) : 0,
                        }))
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Beraberlik:</span>
                  </label>
                  {scoring.allowDraw && (
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="5"
                      aria-label="Beraberlik puanı"
                      value={scoring.draw}
                      onChange={(e) =>
                        setScoring((s) => ({ ...s, draw: Number(e.target.value) || 0 }))
                      }
                      className="w-16 px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                    />
                  )}
                </div></details>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col justify-center">
                <div className="text-sm font-semibold text-slate-900">
                  Otomatik Eleme Ağacı ve BAY Desteği
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Katılımcı sayısı 2&apos;nin kuvveti değilse (örn. 6 veya 10 öğrenci), ilk turda üst sıralara otomatik BAY tanımlanır. 4 ve üzeri katılımda 3.lük maçı da otomatik açılır.
                </p>
              </div>
            )}
          </div>

          {/* 4. Participants */}
          <div className="pt-2 border-t border-slate-100">
            <div className="tm-participant-header flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 shrink-0 text-slate-600" />
                <span className="text-sm font-semibold text-slate-900">
                  Katılımcı Öğrenciler ({validPlayers.length})
                </span>
              </div>
              <div className="tm-participant-actions flex flex-wrap items-center gap-2">
                {!compact&&<>
                <button
                  type="button"
                  onClick={() => handleLoadSample(SAMPLE_8_STUDENTS)}
                  className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  8 Öğrenci Örneği
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSample(SAMPLE_10_STUDENTS)}
                  className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  10 Öğrenci (BAY&apos;lı)
                </button></>}
                <button
                  type="button"
                  onClick={() => setShowBulkInput((v) => !v)}
                  className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {showBulkInput ? 'Tekli giriş' : 'Toplu liste'}
                </button>
                {validPlayers.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleShufflePlayers}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5 shrink-0" />
                    <span>Kura Karıştır</span>
                  </button>
                )}
              </div>
            </div>

            {showBulkInput ? (
              <div className="space-y-2 mb-4">
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'Her satıra bir öğrenci yazın:\nAda Karaca - 8-A\nBora Yıldırım - 8-A'}
                  className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleApplyBulk}
                    className="inline-flex min-h-11 items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    Listeye Ekle
                  </button>
                </div>
              </div>
            ) : (
              <div className="tm-add-player flex flex-col sm:flex-row gap-2 mb-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSinglePlayer();
                    }
                  }}
                  aria-label="Öğrenci adı"
                  placeholder={compact?'Ad soyad':'Öğrenci Adı Soyadı'}
                  className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="text"
                  value={newClassroom}
                  onChange={(e) => setNewClassroom(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSinglePlayer();
                    }
                  }}
                  aria-label="Öğrenci sınıfı"
                  placeholder={compact?'Sınıf':`Sınıf (örn: ${sampleClassroom})`}
                  className="w-full sm:w-32 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddSinglePlayer}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ekle</span>
                </button>
              </div>
            )}

            {/* Editable player rows */}
            {players.length > 0 && (
              <div className="tm-roster border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {players.map((p, idx) => (
                  <div
                    key={idx}
                    className="tm-player-row flex items-center gap-2 px-3 py-2 text-sm bg-white"
                  >
                    <span className="w-7 text-xs font-mono tabular-nums text-slate-400">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPlayers((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                        );
                      }}
                      aria-label={`Öğrenci ${idx + 1} adı`}
                      placeholder={`Öğrenci ${idx + 1}`}
                      className="flex-1 px-2 py-1 text-sm border border-transparent hover:border-slate-200 focus:border-blue-600 rounded focus:outline-none"
                    />
                    <input
                      type="text"
                      value={p.classroom}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPlayers((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, classroom: val } : item
                          )
                        );
                      }}
                      aria-label={`Öğrenci ${idx + 1} sınıfı`}
                      placeholder="Sınıf"
                      className="w-24 px-2 py-1 text-xs border border-transparent hover:border-slate-200 focus:border-blue-600 rounded focus:outline-none text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPlayers((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                      aria-label="Öğrenciyi çıkar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          </div>
          {errorMsg && (
            <div role="alert" className="tm-form-error px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="tm-form-footer flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSubmitting ? 'Oluşturuluyor…' : compact?'Fikstürü oluştur':'Turnuvayı Başlat ve Fikstürü Kur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
