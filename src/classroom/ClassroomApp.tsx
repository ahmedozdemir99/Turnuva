import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import TournamentApp from '../App';
import { InstallButton } from '../components/InstallButton';
import { GameHall } from '../games/GameHall';
import { primaryButton, secondaryButton } from '../games/BoardDesk';
import { classroomRequest, setAuthToken, useResultOutbox } from './client';
import { TeacherReport } from './TeacherReport';
import type { ClassroomSession } from './protocol';

type Status = {
  session: ClassroomSession;
  configured: boolean;
  needsSetup?: boolean;
  setupMessage?: string;
};

const teacherUrl = '?yonetim=1';
const tournamentsUrl = '?yonetim=turnuvalar';
const hallUrl = '?oyun=1';

function readViewFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return {
    teacher: params.has('yonetim'),
    tournaments: params.get('yonetim') === 'turnuvalar',
  };
}

function TeacherSetupForm({ onLogin }: { onLogin: (session: ClassroomSession) => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.trim() !== password || password.length < 8) {
      setIssue('Şifre başı ve sonu boşluksuz en az 8 karakter olmalıdır.');
      return;
    }
    if (password !== confirm) {
      setIssue('Girilen şifreler birbiriyle eşleşmiyor.');
      return;
    }
    setBusy(true);
    setIssue('');
    try {
      const { session } = await classroomRequest<Status>('teacher-setup', { password });
      setPassword('');
      setConfirm('');
      onLogin(session);
    } catch (error) {
      setIssue(error instanceof Error ? error.message : 'Öğretmen şifresi kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <p className="text-sm text-slate-600 leading-relaxed">
        Öğretmen paneline ilk kez giriş yapıyorsunuz. Paneli korumak için en az 8 karakterli bir yönetici şifresi belirleyin.
      </p>
      <label className="grid gap-1 text-sm font-semibold">
        Yeni öğretmen şifresi
        <input
          required
          minLength={8}
          maxLength={200}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          placeholder="En az 8 karakter"
          className="min-h-10 rounded-lg border border-indigo-200 bg-white px-3 text-base"
        />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Şifreyi doğrulayın
        <input
          required
          minLength={8}
          maxLength={200}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={event => setConfirm(event.target.value)}
          placeholder="Şifreyi tekrar yazın"
          className="min-h-10 rounded-lg border border-indigo-200 bg-white px-3 text-base"
        />
      </label>
      <button className={primaryButton} disabled={busy}>
        <KeyRound className="size-4" aria-hidden="true" />
        {busy ? 'Kaydediliyor...' : 'Şifreyi Belirle ve Giriş Yap'}
      </button>
      {issue && <p className="text-sm text-rose-800" role="alert">{issue}</p>}
    </form>
  );
}

function LoginForm({ teacher, onLogin }: { teacher: boolean; onLogin: (session: ClassroomSession) => void }) {
  const [value, setValue] = useState('');
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState(false);
  const label = teacher ? 'Öğretmen şifresi' : 'Öğrenci kodu';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setIssue('');
    try {
      const { session } = await classroomRequest<Status>(teacher ? 'teacher-login' : 'student-login',
        teacher ? { password: value } : { code: value });
      setValue('');
      onLogin(session);
    } catch (error) {
      setIssue(error instanceof Error ? error.message : 'Giriş yapılamadı.');
    } finally { setBusy(false); }
  }
  return <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
    <label className="grid flex-1 gap-1 text-sm font-semibold">
      {label}
      <input required type="password" autoComplete={teacher ? 'current-password' : 'off'}
        value={value} maxLength={200} onChange={event => setValue(event.target.value)}
        className="min-h-10 min-w-28 rounded-lg border border-indigo-200 bg-white px-3 text-base" />
    </label>
    <button className={primaryButton} disabled={busy}>Giriş yap</button>
    {issue && <p className="w-full text-sm text-rose-800" role="alert">{issue}</p>}
  </form>;
}

function StudentDirectLoginForm({ onLogin }: { onLogin: (session: ClassroomSession) => void }) {
  const [name, setName] = useState('');
  const [classroom, setClassroom] = useState('');
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setIssue('');
    try {
      const { session } = await classroomRequest<Status>('student-direct-login', {
        name: name.trim(),
        classroom: classroom.trim(),
      });
      setName('');
      setClassroom('');
      onLogin(session);
    } catch (error) {
      setIssue(error instanceof Error ? error.message : 'Giriş yapılamadı.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]" onSubmit={submit}>
      <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-800">
        Adın ve Soyadın
        <input
          required
          minLength={2}
          maxLength={40}
          value={name}
          onChange={event => setName(event.target.value)}
          placeholder="Örn: Zeynep Kaya"
          className="min-h-10 w-full min-w-0 rounded-lg border border-indigo-200 bg-white px-3 text-base font-normal"
        />
      </label>
      <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-800">
        Sınıf (isteğe bağlı)
        <input
          maxLength={15}
          value={classroom}
          onChange={event => setClassroom(event.target.value)}
          placeholder="Örn: 6-B"
          className="min-h-10 w-full min-w-0 rounded-lg border border-indigo-200 bg-white px-3 text-base font-normal"
        />
      </label>
      <button className={`${primaryButton} col-span-full justify-self-start`} disabled={busy}>
        {busy ? 'Giriliyor...' : 'Giriş yap'}
      </button>
      {issue && <p className="col-span-full text-sm text-rose-800" role="alert">{issue}</p>}
    </form>
  );
}

function StudentHall({ status, onLogin, onLogout }: {
  status: Status; onLogin: (session: ClassroomSession) => void; onLogout: () => void;
}) {
  const student = status.session?.role === 'student' ? status.session : null;
  const results = useResultOutbox(student?.id);
  const invitation = new URLSearchParams(location.search).get('room') ?? '';
  const [showCodeLogin, setShowCodeLogin] = useState(false);

  return <main className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    {student ? <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-white p-4" aria-label="Öğrenci oturumu">
      <div>
        <p className="font-bold text-indigo-950">{student.name}</p>
        <p className="text-sm text-slate-600">Oynadığın oyunların sonuçları otomatik olarak öğretmen paneline kaydedilir.</p>
      </div>
      <button type="button" className={secondaryButton} onClick={onLogout}>Çıkış yap</button>
    </section> : <section className="space-y-3 rounded-2xl border border-sky-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-indigo-950">Öğrenci Girişi</p>
          <p className="text-sm text-slate-600">Adını yazıp hemen giriş yapabilir, arkadaşlarınla oda koduyla çevrimiçi oynayabilirsin.</p>
        </div>
        {status.configured && !status.needsSetup && (
          <button type="button" className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer" onClick={() => setShowCodeLogin(v => !v)}>
            {showCodeLogin ? 'Ad soyad ile girişe dön' : 'Öğretmen kodum var'}
          </button>
        )}
      </div>
      {showCodeLogin ? <LoginForm teacher={false} onLogin={onLogin} /> : <StudentDirectLoginForm onLogin={onLogin} />}
    </section>}
    {results.message && <div className="flex flex-wrap items-center gap-3 rounded-lg bg-sky-50 p-3 text-sm">
      <p role="status">{results.message}</p>{results.hasPending && <button type="button" className={secondaryButton} onClick={() => void results.flush()}>Tekrar gönder</button>}
    </div>}
    <GameHall invitation={invitation} onResult={student ? results.report : undefined} />
  </main>;
}

export function ClassroomApp() {
  const [view, setView] = useState(readViewFromLocation);
  const { teacher, tournaments } = view;
  const [status, setStatus] = useState<Status | null>(null);
  const [issue, setIssue] = useState('');

  const navigate = (url: string) => {
    window.history.pushState({}, '', url);
    setView(readViewFromLocation());
  };

  useEffect(() => {
    const onPopState = () => setView(readViewFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const update = (session: ClassroomSession) =>
    setStatus(current => ({ configured: current?.configured ?? true, needsSetup: false, session }));

  useEffect(() => {
    let active = true;
    const refresh = () => { void classroomRequest<Status>('session').then(value => {
      if (active) { setStatus(value); setIssue(''); }
    }).catch(() => {
      if (active) {
        setStatus(teacher ? null : { session: null, configured: false });
        setIssue('Sınıf sunucusuna ulaşılamadı.');
      }
    }); };
    refresh();
    const interval = teacher ? window.setInterval(refresh, 60_000) : undefined;
    return () => { active = false; if (interval !== undefined) window.clearInterval(interval); };
  }, [teacher]);

  async function logout() {
    try {
      await classroomRequest('logout', {});
      setAuthToken(null);
      update(null);
      setIssue('');
    } catch {
      setIssue('Oturum kapatılamadı. Bağlantınızı kontrol edip tekrar deneyin.');
    }
  }

  return <div className="zekalig-shell min-h-screen text-slate-900">
    <header className={`zekalig-topbar flex flex-wrap items-center justify-between gap-3 border-b border-indigo-200 px-4 py-3 sm:px-6 ${tournaments && status?.session?.role === 'teacher' ? 'lg:pl-70' : ''}`}>
      <a
        href={hallUrl}
        onClick={event => { event.preventDefault(); navigate(hallUrl); }}
        className="inline-flex items-center gap-2 font-display text-xl font-bold text-indigo-950"
      >
        <img src="/icons/favicon-v2.png" width="34" height="34" alt="" className="rounded-lg" /> Yap Hamleni
      </a>
      <nav aria-label="Erişim menüsü" className="flex flex-wrap gap-2">
        <InstallButton />
        {teacher ? <>
          {status?.session?.role === 'teacher' && <>
            <a
              href={teacherUrl}
              onClick={event => { event.preventDefault(); navigate(teacherUrl); }}
              className={secondaryButton}
            >
              Öğrenci sonuçları
            </a>
            <a
              href={tournamentsUrl}
              onClick={event => { event.preventDefault(); navigate(tournamentsUrl); }}
              className={secondaryButton}
            >
              Turnuvalar ve fikstür
            </a>
            <button className={secondaryButton} type="button" onClick={() => void logout()}><LogOut aria-hidden="true" className="size-4" /><span className="sr-only">Öğretmen oturumunu kapat</span></button>
          </>}
          <a
            href={hallUrl}
            onClick={event => { event.preventDefault(); navigate(hallUrl); }}
            className={secondaryButton}
          >
            Oyun Salonu
          </a>
        </> : (
          <a
            href={teacherUrl}
            onClick={event => { event.preventDefault(); navigate(teacherUrl); }}
            className={secondaryButton}
          >
            Öğretmen girişi
          </a>
        )}
      </nav>
    </header>
    {issue && <p className="mx-auto max-w-6xl p-4 text-sm text-amber-900" role="alert">{issue}</p>}
    {teacher ? !status ? !issue && <p className="p-5" role="status">Oturum kontrol ediliyor…</p> :
      status.session?.role === 'teacher' ? tournaments ? <TournamentApp /> : <TeacherReport /> :
        <main className="mx-auto mt-8 max-w-lg space-y-4 rounded-2xl border border-indigo-200 bg-white p-5 sm:p-8">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-indigo-950"><ShieldCheck aria-hidden="true" /> Öğretmen paneli</h1>
          {status.needsSetup ? (
            <TeacherSetupForm onLogin={update} />
          ) : status.configured ? (
            <LoginForm teacher onLogin={update} />
          ) : (
            <p role="status" className="text-sm text-slate-700">{status.setupMessage ?? 'Öğretmen girişi için sunucuda yönetici şifresi tanımlanmalı.'}</p>
          )}
        </main> :
      <StudentHall key={status?.session?.role === 'student' ? status.session.id : 'guest'}
        status={status ?? { session: null, configured: false }} onLogin={update} onLogout={() => void logout()} />}
  </div>;
}
