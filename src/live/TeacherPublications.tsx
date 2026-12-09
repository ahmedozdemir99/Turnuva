import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Eye, EyeOff } from 'lucide-react';
import { boardTitles } from '../games/boardGames';
import { GameNotice } from '../games/GameNotice';
import { liveRequest, LiveRequestError } from './liveClient';
import { fixtureViewerHref, isTeacherPublication, type TeacherPublication } from './publicFixtures';

const date=new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'});
function errorText(value:unknown) {
  return value instanceof LiveRequestError?value.message:'Bağlantı kurulamadı. Tekrar dene.';
}

export function TeacherPublications(){
  const [rows,setRows]=useState<TeacherPublication[]|null>(null);
  const [pending,setPending]=useState<string>();
  const [confirm,setConfirm]=useState<string>();
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const control=new AbortController();
    liveRequest({kind:'publication-list'},control.signal).then(result=>{
      if(!control.signal.aborted)setRows(Array.isArray(result.publications)?result.publications.filter(isTeacherPublication):[]);
    }).catch(e=>{if(!control.signal.aborted)setError(errorText(e));});
    return ()=>control.abort();
  },[refresh]);
  async function change(row:TeacherPublication){
    if(pending||(!row.hidden&&confirm!==row.id))return;
    setPending(row.id);setError('');setMessage('');
    try{
      const saved=await liveRequest({kind:'publication-set',id:row.id,hidden:!row.hidden});
      setRows(current=>current?.map(item=>item.id===row.id?{...item,hidden:saved.hidden}:item)??[]);
      setConfirm(undefined);
      setMessage(saved.hidden?'Sonuçlar öğrenci listesinden ve izleyici bağlantısından kaldırıldı.':'Sonuçlar yeniden yayımlandı.');
    }catch(e){setError(errorText(e));}
    finally{setPending(undefined);}
  }
  return <div className="play-club">
    <main className="play-shell live-shell">
      <a href="/?turnuva=ogrenci" className="play-back"><ArrowLeft size={17} aria-hidden="true"/> Fikstür ve Sonuçlar’a dön</a>
      <section className="play-studio-intro">
        <span className="play-studio-icon"><CalendarDays size={24} aria-hidden="true"/></span>
        <div><p className="play-kicker">ÖĞRETMEN YÖNETİMİ</p><h1>Sonuç Yayınları</h1>
          <p>Tamamlanmış okul turnuvalarının öğrencilere açık yayınını yönet.</p></div>
      </section>
      <div className="live-stack">
        {message&&<GameNotice compact title={message} tone="success"/>}
        {error&&<GameNotice compact title={error} tone="warning" urgent actions={
          <button type="button" className="play-quiet" onClick={()=>{setError('');setRefresh(n=>n+1);}}>Listeyi yenile</button>
        }/>}
        <section className="play-studio-card live-card" aria-labelledby="publications-title">
          <h2 id="publications-title">Tamamlanmış Turnuvalar</h2>
          <p>Yayından kaldırırsan sonuç öğrenci listesinden ve herkese açık bağlantıdan gizlenir. Oyuncu kayıtları ve arşivler silinmez.</p>
          {!rows&&!error&&<p role="status">Sonuçlar yükleniyor…</p>}
          {rows?.length===0&&<p>Tamamlanmış okul turnuvası yok.</p>}
          {rows&&rows.length>0&&<ul className="publication-list">
            {rows.map(row=><li key={row.id} className="publication-item">
              <div>
                <strong>{boardTitles[row.game]} Turnuvası</strong>
                <p>{row.playerCount} oyuncu · {date.format(row.createdAt)}</p>
                <span className="publication-status" data-hidden={row.hidden}>{row.hidden?'Yayından kaldırıldı':'Yayında'}</span>
              </div>
              {confirm===row.id?<div className="publication-confirm">
                <p>Bu sonuç herkese açık listeden kaldırılsın mı?</p>
                <div className="live-actions">
                  <button type="button" className="play-quiet live-danger" disabled={!!pending} onClick={()=>void change(row)}>
                    {pending===row.id?'Kaldırılıyor…':'Kaldırmayı onayla'}
                  </button>
                  <button type="button" className="play-quiet" disabled={!!pending} onClick={()=>setConfirm(undefined)}>Vazgeç</button>
                </div>
              </div>:<div className="live-actions">
                {row.hidden?<button type="button" className="play-primary" disabled={!!pending} onClick={()=>void change(row)}>
                  <Eye size={15} aria-hidden="true"/> Yeniden yayımla
                </button>:<>
                  <a href={fixtureViewerHref(row.id)} className="play-quiet"><Eye size={15} aria-hidden="true"/> Sonucu gör</a>
                  <button type="button" className="play-quiet live-danger" disabled={!!pending} onClick={()=>setConfirm(row.id)}>
                    <EyeOff size={15} aria-hidden="true"/> Yayından kaldır
                  </button>
                </>}
              </div>}
            </li>)}
          </ul>}
        </section>
      </div>
    </main>
  </div>;
}
