import { useState } from 'react';
import { Plus, UserCheck, UserMinus, X } from 'lucide-react';
import type { PlayerEntry, Tournament } from '../types/tournament';

interface TournamentSettingsModalProps {
  tournament: Tournament;
  onClose: () => void;
  onSave: (updated: Tournament) => Promise<void>;
}

export function TournamentSettingsModal({
  tournament,
  onClose,
  onSave,
}: TournamentSettingsModalProps) {
  const [title, setTitle] = useState(tournament.title);
  const [schoolOrClass, setSchoolOrClass] = useState(tournament.schoolOrClass);
  const [totalRounds, setTotalRounds] = useState(tournament.totalRounds);
  const [players, setPlayers] = useState<PlayerEntry[]>(tournament.players);
  const [withdrawnIds, setWithdrawnIds] = useState<string[]>(
    tournament.withdrawnPlayerIds ?? []
  );
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentClass, setNewStudentClass] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const minAllowedRounds = Math.max(1, tournament.rounds.length);
  const maxAllowedRounds = Math.max(minAllowedRounds, players.length - 1);

  const toggleWithdraw = (playerId: string) => {
    setWithdrawnIds((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId]
    );
  };

  const handleAddLatePlayer = () => {
    const trimmed = newStudentName.trim();
    if (!trimmed) return;
    const duplicate = players.some(
      (p) => p.name.trim().toLocaleLowerCase('tr-TR') === trimmed.toLocaleLowerCase('tr-TR')
    );
    if (duplicate) {
      setErrorMsg('Bu isimde bir öğrenci zaten turnuvada kayıtlı.');
      return;
    }
    const newEntry: PlayerEntry = {
      id: `${tournament.id}-late-${Date.now()}`,
      name: trimmed,
      classroom: newStudentClass.trim() || schoolOrClass.trim() || 'Genel',
      seed: players.length + 1,
    };
    setPlayers((prev) => [...prev, newEntry]);
    setNewStudentName('');
    setNewStudentClass('');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Turnuva adı boş bırakılamaz.');
      return;
    }
    setSaving(true);
    try {
      const updated: Tournament = {
        ...tournament,
        title: title.trim(),
        schoolOrClass: schoolOrClass.trim() || tournament.schoolOrClass,
        totalRounds:
          tournament.format === 'swiss'
            ? Math.max(minAllowedRounds, Math.min(maxAllowedRounds, totalRounds))
            : tournament.totalRounds,
        players,
        withdrawnPlayerIds: withdrawnIds,
      };
      await onSave(updated);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tournament-settings-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h3 id="tournament-settings-title" className="text-lg font-bold text-slate-900">
              Turnuva Ayarları ve Katılımcı Yönetimi
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Turnuva bilgilerini güncelleyin, geç katılan ekleyin veya ayrılan öğrenciyi pasife alın.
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Turnuva Adı
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Okul / Sınıf Bilgisi
              </label>
              <input
                type="text"
                value={schoolOrClass}
                onChange={(e) => setSchoolOrClass(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {tournament.format === 'swiss' && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Toplam Tur Sayısı
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Şu an {tournament.rounds.length} tur oluşturuldu (En az {minAllowedRounds} tur).
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTotalRounds((r) => Math.max(minAllowedRounds, r - 1))}
                  className="inline-flex size-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="w-10 text-center font-mono tabular-nums font-bold text-slate-900">
                  {totalRounds}
                </span>
                <button
                  type="button"
                  onClick={() => setTotalRounds((r) => Math.min(maxAllowedRounds, r + 1))}
                  className="inline-flex size-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {tournament.format === 'swiss' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="text-sm font-semibold text-slate-900">
                Katılımcı Durumu ve Geç Katılım ({players.length} Öğrenci)
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="Sonradan katılan öğrenci adı"
                  className="min-h-10 flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="text"
                  value={newStudentClass}
                  onChange={(e) => setNewStudentClass(e.target.value)}
                  placeholder="Sınıf (örn: 6-B)"
                  className="min-h-10 w-full sm:w-28 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddLatePlayer}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ekle</span>
                </button>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {players.map((p) => {
                  const isWithdrawn = withdrawnIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between px-3.5 py-2.5 text-sm ${
                        isWithdrawn ? 'bg-slate-50 text-slate-400' : 'bg-white text-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className={`font-medium ${isWithdrawn ? 'line-through' : ''}`}>
                          {p.name}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">{p.classroom}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWithdraw(p.id)}
                        className={`inline-flex min-h-9 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isWithdrawn
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'border-slate-200 bg-white text-slate-600 hover:text-red-700 hover:border-red-200'
                        }`}
                      >
                        {isWithdrawn ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Tekrar Aktifleştir</span>
                          </>
                        ) : (
                          <>
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>Çekildi Yap</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                Çekildi olarak işaretlenen öğrenciler sonraki turlarda eşleştirilmez, ancak geçmiş puanları ve rakiplerin Buchholz hesaplamaları korunur.
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
