import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { primaryButton, secondaryButton } from '../games/BoardDesk';
import { classroomRequest } from './client';
import { gameNames, modeNames, outcomeNames, type ClassroomReport, type Student } from './protocol';

export function TeacherReport() {
  const [report, setReport] = useState<ClassroomReport | null>(null);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [created, setCreated] = useState<{ name: string; code: string } | null>(null);
  const [issue, setIssue] = useState('');
  const [creating, setCreating] = useState(false);
  const labels = useMemo(() => new Map(report?.students.map(student => [student.id, student.name])), [report]);
  const refresh = useCallback(async () => {
    try { setReport(await classroomRequest<ClassroomReport>('report')); setIssue(''); }
    catch (error) { setIssue(error instanceof Error ? error.message : 'Sonuçlar yüklenemedi.'); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function changeCode(id?: string) {
    setCreating(true);
    setCreated(null);
    try {
      const { student, code } = await classroomRequest<{ student: Student; code: string }>(id ? 'renew-code' : 'students', id ? { id } : { name });
      setCreated({ name: student.name, code: code.match(/.{4}/g)?.join('-') ?? code });
      if (!id) setName('');
      await refresh();
    } catch (error) { setIssue(error instanceof Error ? error.message : 'Öğrenci eklenemedi.'); }
    finally { setCreating(false); }
  }

  function addStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void changeCode();
  }

  return <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <div className="zekalig-banner space-y-2 p-5 sm:p-8">
      <h1 className="font-display text-3xl font-bold">Öğretmen paneli</h1>
      <p className="text-sm text-indigo-50">Öğrencilerin oyun salonunda kaydettiği sonuçları takip edin.</p>
    </div>
    <section className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4">
      <h2 className="font-display text-xl font-bold">Öğrenci kodu oluştur</h2>
      <form className="flex flex-wrap items-end gap-2" onSubmit={addStudent}>
        <label className="grid gap-1 text-sm font-semibold">Öğrenci adı veya rumuzu
          <input required maxLength={40} value={name} onChange={event => setName(event.target.value)} className="min-h-10 rounded-lg border border-indigo-200 px-3" />
        </label>
        <button className={primaryButton} disabled={creating}>Kod oluştur</button>
      </form>
      {created && <p className="rounded-lg bg-sky-50 p-3 text-sm" role="status">
        {created.name} için kod <strong className="font-mono">{created.code}</strong>. Bu kodu öğrenciye özel olarak iletin. Kod yalnızca burada gösterilir.
      </p>}
    </section>
    <section className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="grid gap-1 text-sm font-semibold">Öğrenci
          <select value={selected} onChange={event => setSelected(event.target.value)} className="min-h-10 rounded-lg border border-indigo-200 bg-white px-3">
            <option value="">Tüm öğrenciler</option>
            {report?.students.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          {selected && <button className={secondaryButton} type="button" disabled={creating}
            onClick={() => {
              if (window.confirm('Eski öğrenci kodu ve açık oturumları geçersiz olsun mu?')) void changeCode(selected);
            }}>Öğrenci kodunu yenile</button>}
          <button className={secondaryButton} type="button" onClick={() => void refresh()}>Sonuçları yenile</button>
        </div>
      </div>
      {issue && <p className="text-sm text-rose-800" role="alert">{issue}</p>}
      <h2 className="font-display text-xl font-bold">Oyun istatistikleri</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-120 text-left text-sm">
          <thead className="bg-indigo-50"><tr>{['Öğrenci', 'Oyun', 'Oyun modu', 'Sonuç', 'Adet'].map(title => <th key={title} scope="col" className="p-2">{title}</th>)}</tr></thead>
          <tbody>{report?.totals.filter(row => !selected || row.studentId === selected).map(row =>
            <tr key={`${row.studentId}-${row.game}-${row.mode}-${row.outcome}`} className="border-b border-indigo-100">
              <td className="p-2">{labels.get(row.studentId)}</td><td className="p-2">{gameNames[row.game]}</td>
              <td className="p-2">{modeNames[row.mode]}</td><td className="p-2">{outcomeNames[row.outcome]}</td><td className="p-2">{row.count}</td>
            </tr>)}</tbody>
        </table>
      </div>
      {report && !report.totals.some(row => !selected || selected === row.studentId) && <p className="text-sm text-slate-600">Henüz kaydedilmiş sonuç yok.</p>}
      <h2 className="font-display text-xl font-bold">Son 100 sınıf kaydı</h2>
      <ul className="divide-y divide-indigo-100 text-sm">
        {report?.latest.filter(row => !selected || row.studentId === selected).map(row => <li key={row.studentId + row.id} className="flex flex-wrap justify-between gap-1 py-2">
          <span>{labels.get(row.studentId)} · {gameNames[row.game]} · {outcomeNames[row.outcome]}</span>
          <time dateTime={new Date(row.at).toISOString()} className="text-slate-600">{new Date(row.at).toLocaleString('tr-TR')}</time>
        </li>)}
      </ul>
      <p className="text-xs text-slate-600">Oyun salonundaki kayıtlar alıştırma takibi içindir. Resmî turnuva sonuçlarını fikstür ekranından girin.</p>
    </section>
  </main>;
}
