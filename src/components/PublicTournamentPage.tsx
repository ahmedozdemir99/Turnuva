import { isAiStudioClub } from '../clubMode';
import { getAuthHeaders } from '../classroom/client';
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronRight, Gamepad2, LockKeyhole, LogOut, Plus, Printer, Trophy } from 'lucide-react';
import { GAMES } from '../constants/games';
import { decodePublicTournament, publicPlayerCode } from '../utils/publicTournamentView';
import { boardTitles } from '../games/boardGames';
import { fixtureViewerHref, isManagedFixture, isPublicFixture, PUBLIC_FIXTURE_LIMIT, STUDENT_FIXTURE_LIMIT, publicFixtureStatuses, readRememberedStudentFixtures, type ManagedFixture, type PublicFixture } from '../live/publicFixtures';

import { liveRequest } from '../live/liveClient';

const teacherLogin='/?turnuva=canli&kip=ogretmen&giris=1';
const teacherCreate='/?turnuva=canli&kip=ogretmen';
const teacherStatuses={...publicFixtureStatuses,waiting:'Katılım açık',cancelled:'Kapatıldı'};
type DirectoryState = {state:'loading'|'error'} | {state:'ready'; fixtures:PublicFixture[]; ownFixtures?:PublicFixture[]; managedFixtures?:ManagedFixture[]; onlineAvailable?:boolean};
const dateFormatter=new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'});

export function PublicFixtureDirectory({state, own=false}: {state:DirectoryState; own?:boolean}) {
  const headingId=own?'own-fixtures-title':'live-fixtures-title';
  const managing=!own&&state.state==='ready'&&state.managedFixtures!==undefined;
  const fixtures: (PublicFixture|ManagedFixture)[]=state.state==='ready'?(own?state.ownFixtures??[]:state.managedFixtures??state.fixtures):[];
  return <section aria-labelledby={headingId} className="min-w-0 space-y-3 rounded-2xl bg-[#fcf8ef] p-3 text-[#2d2240] sm:p-5">
    <h2 id={headingId} className="flex items-center gap-2 text-xl font-bold">
      <CalendarDays size={21} aria-hidden="true"/> {own?'Bu cihazdaki öğrenci turnuvaları':'Okul ve sınıf turnuvaları'}
    </h2>
    {state.state==='loading'&&<p className="text-sm" role="status">Turnuvalar yükleniyor…</p>}
    {state.state==='error'&&<p className="rounded-lg border border-[#d9afbf] bg-[#fff5f3] p-3 text-sm text-[#632c46]" role="status">Turnuvalar şu anda görüntülenemiyor. Biraz sonra sayfayı yenileyebilirsin.</p>}
    {state.state==='ready'&&(fixtures.length>0
      ? <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
        {fixtures.map(fixture=>{
          const time=dateFormatter.format(fixture.createdAt);
          const managed=isManagedFixture(fixture)?fixture:undefined;
          return <li key={fixture.id} className="min-w-0">
            <a href={fixtureViewerHref(fixture.id)+(managed?'&kip=ogretmen':'')}
              className="flex h-full min-h-16 items-center justify-between gap-2 rounded-xl border border-[#d6c6e0] bg-[#f4edf8] px-3 py-2.5 text-sm hover:bg-[#ece0f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#72518a]">
              <span className="grid min-w-0 gap-1">
                <strong className="break-words text-base">{managed?.title||boardTitles[fixture.game]+' Turnuvası'}</strong>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="rounded-full bg-[#e4d5ea] px-2 py-0.5 text-xs font-bold text-[#432955]">{teacherStatuses[fixture.status]}</span>
                  {managed?.hidden&&<span className="font-bold text-[#773451]">Yayında değil</span>}
                  <span>{fixture.playerCount} oyuncu · <time dateTime={new Date(fixture.createdAt).toISOString()}>{time}</time></span>
                </span>
              </span>
              {managed&&<span className="shrink-0 text-xs font-bold text-[#67487b]">Yönet</span>}
              <ChevronRight className="shrink-0 text-[#67487b]" size={18} aria-hidden="true"/>
            </a>
          </li>;
        })}
      </ul>
      : <p className="rounded-lg bg-[#f3edf6] p-3 text-sm" role="status">{own?'Bu tarayıcıda başlattığın öğrenci turnuvaları burada görünür.':managing?'Henüz okul turnuvası oluşturulmadı.':'Henüz yayında bir öğretmen turnuvası yok. Öğretmenin fikstürü hazırladığında burada görünür.'}</p>)}
  </section>;
}


export function PublicTournamentPage(){
  const [directory,setDirectory]=useState<DirectoryState>({state:'loading'});
  const [logoutError,setLogoutError]=useState(false);
  const [logoutBusy,setLogoutBusy]=useState(false);
  const teacher=directory.state==='ready'&&directory.managedFixtures!==undefined;
  const online=directory.state!=='ready'||directory.onlineAvailable!==false;
  const deleted=new URLSearchParams(location.search??'').get('silindi')==='1';
  async function logout(){
    setLogoutBusy(true);setLogoutError(false);
    try{await liveRequest({kind:'teacher-logout'});location.replace('/?turnuva=ogrenci');}
    catch{setLogoutError(true);setLogoutBusy(false);}
  }
  const [snapshot,setSnapshot]=useState(()=>decodePublicTournament(location.hash));
  useEffect(()=>{
    const read=()=>setSnapshot(decodePublicTournament(location.hash));
    window.addEventListener('hashchange',read);
    return ()=>window.removeEventListener('hashchange',read);
  },[]);
  useEffect(()=>{
    if(snapshot)return;
    const controller=new AbortController();
    let busy=false;
    async function refresh(){
      if(busy||document.hidden||controller.signal.aborted)return;
      busy=true;
      try{
        const ownIds=readRememberedStudentFixtures();
        const response=await fetch('/api/live-tournament',{method:'POST',headers:{'Content-Type':'application/json',...(isAiStudioClub&&getAuthHeaders())},
          credentials:'same-origin',cache:'no-store',body:JSON.stringify({kind:'public-fixtures',...(ownIds.length>0&&{ownIds})}),signal:controller.signal});
        if(!response.ok)throw new Error('Public fixtures unavailable');
        const packet=await response.json();
        if(!Array.isArray(packet.fixtures))throw new TypeError('Invalid public fixture response');
        if(!controller.signal.aborted)setDirectory({state:'ready',fixtures:packet.fixtures.slice(0,PUBLIC_FIXTURE_LIMIT).filter(isPublicFixture),
          onlineAvailable:packet.onlineAvailable!==false,
          ...(Array.isArray(packet.managedFixtures)&&{managedFixtures:packet.managedFixtures.slice(0,96).filter(isManagedFixture)}),
          ownFixtures:Array.isArray(packet.ownFixtures)?packet.ownFixtures.slice(0,STUDENT_FIXTURE_LIMIT).filter(isPublicFixture).filter((fixture:PublicFixture)=>ownIds.includes(fixture.id)):[],
        });
      }catch{
        if(!controller.signal.aborted)setDirectory({state:'error'});
      }finally{busy=false;}
    }
    void refresh();
    const timer=window.setInterval(()=>void refresh(),30_000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[snapshot]);
  return <main className="min-h-dvh bg-[#211830] px-3 py-4 text-[#fff6e9] sm:px-6 sm:py-7">
    <div className="mx-auto grid w-full max-w-4xl gap-4">
      <a href="/" className="inline-flex w-fit items-center gap-2 rounded-lg py-2 text-sm font-bold text-[#efd091]">
        <ArrowLeft aria-hidden="true" size={17}/> Oyun Kulübü
      </a>
      <header className="rounded-2xl border border-[#8f75a1] bg-[#342448] p-4 sm:p-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#efd091]"><LockKeyhole aria-hidden="true" size={16}/> {snapshot||!teacher?'Salt okunur turnuva bilgileri':'Öğretmen oturumu açık'}</p>
        <h1 className="mt-1 text-3xl font-bold">{snapshot ? (snapshot.game==='diger'?'Oyun':GAMES[snapshot.game].label)+' Turnuvası':'Fikstür ve Sonuçlar'}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#e9dced]">{snapshot
          ? 'Öğretmeninin paylaştığı bu kopyada fikstürü, sonuçları ve puan tablosunu görebilirsin. Yeni sonuçlar için güncel bağlantıyı iste.'
          : teacher?'Turnuva oluştur veya listeden bir turnuva seçip fikstürü ve sonuçları yönet.':'Bir turnuva seçip fikstürü, maç sonuçlarını ve puan durumunu izle. İzlemek için kod veya şifre gerekmez.'}</p>
        {!snapshot&&<div className="mt-4 grid grid-cols-2 gap-2">
          {teacher&&<>
            {online&&<a href={teacherCreate} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#efd091] px-1.5 text-center text-xs font-bold text-[#342448] sm:text-sm"><Plus className="shrink-0" size={16} aria-hidden="true"/> Çevrimiçi turnuva</a>}
            <a href="/?turnuva=yonetim" className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#efd091] px-1.5 text-center text-xs font-bold text-[#342448] sm:text-sm"><Printer className="shrink-0" size={16} aria-hidden="true"/> Fiziksel turnuva</a>
          </>}
          {online&&<a href="/?turnuva=canli" className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#997eaa] px-1.5 text-center text-xs font-bold text-[#efd091] sm:text-sm"><Gamepad2 className="shrink-0" size={16} aria-hidden="true"/> Oyun Odaları</a>}
          {teacher
            ?<button type="button" aria-label="Öğretmen oturumunu kapat" disabled={logoutBusy} onClick={()=>void logout()} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#997eaa] px-1.5 text-center text-xs font-bold text-[#efd091] sm:text-sm"><LogOut className="shrink-0" size={16} aria-hidden="true"/> Oturumu kapat</button>
            :<a href={teacherLogin} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#997eaa] px-1.5 text-center text-xs font-bold text-[#efd091] sm:text-sm"><LockKeyhole className="shrink-0" size={16} aria-hidden="true"/> Öğretmen Girişi</a>}
        </div>}
        {!snapshot&&!online&&<p className="mt-3 text-sm text-[#ead6ed]">Çevrimiçi turnuvalar bu yayında henüz bağlı değil.</p>}
        {!snapshot&&isAiStudioClub&&teacher&&<a href="/?yonetim=turnuvalar" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-[#efd091] underline">Önceki sınıf kayıtları</a>}
        {logoutError&&<p className="mt-2" role="alert">Çıkış yapılamadı. Tekrar dene.</p>}
        {snapshot&&<p className="mt-2 text-sm text-[#efd091]">{snapshot.format==='swiss'?'İsviçre sistemi':'Eleme'} · {snapshot.playerCount} oyuncu · {snapshot.status==='active'?'Devam ediyor':'Tamamlandı'} · {new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(snapshot.date))}</p>}
      </header>
      {!snapshot&&location.hash&&<p role="status" className="rounded-xl bg-[#fff8ee] p-3 text-sm font-semibold text-[#542f24]">Bağlantı geçersiz ya da eksik. Öğretmeninden yeni bir bağlantı iste.</p>}
      {!snapshot&&<>
        {deleted&&<p role="status" className="rounded-xl bg-[#f5e5ae] p-3 font-semibold text-[#342448]">Turnuva, fikstür ve sonuçlar kalıcı olarak silindi.</p>}
        <PublicFixtureDirectory state={directory}/>
        <PublicFixtureDirectory state={directory} own/>
      </>}
      {snapshot&&<>
        <section aria-labelledby="student-matches" className="grid min-w-0 gap-3 rounded-2xl bg-[#fcf8ef] p-3 text-[#2d2240] sm:p-5">
          <h2 id="student-matches" className="flex items-center gap-2 text-xl font-bold"><CalendarDays aria-hidden="true" size={21}/> Fikstür ve sonuçlar</h2>
          {!snapshot.rounds.length&&<p className="text-sm">Fikstür henüz oluşmadı.</p>}
          {snapshot.rounds.map(([round,matches],index)=><details key={round} open={index===snapshot.rounds.length-1} className="rounded-xl border border-[#e1d7e9] bg-white">
            <summary className="cursor-pointer px-3 py-2.5 font-bold">{round}. tur · {matches.length} maç</summary>
            <ol className="grid gap-2 border-t border-[#e1d7e9] p-2.5">
              {matches.map(([board,first,second,result,s1,s2])=><li key={board} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[#f3edf6] px-2.5 py-2 text-sm">
                <span className="text-[#645673]">Masa {board}</span>
                <strong>{publicPlayerCode(first)} <span className="font-normal text-[#645673]">/</span> {publicPlayerCode(second)}</strong>
                <span className="font-semibold text-[#4c365f]">{result==='pending'?'Bekliyor':result==='draw'?'Berabere':result==='bye'?'Bay geçti':result==='first'?publicPlayerCode(first)+' kazandı':result==='second'?publicPlayerCode(second)+' kazandı':'Tamamlandı'}{s1!==undefined&&s2!==undefined?' · '+s1+'–'+s2:''}</span>
              </li>)}
            </ol>
          </details>)}
        </section>
        <section aria-labelledby="student-standings" className="grid min-w-0 gap-3 rounded-2xl bg-[#fcf8ef] p-3 text-[#2d2240] sm:p-5">
          <h2 id="student-standings" className="flex items-center gap-2 text-xl font-bold"><Trophy aria-hidden="true" size={21}/> Puan durumu</h2>
          <table className="w-full table-fixed text-left text-xs sm:text-sm">
            <thead className="bg-[#ece2f1]"><tr><th scope="col" className="w-9 p-1.5">Sıra</th><th scope="col" className="p-1.5">Oyuncu</th><th scope="col" className="p-1.5">Maç</th><th scope="col" className="p-1.5">Galip</th><th scope="col" className="p-1.5">Puan</th></tr></thead>
            <tbody>{snapshot.standings.map(([rank,player,played,wins,,,points])=><tr key={player} className="border-t border-[#e1d7e9]">
              <td className="p-1.5">{rank}</td><th scope="row" className="p-1.5 font-bold">{publicPlayerCode(player)}</th><td className="p-1.5">{played}</td><td className="p-1.5">{wins}</td><td className="break-words p-1.5 font-bold">{points}</td>
            </tr>)}</tbody>
          </table>
        </section>
      </>}
    </div>
  </main>;
}
