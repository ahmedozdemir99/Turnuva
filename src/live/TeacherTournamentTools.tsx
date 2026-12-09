import { useState, type FormEvent } from 'react';
import { ClipboardPenLine, Settings2, UsersRound } from 'lucide-react';
import { boardTitles, isBoardGame, type BoardGame } from '../games/boardGames';
import type { LiveView } from './liveClient';

type Match = LiveView['matches'][number];
type Settings = {title:string;game?:BoardGame;capacity?:number};
type Label = {member:string;name:string;classroom:string};
export type TeacherDecision = {matchId:string;winner:number|null;expectedStatus:'active'|'done';expectedDecision:number};

function TournamentSettings({view,busy,onSave}:{view:LiveView;busy:boolean;onSave:(value:Settings)=>void}) {
  const [title,setTitle]=useState(view.teacherTitle??'');
  const [game,setGame]=useState(view.game);
  const [capacity,setCapacity]=useState(view.capacity??16);
  const canEditFormat=view.status==='waiting'&&!view.prepared;
  return <form className="live-form" onSubmit={e=>{
    e.preventDefault();
    onSave({title,...(canEditFormat&&{game,capacity})});
  }}>
    <label>Turnuva adı <input value={title} maxLength={60} placeholder="Örn. Aralık Satranç Kupası"
      onChange={e=>setTitle(e.currentTarget.value)}/></label>
    <p>Bu ad yalnızca öğretmen panelinde görünür.</p>
    {canEditFormat?<div className="live-fields">
      <label>Turnuva oyunu<select value={game} onChange={e=>{if(isBoardGame(e.currentTarget.value))setGame(e.currentTarget.value);}}>
        {(Object.keys(boardTitles).filter(isBoardGame)).map(id=><option key={id} value={id}>{boardTitles[id]}</option>)}
      </select></label>
      <label>Oyuncu kapasitesi<input type="number" min={Math.max(2,view.playerCount)} max={16} required value={capacity||''}
        onChange={e=>setCapacity(Number(e.currentTarget.value))}/></label>
    </div>:<p>{view.status==='waiting'?'Oyun ve kapasiteyi değiştirmek için önce katılımı yeniden aç.':'Turnuva başladıktan sonra oyun ve kapasite değiştirilemez.'}</p>}
    <button className="play-primary" disabled={busy}>Ayarları kaydet</button>
  </form>;
}

function LabelEditor({entry,busy,onSave}:{entry:NonNullable<LiveView['roster']>[number];busy:boolean;onSave:(value:Label)=>void}) {
  const [name,setName]=useState(entry.name??'');
  const [classroom,setClassroom]=useState(entry.classroom??'');
  return <form className="live-form" onSubmit={e=>{e.preventDefault();if(entry.member)onSave({member:entry.member,name,classroom});}}>
    <div className="live-fields">
      <label>Öğrenci adı<input required minLength={2} maxLength={40} value={name} onChange={e=>setName(e.currentTarget.value)}/></label>
      <label>Sınıf / şube<input required maxLength={12} value={classroom} onChange={e=>setClassroom(e.currentTarget.value)}/></label>
    </div>
    <button className="play-primary" disabled={busy}>Öğrenci bilgisini kaydet</button>
  </form>;
}

function ResultEditor({match,busy,seatName,onSave}:{match:Match;busy:boolean;seatName:(player:number)=>string;onSave:(value:TeacherDecision)=>void}) {
  const [selection,setSelection]=useState(match.winner===null?'draw':String(match.winner??''));
  const [confirmed,setConfirmed]=useState(false);
  function submit(e:FormEvent){
    e.preventDefault();
    if(!selection||!confirmed||match.status==='pending')return;
    onSave({matchId:match.id,winner:selection==='draw'?null:Number(selection),expectedStatus:match.status,expectedDecision:match.teacherDecision??0});
    setConfirmed(false);
  }
  return <form className="live-form" onSubmit={submit}>
    <label>Maç sonucu<select value={selection} required onChange={e=>{setSelection(e.currentTarget.value);setConfirmed(false);}}>
      <option value="">Sonuç seç</option>
      {match.players.map(seat=><option key={seat} value={seat}>{seatName(seat)} kazandı</option>)}
      <option value="draw">Berabere</option>
    </select></label>
    <label className="live-teacher-confirm"><input type="checkbox" checked={confirmed}
      onChange={e=>setConfirmed(e.currentTarget.checked)}/>
      <span>{match.status==='active'?'Açık maçı bitirip bu sonucu kaydetmeyi onaylıyorum.':'Bu sonucu ve puan durumunu güncellemeyi onaylıyorum.'}</span></label>
    <button className="play-primary" disabled={busy||!selection||!confirmed}>Maç sonucunu kaydet</button>
  </form>;
}

export function TeacherTournamentTools({view,busy,seatName,onSettings,onLabel,onDecision}:{
  view:LiveView;busy:boolean;seatName:(player:number)=>string;onSettings:(value:Settings)=>void;
  onLabel:(value:Label)=>void;onDecision:(value:TeacherDecision)=>void;
}) {
  const [member,selectMember]=useState('');
  const [matchId,selectMatch]=useState('');
  const roster=view.roster?.filter(item=>item.member)??[];
  const entry=roster.find(item=>item.member===member);
  const matches=view.matches.filter(match=>match.status!=='pending').sort((a,b)=>
    Number(b.status==='active')-Number(a.status==='active')||b.round-a.round);
  const match=matches.find(item=>item.id===matchId);
  return <section className="play-studio-card live-card" aria-labelledby="live-management-title">
    <h2 id="live-management-title">Turnuvayı Yönet</h2>
    <details><summary><Settings2 size={15} aria-hidden="true"/> Turnuva ayarları</summary>
      <div className="live-tool-body">
        <TournamentSettings key={[view.id,view.teacherTitle,view.game,view.capacity,view.status,view.prepared].join(':')}
          view={view} busy={busy} onSave={onSettings}/>
      </div>
    </details>
    {roster.length>0&&<details><summary><UsersRound size={15} aria-hidden="true"/> Öğrenci bilgilerini düzelt</summary>
      <div className="live-tool-body">
        <label>Öğrenci seç<select value={member} onChange={e=>selectMember(e.currentTarget.value)}>
          <option value="">Öğrenci seç</option>
          {roster.map(item=><option key={item.member} value={item.member}>{seatName(item.player)}</option>)}
        </select></label>
        {entry&&<LabelEditor key={[entry.member,entry.name,entry.classroom].join(':')} entry={entry} busy={busy} onSave={onLabel}/>}
      </div>
    </details>}
    {matches.length>0&&<details><summary><ClipboardPenLine size={15} aria-hidden="true"/> Maç sonucunu gir veya düzelt</summary>
      <div className="live-tool-body">
        <p>Kaydedilen sonuç fikstürü, puan durumunu ve kürsüyü otomatik günceller. Bekleyen maçlara sonuç girilemez.</p>
        <label>Maç seç<select value={matchId} onChange={e=>selectMatch(e.currentTarget.value)}>
          <option value="">Maç seç</option>
          {matches.map(item=><option key={item.id} value={item.id}>{item.round}. tur · {seatName(item.players[0])} / {seatName(item.players[1])}</option>)}
        </select></label>
        {match&&<ResultEditor key={[match.id,match.status,match.teacherDecision,match.winner].join(':')}
          match={match} busy={busy} onSave={onDecision} seatName={seatName}/>}
      </div>
    </details>}
  </section>;
}
