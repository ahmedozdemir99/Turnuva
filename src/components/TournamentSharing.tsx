import { useState } from 'react';
import { ArrowUpRight, Copy, Eye, ShieldCheck } from 'lucide-react';
import { GameNotice } from '../games/GameNotice';
import type { Tournament } from '../types/tournament';
import { createPublicTournament, encodePublicTournament, publicPlayerCode } from '../utils/publicTournamentView';

export function TournamentSharing({tournament}: {tournament: Tournament}){
  const [url,setUrl]=useState('');
  const [source,setSource]=useState<Tournament|null>(null);
  const [status,setStatus]=useState('');
  function prepare(){
    try{
      const token=encodePublicTournament(createPublicTournament(tournament));
      setUrl(new URL('/?turnuva=ogrenci#'+token,location.origin).href);
      setSource(tournament);
      setStatus('Öğrenci bağlantısı hazır. Yalnızca bu anın fikstür ve sonuçlarını gösterir.');
    }catch(e){setStatus(e instanceof Error?e.message:'Bağlantı hazırlanamadı.')}
  }
  const stale=!!url&&source!==tournament;
  return <details className="no-print mx-4 my-3 min-w-0 rounded-xl border border-indigo-200 bg-white text-slate-800 sm:mx-6">
    <summary className="cursor-pointer p-3 text-sm font-bold text-indigo-950">
      <Eye aria-hidden="true" className="mr-1 inline size-4"/> Öğrenci görünümünü paylaş
    </summary>
    <div className="grid min-w-0 gap-3 border-t border-indigo-100 p-3">
      <p className="text-sm">Öğrenci bağlantısı salt okunurdur; adlar, sınıflar ve kurum bilgisi paylaşılmaz. Sonuçlar değiştiğinde yeni bağlantı hazırlayıp tekrar paylaş.</p>
      <button className="brand-action inline-flex min-h-11 w-full sm:w-fit items-center justify-center rounded-lg px-4 py-2 text-sm font-bold" type="button" onClick={prepare}>
        {url?'Güncel öğrenci bağlantısı hazırla':'Öğrenci bağlantısı hazırla'}
      </button>
      {stale&&<GameNotice compact tone="warning" title="Turnuva değişti. Paylaşmak için güncel bağlantıyı hazırla."/>}
      {url&&!stale&&<div className="grid min-w-0 gap-2.5">
        <input aria-label="Öğrenci fikstür bağlantısı" className="min-h-11 w-full min-w-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm"
          readOnly value={url} onFocus={event=>event.target.select()}/>
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
          <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-indigo-200 px-4 py-2 text-sm font-bold"
            onClick={async()=>{try{await navigator.clipboard.writeText(url);setStatus('Bağlantı kopyalandı.')}catch{setStatus('Kopyalama izni yok. Yukarıdaki bağlantıyı seçip elle kopyala.')}}}>
            <Copy aria-hidden="true" size={16}/> Bağlantıyı kopyala
          </button>
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-indigo-200 px-4 py-2 text-sm font-bold">
            Öğrenci görünümünü aç <ArrowUpRight aria-hidden="true" size={16}/>
          </a>
        </div>
      </div>}
      <GameNotice compact tone="info" title={status||undefined}/>
      <details className="rounded-lg bg-indigo-50 p-2.5">
        <summary className="cursor-pointer text-sm font-bold"><ShieldCheck aria-hidden="true" className="mr-1 inline size-4"/> Oyuncu kodları · yalnızca bu cihazda</summary>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {tournament.players.map((p,i)=><li key={p.id} className="min-w-0 break-words"><strong>{publicPlayerCode(i+1)}</strong> · {p.name}</li>)}
        </ul>
      </details>
    </div>
  </details>;
}
