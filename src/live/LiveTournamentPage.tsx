import { TeacherCompletedArchive } from './TeacherCompletedArchive';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Clipboard, Gamepad2, LockKeyhole, Play, Radio, Trash2, Trophy } from 'lucide-react';
import { useLiveMatchArchive } from './useLiveMatchArchive';
import { TeacherTournamentTools } from './TeacherTournamentTools';
import { TournamentProgress } from './TournamentProgress';
import { recordClubProgress } from '../games/clubProgress';
import { removeLiveArchive } from '../games/gameArchive';
import { rememberStudentFixture } from './publicFixtures';
import { GameNotice } from '../games/GameNotice';
import { BoardDesk } from '../games/BoardDesk';
import { boardTitles, isBoardGame, type Action, type BoardGame } from '../games/boardGames';
import { useChessPreferences } from '../games/chess/chessPreferences';
import { activeTournament, liveStandings, liveRequest, LiveRequestError, liveUrl, normalizeRoomCode, roomInviteUrl, seatLabel, type LiveView } from './liveClient';
import '../games/playClub.css';
import './liveTournament.css';

type CreateForm = {game:BoardGame; players:number};
const fallbackGames: BoardGame[]=Object.keys(boardTitles).filter(isBoardGame);
const statusLabels: Record<LiveView['status'],string>={waiting:'Oyuncular bekleniyor',active:'Oynanıyor',finished:'Tamamlandı',cancelled:'Kapatıldı'};

function readTarget() {
  const query=new URLSearchParams(location.search);
  const id=query.get('id') || '';
  const token=(new URLSearchParams(location.hash.slice(1))).get('token') || undefined;
  return {id,token};
}
const showError=(e:unknown)=>e instanceof Error && !(e instanceof TypeError)?e.message:'Bağlantı kesildi. Tekrar dene.';

type StudentIdentity={name:string;classroom:string};
function StudentFields({identity,onChange}:{identity:StudentIdentity;onChange:(value:StudentIdentity)=>void}){
  return <>
    <div className="live-fields">
      <label>Öğrenci adı<input required minLength={2} maxLength={40} value={identity.name}
        onChange={e=>onChange({...identity,name:e.target.value})} placeholder="Örn. Deniz" autoComplete="given-name"/></label>
      <label>Sınıf / şube<input required maxLength={12} value={identity.classroom}
        onChange={e=>onChange({...identity,classroom:e.target.value})} placeholder="Örn. 8-A" autoComplete="off" /></label>
    </div>
    <p className="live-privacy-note">Soyad gerekmez. Ad ve sınıf yalnızca oda yöneticisine ve fikstür açıldıktan sonra odadaki oyunculara görünür.</p>
  </>;
}

export function LiveTournamentPage({onTeacherRequired,teacherAuthorized=false}:{onTeacherRequired?:()=>void;teacherAuthorized?:boolean}){
  const [{id,token},setTarget]=useState(readTarget);
  const teacherEntry=teacherAuthorized;
  const [availability,setAvailability]=useState<boolean|null>(null);
  const [games,setGames]=useState<BoardGame[]>(fallbackGames);
  const [roomTitle,setRoomTitle]=useState('');
  const [savedManagement,setSavedManagement]=useState('');
  const [form,setForm]=useState<CreateForm>({game:'chess',players:4});
  const [identity,setIdentity]=useState<StudentIdentity>({name:'',classroom:''});
  const [code,setCode]=useState(()=>new URLSearchParams(location.search).get('katil')??'');
  const [view,setView]=useState<LiveView>();
  useLiveMatchArchive(view,token,teacherEntry);
  const [busy,setBusy]=useState(false);
  const busyRef=useRef(false);
  const operationVersion=useRef(0);
  const [error,setError]=useState('');
  const [connectionNote,setConnectionNote]=useState('');
  const [confirmCancel,setConfirmCancel]=useState(false);
  const [copied,setCopied]=useState('');
  const [uncopied,setUncopied]=useState('');
  const settings=useChessPreferences();

  useEffect(()=>{
    if(id)return;
    const a=new AbortController();
    liveRequest({kind:'availability'},a.signal).then(r=>{
      if(a.signal.aborted)return;
      setAvailability(r.enabled===true);
      const supported=r.games?.filter(isBoardGame);
      if(supported?.length){setGames(supported);setForm(p=>supported.includes(p.game)?p:{...p,game:supported[0]});}
    }).catch(e=>{if(!a.signal.aborted){setAvailability(false);setError(showError(e));}});
    return ()=>a.abort();
  },[id]);

  const terminal=Boolean(view&&(!view.teacherRoom&&(view.status==='cancelled'||view.status==='finished')));
  const role=view?.role;
  const playing=Boolean(view?.playing);
  useEffect(()=>{
    if(!id||terminal)return;
    const abort=new AbortController();
    let timer:number|undefined;
    let failures=0;
    let stopped=false;
    let polling=false;
    async function poll(){
      if(stopped||polling||abort.signal.aborted)return;
      if(document.hidden)return;
      if(busyRef.current){timer=window.setTimeout(()=>void poll(),600);return}
      polling=true;
      const version=operationVersion.current;
      try {
        const r=await liveRequest({kind:'read',id,token,manage:teacherEntry},abort.signal);
        if(abort.signal.aborted||busyRef.current||version!==operationVersion.current)return;
        if(r.view.role==='host'&&!r.view.teacherRoom)rememberStudentFixture(r.view.id);
        setView(current=>{
          const p=current?.playing, next=r.view.playing;
          if(p&&next&&p.id===next.id&&p.revision>next.revision)return current;
          if(current&&(current.status==='cancelled'||current.status==='finished'&&r.view.status!=='finished'||current.round>r.view.round))return current;
          return r.view;
        });
        setAvailability(true);
        setConnectionNote('');
        failures=0;
      }catch(e){
        if(abort.signal.aborted||version!==operationVersion.current)return;
        if(e instanceof LiveRequestError && [400,401,403,404,410,503].includes(e.status)){
          stopped=true;
          if(e.status===401&&onTeacherRequired){onTeacherRequired();return;}
          if([401,403,404,410].includes(e.status))setView(undefined);
          setError(showError(e));
        }else{
          failures++;
          setConnectionNote('Bağlantı kesildi. Yeniden deneniyor…');
        }
      }finally{
        polling=false;
        if(!stopped&&!document.hidden&&!abort.signal.aborted){
          const regular=role==='player'&&playing||role==='host'&&playing?1900:role==='host'||role==='player'?3000:6500;
          timer=window.setTimeout(()=>void poll(),Math.min(30000,regular*2**Math.min(failures,4)));
        }
      }
    }
    function visibility(){window.clearTimeout(timer);if(!document.hidden)void poll();}
    document.addEventListener('visibilitychange',visibility);
    void poll();
    return ()=>{abort.abort();window.clearTimeout(timer);document.removeEventListener('visibilitychange',visibility)};
  },[id,token,terminal,role,playing,onTeacherRequired,teacherEntry]);

  const run=useCallback(async (action:()=>Promise<void>)=>{
    if(busyRef.current)return;
    busyRef.current=true;
    operationVersion.current++;
    setBusy(true);setError('');setSavedManagement('');
    try{await action();setConnectionNote('');}catch(e){if(e instanceof LiveRequestError&&e.status===401){setView(undefined);onTeacherRequired?.();}setError(showError(e));}
    finally{operationVersion.current++;busyRef.current=false;setBusy(false)}
  },[onTeacherRequired]);
  function enter(r:{view:LiveView;token:string}){
    if(r.view.role==='host'&&!r.view.teacherRoom)rememberStudentFixture(r.view.id);
    history.replaceState(null,'',liveUrl(location.origin,r.view.id,r.token,r.view.teacherRoom&&r.view.role==='host'));
    setView(r.view);setTarget({id:r.view.id,token:r.token});
  }
  function create(event:FormEvent){
    event.preventDefault();
    if(availability===true)void run(async()=>enter(await liveRequest({kind:'create',game:form.game,players:form.players,...(teacherEntry?{mode:'teacher' as const,title:roomTitle}:identity)})));
  }
  function join(event:FormEvent){
    event.preventDefault();
    const invited=normalizeRoomCode(code);
    if(!/^\d{4}$/.test(invited)){setError('4 haneli davet kodunu gir.');return}
    void run(async()=>enter(await liveRequest({kind:'join-room',code:invited,...identity})));
  }
  function manage(kind:'start'|'cancel'|'prepare'|'reopen'|'reshuffle'){
    if(!id||(!token&&!teacherEntry))return;
    void run(async()=>{const r=await liveRequest({kind,id,token,manage:teacherEntry});setView(r.view);setConfirmCancel(false);if(kind==='reshuffle')setSavedManagement('Fikstür yeniden eşleştirildi.');});
  }
  function removePlayer(member:string){
    if(!id||(!token&&!teacherEntry)||!window.confirm('Bu oyuncu odadan çıkarılsın mı?'))return;
    void run(async()=>{const r=await liveRequest({kind:'remove-player',id,token,manage:teacherEntry,member});setView(r.view);});
  }
  function deleteTournament(){
    if(!view?.teacherRoom||view.role!=='host'||!teacherEntry)return;
    if(!window.confirm('Turnuva, fikstür ve tüm maç sonuçları kalıcı olarak silinecek. Bu işlem geri alınamaz. Silinsin mi?'))return;
    void run(async()=>{
      await liveRequest({kind:'delete-teacher-room',id,confirm:true});
      removeLiveArchive(id,view.matches.map(match=>match.id));
      setView(undefined);
      location.replace('/?turnuva=ogrenci&silindi=1');
    });
  }
  function play(move:Action){
    const match=view?.playing;
    if(!match||!token||match.side!==match.turn)return;
    void run(async()=>{
      const r=await liveRequest({kind:'move',id,token,matchId:match.id,revision:match.revision,move});
      setView(r.view);
    });
  }
  async function share(label:string,href:string){
    setUncopied('');
    try { await navigator.clipboard.writeText(href);setCopied(label+' kopyalandı.'); }
    catch {setCopied('Aşağıdakini seçip elle kopyalayabilirsin.');setUncopied(href);}
  }
  useEffect(()=>{
    const seat=view?.player;
    if(!view||seat===undefined||(view.role!=='host'&&view.role!=='player'))return;
    for(const match of view.matches){
      if(match.status!=='done'||match.winner===undefined||!match.players.includes(seat))continue;
      recordClubProgress({id:`live:${view.id}:${match.id}:${seat}`,game:view.game,mode:'online',
        outcome:match.winner===null?'draw':match.winner===seat?'win':'loss'},Boolean(match.teacherDecision));
    }
  },[view]);

  const bouts=view?.matches??[];
  const roundNumbers=[...new Set(bouts.map(m=>m.round))].sort((a,b)=>a-b);
  const currentRound=view?.round||roundNumbers[0];
  const roster=view?.roster??[];
  const seatName=(player:number)=>{const entry=roster.find(item=>item.player===player);return entry?.name&&entry.classroom?entry.name+' · '+entry.classroom:seatLabel(player);};
  const isHost=view?.role==='host';
  const isPlayer=view?.role==='player'||(isHost&&Boolean(view?.player));
  const inviteCode=view?.inviteCode;
  const teacherMode=Boolean(view?.teacherRoom||(!id&&teacherEntry));
  const ranked=liveStandings(view?.standings??[]);
  const podium=view?.status==='finished'?[1,2,3].map(place=>({place,entries:ranked.filter(line=>line.place===place)})).filter(group=>group.entries.length):[];
  const waitingForStart=view?.status==='waiting';
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src="/icons/turnuva-chess.svg?v=3" alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
      <div className="play-top-actions"><a className="play-quiet" href="/?turnuva=ogrenci"><ArrowLeft size={16} aria-hidden="true"/> Fikstür ve Sonuçlar</a></div>
    </div></header>
    <main className="play-shell live-shell">
      <section className="play-studio-intro">
        <span className="play-studio-icon"><Trophy size={25} aria-hidden="true"/></span>
        <div><p className="play-kicker"><Radio size={14} aria-hidden="true"/> {id?'CANLI TURNUVA':'OYUN ODALARI'}</p>
          <h1 className="live-teacher-subtitle">{view?(view.teacherTitle||boardTitles[view.game]+' Turnuvası') :'Oyun Odaları'}</h1>
          <p>{view?statusLabels[view.status]+(view.round?' · '+view.round+'. tur':'') :teacherMode?'Oyuncu olmadan fikstürü hazırla, maçları başlat ve sınıfın sonuçlarını takip et.':'Oda aç veya arkadaşının davet koduyla katıl.'}</p></div>
      </section>
      {!id && teacherEntry && <TeacherCompletedArchive />}
      {!id&&<div className={teacherMode?"live-teacher-form":"live-room-forms"}>
        <section className="play-studio-card live-card" aria-labelledby="live-create-heading">
          <h2 id="live-create-heading">{teacherMode?'Çevrimiçi turnuva oluştur':'Oda oluştur'}</h2>
          {availability===null?<p role="status">Sunucu kontrol ediliyor…</p>:availability?
          <form className="live-form" onSubmit={create}>
            <p>{teacherMode
              ? 'Oyunu ve kapasiteyi seç. Dört haneli kodu öğrencilerine ver; katılanlardan fikstür oluştur. Sen oyuncu listesine girmezsin.'
              : 'Bir oyun seç, odayı aç ve çıkan davet kodunu arkadaşlarınla paylaş. Odayı açan öğrenci de oynar.'}</p>
            {teacherMode&&<p>Öğrenciler ad ve sınıflarıyla katılır. Herkese açık izleyici sayfasında yalnızca oyuncu kodları görünür.</p>}
            <div className="live-fields">
              <label>Oyun<select value={form.game} onChange={e=>{if(isBoardGame(e.target.value))setForm(p=>({...p,game:e.target.value as BoardGame}))}}>
                {games.map(item=><option key={item} value={item}>{boardTitles[item]}</option>)}
              </select></label>
              <label>Oda kapasitesi<input type="number" min={2} max={16} required value={form.players||''} onChange={e=>setForm(p=>({...p,players:Number(e.target.value)}))}/></label>
            </div>
            {teacherMode?<label>Turnuva adı <small>(isteğe bağlı)</small>
              <input maxLength={60} placeholder="Örn. Aralık Satranç Kupası" value={roomTitle} onChange={e=>setRoomTitle(e.currentTarget.value)}/>
            </label>:<StudentFields identity={identity} onChange={setIdentity}/>}
            <button className="play-primary" type="submit" disabled={busy}><Play size={16} aria-hidden="true"/>{busy?'Hazırlanıyor…':teacherMode?'Turnuva oluştur':'Oda oluştur'}</button>
          </form>:<><p>{teacherMode?'Çevrimiçi turnuvalar şu anda hazır değil.':'Öğrenci odaları şu anda hazır değil.'}</p><a className="play-quiet" href="/">Oyunlara dön</a></>}
        </section>
        {!teacherMode&&<section className="play-studio-card live-card" aria-labelledby="live-join-heading">
          <h2 id="live-join-heading">Odaya katıl</h2>
          {availability===null?<p role="status">Sunucu kontrol ediliyor…</p>:availability?
          <form className="live-form" onSubmit={join}>
            <p>Öğretmeninin ya da arkadaşının paylaştığı 4 haneli davet kodunu yaz. Hesap açman gerekmez.</p>
            <label>Davet kodu<input type="text" value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/gu,'').slice(0,4))} autoComplete="off" inputMode="numeric" pattern="[0-9]{4}" spellCheck={false} maxLength={4} placeholder="Örn. 4827" required/></label>
            <StudentFields identity={identity} onChange={setIdentity}/>
            <button className="play-primary" type="submit" disabled={busy}>Odaya katıl</button>
          </form>:<><p>Oyun odaları şu anda hazır değil.</p><a className="play-quiet" href="/">Oyunlara dön</a></>}
        </section>}
      </div>}
      {id&&!view&&!error&&<p className="play-studio-card" role="status">Canlı turnuva açılıyor…</p>}
      {error&&<GameNotice tone="warning" urgent label="TURNUVA" title={error}/>}
      {connectionNote&&<GameNotice tone="warning" label="BAĞLANTI" title={connectionNote}/>}
      {view&&<div className="live-stack">
        {podium.length>0&&<section className="play-studio-card live-card live-podium" aria-labelledby="live-podium-title">
          <div className="live-eyebrow"><Trophy size={18} aria-hidden="true"/> TURNUVA TAMAMLANDI</div>
          <h2 id="live-podium-title">Turnuva Kürsüsü</h2>
          <ol>{podium.map(({place,entries})=><li key={place}>
            <strong>{place===1?(entries.length>1?'Ortak şampiyonlar':'Şampiyon · 1. sıra'):place===2?'2. sıra':'3. sıra'}</strong>
            <ul>{entries.map(line=><li key={line.player}><span>{seatName(line.player)}</span> <span>{line.points} puan</span></li>)}</ul>
          </li>)}</ol>
          {podium.some(group=>group.entries.length>1)&&<p>Eşit puan alan oyuncular aynı sırayı paylaşır.</p>}
        </section>}
        <section className="play-studio-card live-card" aria-label="Turnuva özeti">
          <div className="live-eyebrow">{isHost?<Trophy size={18} aria-hidden="true"/>:isPlayer?<Gamepad2 size={18} aria-hidden="true"/>:<LockKeyhole size={18} aria-hidden="true"/>}
            {isHost?(teacherMode?'Düzenleyici · Oyuncu değil':'Oda sahibi · '+seatLabel(view.player??1)):isPlayer?('Oyuncu · '+seatName(view.player??0)):'Salt okunur izleyici'}</div>
          <p>{view.playerCount}{view.status==='waiting' && view.capacity ? ' / '+view.capacity : ''} oyuncu · {statusLabels[view.status]}</p>
          {!isHost&&isPlayer&&waitingForStart&&<p>{teacherMode?'Öğretmenin turnuvayı başlatmasını bekle.':'Oda sahibinin maçı başlatmasını bekle.'}</p>}
          {isHost&&waitingForStart&&view.playerCount<2&&<p>{teacherMode?'Fikstürü oluşturmak için en az iki öğrenci katılmalı.':'Maçı başlatmak için bir arkadaşının daha katılması gerekiyor.'}</p>}
          {teacherMode&&waitingForStart&&view.prepared&&<p>Fikstür hazır ve katılım kapalı. Eşleşmeleri kontrol edip turnuvayı başlatabilirsin.</p>}
          {isHost&&roster.length>0&&<section className="play-studio-card live-card" aria-labelledby="roster-heading">
          <h2 id="roster-heading">Katılan öğrenciler</h2>
          {waitingForStart&&!view.prepared&&<p>Fikstürden önce listeyi kontrol et. Tanımadığın bir katılımcıyı çıkarabilirsin.</p>}
          <ol className="live-bouts">{roster.map(entry=><li key={entry.member??entry.player}>
            <span><strong>{seatName(entry.player)}</strong> <small>{seatLabel(entry.player)}</small></span>
            {waitingForStart&&!view.prepared&&entry.member&&entry.player!==view.player&&<button type="button" className="play-quiet" disabled={busy} aria-label={seatName(entry.player)+' oyuncusunu çıkar'} onClick={()=>removePlayer(entry.member!)}>Çıkar</button>}
          </li>)}</ol>
        </section>}
        {isPlayer&&view.status==='active'&&!view.playing&&<p>Şu anda oynayacağın bir maç yok. Yeni eşleşme burada açılır.</p>}
          {isHost&&<div className="live-actions">
            {waitingForStart&&teacherMode&&!view.prepared&&<button className="play-primary" type="button" disabled={busy||view.playerCount<2} onClick={()=>manage('prepare')}>Fikstürü oluştur</button>}
            {waitingForStart&&(!teacherMode||view.prepared)&&<button className="play-primary" type="button" disabled={busy||view.playerCount<2} onClick={()=>manage('start')}>{teacherMode||view.playerCount>2?'Turnuvayı başlat':'Maçı başlat'}</button>}
            {waitingForStart&&teacherMode&&!view.prepared&&view.joinUntil!==undefined&&view.joinUntil<=Date.now()&&
              <button className="play-quiet" type="button" disabled={busy} onClick={()=>manage('reopen')}>Davet süresini yenile</button>}
            {waitingForStart&&teacherMode&&view.prepared&&<button className="play-quiet" type="button" disabled={busy}
              onClick={()=>{if(window.confirm('Hazırlanmış eşleşmeler değişecek. Fikstür yeniden kurulsun mu?'))manage('reshuffle');}}>Fikstürü yeniden eşleştir</button>}
            {waitingForStart&&teacherMode&&view.prepared&&<button className="play-quiet" type="button" disabled={busy} onClick={()=>manage('reopen')}>Katılımı yeniden aç</button>}
            {activeTournament(view.status)&&!confirmCancel&&<button className="play-quiet" type="button" onClick={()=>setConfirmCancel(true)}>Odayı kapat</button>}
            {activeTournament(view.status)&&confirmCancel&&<>
              <button className="play-quiet live-danger" type="button" disabled={busy} onClick={()=>manage('cancel')}>Kapatmayı onayla</button>
              <button className="play-quiet" type="button" onClick={()=>setConfirmCancel(false)}>Vazgeç</button>
            </>}
          </div>}
        </section>
        {isHost&&teacherMode&&teacherEntry&&view.status!=='cancelled'&&<TeacherTournamentTools key={view.id} view={view} busy={busy} seatName={seatName}
          onSettings={value=>void run(async()=>{const r=await liveRequest({kind:'edit-teacher-room',id,token,manage:teacherEntry,...value});setView(r.view);setSavedManagement('Turnuva ayarları kaydedildi.');})}
          onLabel={value=>void run(async()=>{const r=await liveRequest({kind:'rename-player',id,token,manage:teacherEntry,...value});setView(r.view);setSavedManagement('Öğrenci bilgisi güncellendi.');})}
          onDecision={value=>void run(async()=>{const r=await liveRequest({kind:'set-result',id,token,manage:teacherEntry,...value});setView(r.view);setSavedManagement('Sonuç ve puan durumu güncellendi.');})}/>}
        {isHost&&teacherMode&&teacherEntry&&<div className="live-actions">
          <button className="play-quiet live-danger" type="button" disabled={busy} onClick={deleteTournament}><Trash2 size={16} aria-hidden="true"/> Turnuvayı kalıcı sil</button>
        </div>}
        {savedManagement&&<GameNotice compact tone="success" label="TURNUVA" title={savedManagement}/>}
        {isPlayer&&view.status==='active'&&view.playing&&<section className="play-studio-card live-card" aria-label="Canlı maç">
          <h2>Maç masası</h2>
          <LiveMatchDesk view={view} playing={view.playing} settings={settings} busy={busy||Boolean(connectionNote)} onMove={play}/>
        </section>}
        {isHost&&<section className="play-studio-card live-card" aria-labelledby="live-invites">
          <h2 id="live-invites">{teacherMode?'Öğrencileri davet et':'Arkadaşlarını davet et'}</h2>
          {inviteCode&&waitingForStart&&!view.prepared&&(()=>{
            const inviteExpired=view.joinUntil!==undefined&&view.joinUntil<=Date.now();
            return <>
              {inviteExpired?<GameNotice compact tone="warning" label="DAVET SÜRESİ"
                title="Davet kodunun süresi doldu."
                detail={teacherMode?'Yeni bir 30 dakikalık katılım süresi açmak için "Davet süresini yenile" düğmesini kullan.':'30 dakikalık katılım süresi dolduğu için yeni oyuncu katılamaz. Gerekirse yeni bir oda açabilirsin.'}/>:
              <p>{teacherMode?'Öğrenciler bu kodla Oyun Odaları bölümünden katılır. Kod 30 dakika geçerlidir ve fikstürü oluşturduğunda katılım kapanır.':'Oyuncular bu 4 haneli kodla odaya girer. Kod 30 dakika geçerlidir; maç başlatılınca yeni oyuncu katılamaz.'}</p>}
              <output className="live-invite-code" aria-label="Odanın davet kodu">{inviteCode}</output>
              {!inviteExpired&&<div className="live-actions">
                <button type="button" className="play-primary" onClick={()=>void share('Davet kodu',inviteCode)}><Clipboard size={16} aria-hidden="true"/> Davet kodunu kopyala</button>
                <button type="button" className="play-quiet" onClick={()=>void share('Katılma bağlantısı',roomInviteUrl(location.origin,inviteCode))}>Katılma bağlantısını kopyala</button>
              </div>}
            </>;
          })()}
          <div className="live-actions">
            <a className="play-quiet" href={liveUrl(location.origin,view.id)} target="_blank" rel="noopener">Salt okunur izleyici ekranını aç</a>
            {teacherMode&&token&&<button className="play-quiet" type="button" onClick={()=>void share('Özel yönetim bağlantısı',liveUrl(location.origin,view.id,token,true))}>Özel yönetim bağlantısını kopyala</button>}
          </div>
          {teacherMode&&<p>Özel yönetim bağlantısını öğrencilerle paylaşma. Davet kodu oyuncular içindir. İzleyici bağlantısı ad ve sınıf göstermez.</p>}
          {uncopied&&<label>Paylaşılacak bilgi<input readOnly aria-label="Paylaşılacak bilgi" value={uncopied} onFocus={e=>e.target.select()}/></label>}
          {copied&&<GameNotice compact tone={uncopied?'info':'success'} title={copied}/>}
        </section>}
        <section className="play-studio-card live-card" aria-labelledby="live-fixtures">
          <h2 id="live-fixtures">Fikstür ve sonuçlar</h2>
          {!roundNumbers.length&&<p>Fikstür turnuva başladığında görünür.</p>}
          {roundNumbers.map(round=><details key={round} open={round===currentRound}>
            <summary>{round}. Tur{round===view.round&&view.status==='active'?' · Oynanıyor':''}</summary>
            <ol className="live-bouts">{bouts.filter(m=>m.round===round).map((m,i)=><li key={m.id}>
              <span>Masa {i+1} · <strong>{seatName(m.players[0])} / {seatName(m.players[1])}</strong></span>
              <span>{m.status==='done'?(m.winner?seatName(m.winner)+' kazandı':'Berabere'):m.status==='active'?'Oynanıyor':'Bekliyor'}{m.teacherDecision&&<small>Öğretmen kararı</small>}</span>
            </li>)}</ol>
          </details>)}
        </section>
        {isHost&&teacherMode&&<TournamentProgress view={view} seatName={seatName}/>}
        <section className="play-studio-card live-card" aria-labelledby="live-table">
          <h2 id="live-table">Puan durumu ve sıralama</h2>
          <table className="live-table"><thead><tr><th scope="col">Sıra</th><th scope="col">Oyuncu</th><th scope="col">Maç</th><th scope="col">Puan</th></tr></thead>
            <tbody>{ranked.map(line=><tr key={line.player}><td>{line.place}</td><th scope="row">{seatName(line.player)}</th><td>{line.played}</td><td>{line.points}</td></tr>)}</tbody>
          </table>
        </section>
      </div>}
    </main>
  </div>;
}


function LiveMatchDesk({view,playing,settings,busy,onMove}:{
  view:LiveView; playing:NonNullable<LiveView['playing']>; settings:ReturnType<typeof useChessPreferences>;
  busy:boolean; onMove:(move:Action)=>void;
}) {
  return <BoardDesk key={playing.id} selectedGame={view.game} difficulty="easy" invitation="" onlineAllowed={false}
    chessSettings={settings} tournamentMatch={{id:playing.id,side:playing.side,moves:playing.moves,busy,onMove}}/>;
}
