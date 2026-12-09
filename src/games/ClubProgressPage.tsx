import { useEffect, useState } from 'react';
import { ArrowLeft, Award, BarChart3, Check, Compass, Flame, Gamepad2, LockKeyhole, Puzzle, Swords, Trophy } from 'lucide-react';
import { clubBadges, clubProgressChanged, clubProgressKey, readClubProgress, summarizeClubProgress, weeklyClubProgress } from './clubProgress';
import './playClub.css';
import './clubProgress.css';

const icons={first:Award,wins:Trophy,solver:Puzzle,variety:Compass,habit:Flame};
const dateLabel=new Intl.DateTimeFormat('tr-TR',{weekday:'short'});
const dateLong=new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',weekday:'long'});

export function ClubProgressPage() {
  const [entries,setEntries]=useState(readClubProgress);
  useEffect(()=>{
    const refresh=()=>setEntries(readClubProgress());
    const sync=(event:StorageEvent)=>{if(event.key===clubProgressKey||event.key===null)refresh();};
    window.addEventListener('storage',sync);
    window.addEventListener(clubProgressChanged,refresh);
    window.addEventListener('pageshow',refresh);
    return ()=>{
      window.removeEventListener('storage',sync);
      window.removeEventListener(clubProgressChanged,refresh);
      window.removeEventListener('pageshow',refresh);
    };
  },[]);
  const stats=summarizeClubProgress(entries);
  const weekly=weeklyClubProgress(entries);
  const maximum=Math.max(1,...weekly.map(day=>day.matches+day.solved));
  const unlocked=clubBadges.filter(badge=>stats[badge.metric]>=badge.goal).length;
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src="/icons/turnuva-chess.svg?v=3" alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
      <a className="play-quiet" href="/#oyunlar"><ArrowLeft size={16} aria-hidden="true"/> Oyunlara dön</a>
    </div></header>
    <main className="play-shell club-progress">
      <section className="play-studio-intro">
        <span className="play-studio-icon"><Award size={27} aria-hidden="true"/></span>
        <div><p className="play-kicker">OYUNCU DEFTERİ</p><h1>Gelişimim</h1>
          <p>Maçlarını, çözdüğün bulmacaları ve kazandığın rozetleri takip et.</p></div>
      </section>
      <p className="club-progress-private"><LockKeyhole size={16} aria-hidden="true"/> Kayıtlar yalnızca bu tarayıcıda tutulur. Diğer cihazlarla paylaşılmaz.</p>
      <section aria-label="Gelişim özeti" className="club-progress-stats">
        <dl>
          <div><Gamepad2 aria-hidden="true"/><dt>Tamamlanan</dt><dd>{stats.completed}</dd></div>
          <div><Trophy aria-hidden="true"/><dt>Kazanılan maç</dt><dd>{stats.wins}</dd></div>
          <div><Puzzle aria-hidden="true"/><dt>Çözülen bulmaca</dt><dd>{stats.solved}</dd></div>
        </dl>
      </section>
      <div className="club-progress-body">
        <section className="play-studio-card club-progress-week" aria-labelledby="progress-week">
          <h2 id="progress-week"><BarChart3 aria-hidden="true"/> Son 7 gün</h2>
          {entries.length===0&&<p>İlk etkinliğini bitirdiğinde grafik burada dolmaya başlar.</p>}
          <div className="club-progress-legend" aria-hidden="true"><span data-match>Maç</span><span data-puzzle>Bulmaca</span></div>
          <ol className="club-progress-chart">
            {weekly.map(({date,matches,solved})=><li key={date.getTime()}>
              <div className="club-progress-bars" aria-hidden="true">
                <span className="club-progress-count">{matches+solved}</span>
                <div className="club-progress-stack">
                  {solved>0&&<span data-puzzle style={{height:`${100*solved/maximum}%`}}/>}
                  {matches>0&&<span data-match style={{height:`${100*matches/maximum}%`}}/>}
                </div>
              </div>
              <span aria-hidden="true">{dateLabel.format(date)}</span>
              <span className="sr-only">{dateLong.format(date)}: {matches} maç, {solved} bulmaca</span>
            </li>)}
          </ol>
        </section>
        <section className="play-studio-card club-progress-awards" aria-labelledby="progress-badges">
          <h2 id="progress-badges"><Award aria-hidden="true"/> Başarı Rozetleri</h2>
          <p>{unlocked} / {clubBadges.length} rozet kazanıldı</p>
          <ul>
            {clubBadges.map(badge=>{
              const Icon=icons[badge.id as keyof typeof icons], level=Math.min(stats[badge.metric],badge.goal);
              const earned=level===badge.goal;
              return <li key={badge.id} data-earned={earned}>
                <span className="club-progress-award-mark">{earned?<Icon aria-hidden="true"/>:<LockKeyhole aria-hidden="true"/>}</span>
                <div><h3>{badge.title}</h3><p>{badge.description}</p>
                  <div className="club-progress-award-level">
                    <progress value={level} max={badge.goal} aria-label={badge.title+' ilerlemesi'}/>
                    <span>{earned?<><Check size={14} aria-hidden="true"/> Kazanıldı</>:`${level} / ${badge.goal}`}</span>
                  </div>
                </div>
              </li>;
            })}
          </ul>
        </section>
      </div>
      {entries.length===0&&<a className="play-primary" href="/#oyunlar"><Swords size={17} aria-hidden="true"/> Bir oyun seç</a>}
    </main>
    <footer className="play-footer">Oyun Kulübü <span>Kişisel gelişim</span></footer>
  </div>;
}
