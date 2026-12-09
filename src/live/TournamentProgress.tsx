import { useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import type { LiveView } from './liveClient';
import { resultLabels, studentTournamentProgress } from './tournamentProgress';
import './tournamentProgress.css';

const nf=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:1});
const choices=['win','draw','loss'] as const;

export function TournamentProgress({view,seatName}:{view:LiveView;seatName:(seat:number)=>string}) {
  const [selected,select]=useState<number>();
  const seats=view.standings.map(row=>row.player).sort((a,b)=>a-b);
  const student=selected!==undefined&&seats.includes(selected)?selected:seats[0];
  const {games,counts,total}=studentTournamentProgress(view.matches,student);
  const max=Math.max(1,Math.ceil(total));
  const points=[{round:0,total:0},...games];
  const maxRound=Math.max(1,games.at(-1)?.round??1);
  const x=(round:number)=>29+(round/maxRound)*252;
  const y=(value:number)=>121-(value/max)*99;
  const ticks=[...new Set([0,Math.round(max/2),max])];
  return <section className="play-studio-card live-card tournament-progress" aria-labelledby="tournament-progress-title">
    <div className="live-eyebrow"><ChartNoAxesCombined size={18} aria-hidden="true"/> ÖĞRETMEN PANELİ</div>
    <h2 id="tournament-progress-title">Öğrenci Gelişimi</h2>
    <p>Yalnızca bu turnuvadaki, sonucu kesinleşen maçlar kullanılır.</p>
    {student===undefined?<p>Öğrenciler katılınca burada listelenecek.</p>:<>
      <label className="tournament-progress-select">Öğrenci
        <select value={student} onChange={e=>select(Number(e.currentTarget.value))}>
          {seats.map(seat=><option key={seat} value={seat}>{seatName(seat)}</option>)}
        </select>
      </label>
      {!games.length?<p role="status">Bu öğrencinin henüz tamamlanan maçı yok.</p>:<>
        <div className="tournament-progress-totals"><strong>{nf.format(total)} puan</strong><span>{games.length} tamamlanan maç</span></div>
        <div className="tournament-progress-chart">
          <h3>Tura göre biriken puan</h3>
          <svg viewBox="0 0 305 150" role="img" aria-label={`${seatName(student)}: ${games.length} maç sonunda ${nf.format(total)} toplam puan.`}>
            {ticks.map(tick=><g key={tick}><line x1="29" x2="281" y1={y(tick)} y2={y(tick)} className="progress-grid"/>
              <text x="22" y={y(tick)+3} textAnchor="end">{nf.format(tick)}</text></g>)}
            <polyline className="progress-line" points={points.map(pt=>`${x(pt.round)},${y(pt.total)}`).join(' ')}/>
            {points.map(pt=><circle key={pt.round} className="progress-dot" cx={x(pt.round)} cy={y(pt.total)} r="3.6"/>)}
            <text x="29" y="141">Başlangıç</text><text x="281" y="141" textAnchor="end">{maxRound}. tur</text>
          </svg>
        </div>
        <div className="tournament-progress-chart">
          <h3>Maç sonucu dağılımı</h3>
          <ul className="tournament-progress-bars">
            {choices.map(kind=><li key={kind}><span>{resultLabels[kind]}</span>
              <span className="progress-track" aria-hidden="true"><span className={`progress-bar progress-${kind}`} style={{width:(counts[kind]/games.length)*100+'%'}}/></span>
              <strong>{counts[kind]}</strong></li>)}
          </ul>
        </div>
        <details><summary>Tur ayrıntıları</summary>
          <table className="live-table"><thead><tr><th scope="col">Tur</th><th scope="col">Sonuç</th><th scope="col">Toplam puan</th></tr></thead>
            <tbody>{games.map(game=><tr key={game.id}><th scope="row">{game.round}</th><td>{resultLabels[game.outcome]}</td><td>{nf.format(game.total)}</td></tr>)}</tbody>
          </table>
        </details>
      </>}
    </>}
  </section>;
}
