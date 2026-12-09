import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, LockKeyhole, Trophy } from 'lucide-react';
import { GAMES } from '../constants/games';
import { decodePublicTournament, publicPlayerCode } from '../utils/publicTournamentView';

export function PublicTournamentPage(){
  const [snapshot,setSnapshot]=useState(()=>decodePublicTournament(location.hash));
  useEffect(()=>{
    const read=()=>setSnapshot(decodePublicTournament(location.hash));
    window.addEventListener('hashchange',read);
    return ()=>window.removeEventListener('hashchange',read);
  },[]);
  return <main className="min-h-dvh bg-[#211830] px-3 py-4 text-[#fff6e9] sm:px-6 sm:py-7">
    <div className="mx-auto grid w-full max-w-4xl gap-4">
      <a href="/" className="inline-flex w-fit items-center gap-2 rounded-lg py-2 text-sm font-bold text-[#efd091]">
        <ArrowLeft aria-hidden="true" size={17}/> Oyun Kulübü
      </a>
      <header className="rounded-2xl border border-[#8f75a1] bg-[#342448] p-4 sm:p-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#efd091]"><LockKeyhole aria-hidden="true" size={16}/> Salt okunur turnuva bilgileri</p>
        <h1 className="mt-1 text-3xl font-bold">{snapshot ? (snapshot.game==='diger'?'Oyun':GAMES[snapshot.game].label)+' Turnuvası':'Fikstür ve Sonuçlar'}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#e9dced]">{snapshot
          ? 'Öğretmeninin paylaştığı bu kopyada fikstürü, sonuçları ve puan tablosunu görebilirsin. Yeni sonuçlar için güncel bağlantıyı iste.'
          : 'Fikstürü, maç sonuçlarını ve puan durumunu görmek için düzenleyenin paylaştığı izleyici bağlantısını aç.'}</p>
        {!snapshot&&<a href="/?turnuva=canli" className="mt-3 inline-flex min-h-10 items-center rounded-lg border border-[#997eaa] px-3 text-sm font-bold text-[#efd091]">Davet kodun varsa Öğrenci Odalarına git</a>}
        {snapshot&&<p className="mt-2 text-sm text-[#efd091]">{snapshot.format==='swiss'?'İsviçre sistemi':'Eleme'} · {snapshot.playerCount} oyuncu · {snapshot.status==='active'?'Devam ediyor':'Tamamlandı'} · {new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(snapshot.date))}</p>}
      </header>
      {!snapshot&&location.hash&&<p role="status" className="rounded-xl bg-[#fff8ee] p-3 text-sm font-semibold text-[#542f24]">Bağlantı geçersiz ya da eksik. Öğretmeninden yeni bir bağlantı iste.</p>}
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
