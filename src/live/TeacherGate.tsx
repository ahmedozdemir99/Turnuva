import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { GameNotice } from '../games/GameNotice';
import { liveRequest } from './liveClient';
import '../games/playClub.css';
import './liveTournament.css';

const errorText=(e:unknown)=>e instanceof Error && !(e instanceof TypeError)?e.message:'Bağlantı kurulamadı. Tekrar dene.';

export function TeacherGate({children}:{children:ReactNode}) {
  const returnToFixtures=new URLSearchParams(location.search).get('giris')==='1';
  const [authorized,setAuthorized]=useState<boolean|null>(null);
  const [configured,setConfigured]=useState(true);
  const [canSetup,setCanSetup]=useState(false);
  const [code,setCode]=useState('');
  const [confirmCode,setConfirmCode]=useState('');
  const [busy,setBusy]=useState(false);
  const version=useRef(0);
  const checking=useRef(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    let check:AbortController|undefined;
    function refresh(){
      if(document.hidden||checking.current)return;
      const current=version.current;
      check?.abort();
      const probe=new AbortController();check=probe;
      liveRequest({kind:'teacher-session'},probe.signal).then(result=>{
        if(probe.signal.aborted||current!==version.current)return;
        setConfigured(result.configured!==false);
        setCanSetup(result.canSetup===true);
        setAuthorized(result.authorized===true);
      }).catch(e=>{
        if(probe.signal.aborted||current!==version.current)return;
        setError(errorText(e));
        setAuthorized(false);
      });
    }
    refresh();
    const timer=window.setInterval(refresh,60_000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{check?.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[]);
  async function login(event:FormEvent){
    event.preventDefault();
    checking.current=true;version.current++;
    setBusy(true);setError('');
    try{
      const result=await liveRequest({kind:'teacher-login',code});
      setCode('');
      setConfigured(true);
      setCanSetup(false);
      setAuthorized(result.authorized===true);
    }catch(e){setError(errorText(e));}
    finally{checking.current=false;setBusy(false);}
  }
  async function setup(event:FormEvent){
    event.preventDefault();
    if(code.length<10||code.length>64||/[\s:]/u.test(code)){
      setError('Şifre 10–64 karakter arasında olmalı; boşluk ve iki nokta (:) içermemeli.');
      return;
    }
    if(code!==confirmCode){
      setError('İki şifre alanı birbiriyle eşleşmiyor.');
      return;
    }
    checking.current=true;version.current++;
    setBusy(true);setError('');
    try{
      const result=await liveRequest({kind:'teacher-setup',code});
      setCode('');
      setConfirmCode('');
      setConfigured(true);
      setCanSetup(false);
      setAuthorized(result.authorized===true);
    }catch(e){setError(errorText(e));}
    finally{checking.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if(authorized&&returnToFixtures)location.replace('/?turnuva=ogrenci');
  },[authorized,returnToFixtures]);
  if(authorized)return returnToFixtures?<p role="status">Turnuvalar açılıyor…</p>:<>{children}</>;
  const needsSetup=!configured&&canSetup;
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src="/icons/turnuva-chess.svg?v=3" alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
    </div></header>
    <main className="play-shell live-shell">
      <section className="play-studio-card live-card teacher-login" aria-labelledby="teacher-login-title">
        <p className="play-kicker"><LockKeyhole size={16} aria-hidden="true"/> YETKİLİ ERİŞİM</p>
        <h1 id="teacher-login-title">{needsSetup?'Öğretmen Şifresi Belirle':'Öğretmen Girişi'}</h1>
        {authorized===null?<p role="status">Oturum kontrol ediliyor…</p>
          :needsSetup?<form className="live-form" onSubmit={setup}>
            <p>İlk kurulum için öğretmen yönetim şifresini belirle. Şifre sunucuda güvenli özet olarak saklanır ve yalnızca yetkili öğretmen girişinde kullanılır.</p>
            <label htmlFor="teacher-setup-code">Yeni öğretmen şifresi <small>(10–64 karakter, boşluksuz)</small></label>
            <input id="teacher-setup-code" type="password" value={code} onChange={e=>setCode(e.target.value)}
              autoComplete="new-password" autoCapitalize="none" spellCheck={false} required minLength={10} maxLength={64}/>
            <label htmlFor="teacher-setup-confirm">Şifreyi tekrar gir</label>
            <input id="teacher-setup-confirm" type="password" value={confirmCode} onChange={e=>setConfirmCode(e.target.value)}
              autoComplete="new-password" autoCapitalize="none" spellCheck={false} required minLength={10} maxLength={64}/>
            <button type="submit" className="play-primary" disabled={busy}>{busy?'Kaydediliyor…':'Şifreyi kaydet ve giriş yap'}</button>
            {error&&<GameNotice compact urgent tone="warning" title={error}/>}
          </form>
          :!configured?<div className="live-form">
            <GameNotice compact urgent tone="warning" title="Öğretmen şifresi sunucuda tanımlı değil."
              detail="Bu yayın ortamında öğretmen girişini açmak için sunucu ayarlarına TEACHER_PANEL_SECRET tanımlanmalıdır."/>
            {error&&<GameNotice compact urgent tone="warning" title={error}/>}
          </div>
          :<form className="live-form" onSubmit={login}>
            <p>Bu alan yalnızca yetkili öğretmenler içindir. 4 haneli öğrenci davet kodu burada çalışmaz.</p>
            <label htmlFor="teacher-code">Öğretmen şifresi</label>
            <input id="teacher-code" type="password" value={code} onChange={e=>setCode(e.target.value)}
              autoComplete="current-password" autoCapitalize="none" spellCheck={false} required minLength={10} maxLength={64}/>
            <button type="submit" className="play-primary" disabled={busy}>{busy?'Giriş yapılıyor…':'Giriş yap'}</button>
            {error&&<GameNotice compact urgent tone="warning" title={error}/>}
          </form>}
        <a className="play-quiet" href="/?turnuva=ogrenci"><ArrowLeft size={16} aria-hidden="true"/> Turnuvalara dön</a>
      </section>
    </main>
  </div>;
}
