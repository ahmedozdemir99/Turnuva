import { useRef, useState } from 'react';
import { Archive, Trash2 } from 'lucide-react';
import { boardTitles } from '../games/boardGames';
import { removeLiveArchive } from '../games/gameArchive';
import { liveRequest, liveStandings, seatLabel } from './liveClient';
import type { ArchivedTournamentCursor, ArchivedTournamentEntry } from './archivedTournament';

const dateLabel = new Intl.DateTimeFormat('tr-TR', {dateStyle:'medium',timeStyle:'short'});

export function TeacherCompletedArchive() {
  const [records,setRecords]=useState<ArchivedTournamentEntry[]>();
  const [cursor,setCursor]=useState<ArchivedTournamentCursor|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const active=useRef(false);
  function run(work:()=>Promise<void>) {
    if(active.current)return;
    active.current=true;
    setBusy(true);
    setError('');
    void work().catch(e=>setError(e instanceof Error ? e.message : 'Arşiv işlemi tamamlanamadı.'))
      .finally(()=>{active.current=false;setBusy(false);});
  }
  async function load(before?:ArchivedTournamentCursor) {
    const page=await liveRequest({kind:'teacher-archive-list',...(before&&{before})});
    setRecords(prev=>before?[...(prev??[]),...page.archives]:page.archives);
    setCursor(page.nextBefore);
  }
  return <section className="play-studio-card live-card" aria-labelledby="live-private-archive">
    <h2 id="live-private-archive"><Archive size={18} aria-hidden="true"/> Tamamlanan Turnuvalar</h2>
    <p>Öğretmen turnuvalarının fikstür ve sonuçları oda kapandıktan sonra da kalır. Öğrenciler burada adları yerine oyuncu numaralarıyla gösterilir.</p>
    {records===undefined&&<button type="button" className="play-quiet" disabled={busy} onClick={()=>run(()=>load())}>Öğretmen arşivini aç</button>}
    {records?.length===0&&<p>Henüz yeni sistemle arşivlenen turnuva yok.</p>}
    {records?.map(row=><details className="play-studio-card live-card" key={row.id}>
      <summary>{boardTitles[row.game]} · {dateLabel.format(row.finishedAt)} · {row.playerCount} oyuncu</summary>
      <h3>Fikstür ve sonuçlar</h3>
      <ul>{row.matches.map(match=><li key={match.id}>{match.round}. tur: {seatLabel(match.players[0])} / {seatLabel(match.players[1])} · {match.winner===null?'Berabere':seatLabel(match.winner)+' kazandı'}</li>)}</ul>
      <h3>Puan durumu</h3>
      <ul>{liveStandings(row.standings).map(line=><li key={line.player}>{line.place}. {seatLabel(line.player)} · {line.points} puan</li>)}</ul>
      <button type="button" className="play-quiet" disabled={busy} onClick={()=>{
        if(!window.confirm('Bu turnuva ve sonuçları kalıcı olarak silinsin mi?'))return;
        run(async()=>{
          await liveRequest({kind:'delete-teacher-room',id:row.id,confirm:true});
          removeLiveArchive(row.id,row.matches.map(m=>m.id));
          setRecords(prev=>prev?.filter(x=>x.id!==row.id));
        });
      }}><Trash2 size={16} aria-hidden="true"/> Turnuvayı arşivden sil</button>
    </details>)}
    {cursor&&<button type="button" className="play-quiet" disabled={busy} onClick={()=>run(()=>load(cursor))}>Daha eski turnuvaları göster</button>}
    {busy&&<p role="status">Arşiv hazırlanıyor…</p>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
