import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { secondaryButton } from '../games/BoardDesk';
import { classroomRequest } from './client';
import { gameNames, modeNames, outcomeNames, type ClassroomReport, type RoomActivity } from './protocol';

const dateFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' });

function ActivityTime({ at }: { at: number }) {
  const date = new Date(at);
  return <time dateTime={date.toISOString()} className="text-slate-600">{dateFormat.format(date)}</time>;
}

function RoomRow({ room, names }: { room: RoomActivity; names: Map<string, string> }) {
  const players = room.studentIds.map((id, index) => id ? names.get(id) ?? 'Öğrenci' :
    index === 1 && !room.ready ? 'Oyuncu bekleniyor' : 'Misafir');
  const status = room.outcome === 'draw' ? 'Berabere bitti' :
    room.outcome !== null ? `${players[room.outcome]} kazandı` :
      room.expiresAt <= Date.now() ? 'Süresi doldu' : room.ready ? 'Oyun sürüyor' : 'Oyuncu bekliyor';

  return <li className="space-y-2 py-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-semibold text-indigo-950">{gameNames[room.game]} <span className="font-mono text-xs text-slate-600">{room.code}</span></span>
      <span className="rounded-lg bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-900">{status}</span>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-1 text-sm text-slate-700">
      <span className="break-words">{players[0]} · {players[1]}</span>
      <span>{room.moveCount} hamle · <ActivityTime at={room.updatedAt} /></span>
    </div>
  </li>;
}

export function TeacherReport() {
  const [report, setReport] = useState<ClassroomReport | null>(null);
  const [selected, setSelected] = useState('');
  const [issue, setIssue] = useState('');
  const pending = useRef(false);
  const filter = (studentId: string) => !selected || studentId === selected;
  const names = useMemo(() => new Map(report?.students.map(student => [student.id, student.name])), [report]);
  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    try { setReport(await classroomRequest<ClassroomReport>('report')); setIssue(''); }
    catch (error) { setIssue(error instanceof Error ? error.message : 'Sınıf verileri yüklenemedi.'); }
    finally { pending.current = false; }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 15_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const rooms = (report?.rooms ?? []).filter(room => !selected || room.studentIds.includes(selected));
  const liveRooms = rooms.filter(room => room.expiresAt > Date.now() && room.outcome === null);
  const totals = (report?.totals ?? []).filter(row => filter(row.studentId));
  const recent = (report?.latest ?? []).filter(row => filter(row.studentId));
  const students = (report?.students ?? []).filter(student => filter(student.id));
  const signins = students.flatMap(student => student.lastLoginAt ? [{ ...student, lastLoginAt: student.lastLoginAt }] : [])
    .sort((a, b) => b.lastLoginAt - a.lastLoginAt);

  return <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <div className="zekalig-banner space-y-2 p-5 sm:p-8">
      <h1 className="font-display text-3xl font-bold">Öğretmen paneli</h1>
      <p className="text-sm text-indigo-50">Öğrenci girişlerini, çevrimiçi odaları ve oyun sonuçlarını takip edin.</p>
    </div>
    <section className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-4" aria-label="Sınıf özeti">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="grid min-w-0 max-w-full gap-1 text-sm font-semibold">Öğrenci
          <select value={selected} onChange={event => setSelected(event.target.value)} className="min-h-10 min-w-0 rounded-lg border border-indigo-200 bg-white px-3">
            <option value="">Tüm öğrenciler</option>
            {report?.students.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}
          </select>
        </label>
        <button className={secondaryButton} type="button" onClick={() => void refresh()}>Paneli yenile</button>
      </div>
      {issue && <p className="text-sm text-rose-800" role="alert">{issue}</p>}
      {!report && !issue && <p className="text-sm text-slate-600" role="status">Sınıf verileri yükleniyor…</p>}
      {report && <dl className="grid grid-cols-3 gap-2">
        {[
          { label: 'Öğrenci', value: students.length },
          { label: 'Açık oda', value: liveRooms.length },
          { label: 'Oyun kaydı', value: totals.reduce((sum, row) => sum + row.count, 0) },
        ].map(item => <div key={item.label} className="rounded-lg bg-indigo-50 p-2 text-center sm:p-3">
          <dt className="text-xs font-semibold text-slate-700 sm:text-sm">{item.label}</dt>
          <dd className="text-xl font-bold text-indigo-950">{item.value}</dd>
        </div>)}
      </dl>}
    </section>
    {report && <>
      <section className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4">
        <h2 className="font-display text-xl font-bold">Çevrimiçi odalar</h2>
        {rooms.length ? <ul className="divide-y divide-indigo-100">
          {rooms.map(room => <RoomRow key={room.code} room={room} names={names} />)}
        </ul> : <p className="text-sm text-slate-600">Henüz oda hareketi kaydedilmedi.</p>}
      </section>
      <section className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4">
        <h2 className="font-display text-xl font-bold">Son öğrenci girişleri</h2>
        {signins.length ? <ul className="divide-y divide-indigo-100 text-sm">
          {signins.map(student => <li key={student.id} className="flex flex-wrap justify-between gap-2 py-2">
            <span className="font-semibold">{student.name}</span><ActivityTime at={student.lastLoginAt} />
          </li>)}
        </ul> : <p className="text-sm text-slate-600">Henüz öğrenci giriş zamanı kaydedilmedi.</p>}
      </section>
      <section className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-4">
        <h2 className="font-display text-xl font-bold">Oyun istatistikleri</h2>
        {totals.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-md text-left text-sm">
            <thead className="bg-indigo-50"><tr>{['Öğrenci', 'Oyun', 'Oyun modu', 'Sonuç', 'Adet'].map(title => <th key={title} scope="col" className="p-2">{title}</th>)}</tr></thead>
            <tbody>{totals.map(row =>
              <tr key={`${row.studentId}-${row.game}-${row.mode}-${row.outcome}`} className="border-b border-indigo-100">
                <td className="p-2">{names.get(row.studentId)}</td><td className="p-2">{gameNames[row.game]}</td>
                <td className="p-2">{modeNames[row.mode]}</td><td className="p-2">{outcomeNames[row.outcome]}</td><td className="p-2">{row.count}</td>
              </tr>)}</tbody>
          </table>
        </div> : <p className="text-sm text-slate-600">Henüz kaydedilmiş sonuç yok.</p>}
        {recent.length > 0 && <>
          <h2 className="font-display text-xl font-bold">Son oyun sonuçları</h2>
          <ul className="divide-y divide-indigo-100 text-sm">
            {recent.map(row => <li key={row.studentId + row.id} className="flex flex-wrap justify-between gap-1 py-2">
              <span>{names.get(row.studentId)} · {gameNames[row.game]} · {outcomeNames[row.outcome]}</span>
              <ActivityTime at={row.at} />
            </li>)}
          </ul>
        </>}
      </section>
    </>}
  </main>;
}
