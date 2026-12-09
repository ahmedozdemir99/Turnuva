import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, LockKeyhole, LogOut } from 'lucide-react';
import { GameNotice } from '../games/GameNotice';
import { liveRequest } from './liveClient';
import '../games/playClub.css';
import './liveTournament.css';

export const onlineTeacherPath='/?turnuva=canli&kip=ogretmen';
export const localTeacherPath='/?turnuva=yonetim';
export const publicationTeacherPath='/?turnuva=yayin';
const errorText=(e:unknown)=>e instanceof Error && !(e instanceof TypeError)?e.message:'Bağlantı kurulamadı. Tekrar dene.';

export function TeacherGate({children}:{children:ReactNode}) {
  const [authorized,setAuthorized]=useState<boolean|null>(null);
  const [code,setCode]=useState('');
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
        if(!probe.signal.aborted&&current===version.current)setAuthorized(result.authorized===true);
      }).catch(()=>{
        if(!probe.signal.aborted&&current===version.current)setAuthorized(false);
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
      setAuthorized(result.authorized===true);
    }catch(e){setError(errorText(e));}
    finally{checking.current=false;setBusy(false);}
  }
  async function logout(){
    checking.current=true;version.current++;
    setBusy(true);setError('');
    try{await liveRequest({kind:'teacher-logout'});setAuthorized(false);location.replace('/');}
    catch(e){setError(errorText(e));}
    finally{checking.current=false;setBusy(false);}
  }
  if(authorized)return <>
    <nav className="teacher-session-bar" aria-label="Öğretmen menüsü">
      <a href={onlineTeacherPath}>Çevrimiçi Turnuva</a>
      <a href={localTeacherPath}>Yerel Turnuvalar</a>
      <a href={publicationTeacherPath} aria-current={new URLSearchParams(location.search).get('turnuva')==='yayin'?'page':undefined}>Sonuç Yayınları</a>
      <button type="button" onClick={()=>void logout()} disabled={busy}><LogOut size={16} aria-hidden="true"/> Çıkış yap</button>
      {error&&<GameNotice compact urgent tone="warning" title={error}/>}
    </nav>
    {children}
  </>;
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src="/icons/oyun-kulubu.svg" alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
    </div></header>
    <main className="play-shell live-shell">
      <section className="play-studio-card live-card teacher-login" aria-labelledby="teacher-login-title">
        <p className="play-kicker"><LockKeyhole size={16} aria-hidden="true"/> YETKİLİ ERİŞİM</p>
        <h1 id="teacher-login-title">Öğretmen Girişi</h1>
        {authorized===null?<p role="status">Oturum kontrol ediliyor…</p>:<form className="live-form" onSubmit={login}>
          <p>Bu alan yalnızca yetkili öğretmenler içindir. 4 haneli öğrenci davet kodu burada çalışmaz.</p>
          <label htmlFor="teacher-code">Öğretmen şifresi</label>
          <input id="teacher-code" type="password" value={code} onChange={e=>setCode(e.target.value)}
            autoComplete="current-password" autoCapitalize="none" spellCheck={false} required minLength={10} maxLength={64}/>
          <button type="submit" className="play-primary" disabled={busy}>{busy?'Giriş yapılıyor…':'Giriş yap'}</button>
          {error&&<GameNotice compact urgent tone="warning" title={error}/>}
        </form>}
        <a className="play-quiet" href="/?turnuva=canli"><ArrowLeft size={16} aria-hidden="true"/> Öğrenci odalarına dön</a>
      </section>
    </main>
  </div>;
}
