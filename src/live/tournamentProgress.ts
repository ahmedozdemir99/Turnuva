import type { LiveView } from './liveClient';

const resultLabels={win:'Galibiyet',draw:'Beraberlik',loss:'Yenilgi'} as const;
export { resultLabels };

export function studentTournamentProgress(matches: LiveView['matches'], student: number) {
  let total=0;
  const counts={win:0,draw:0,loss:0};
  const games=matches.filter(item=>item.status==='done'&&item.players.includes(student)&&item.winner!==undefined)
    .sort((a,b)=>a.round-b.round)
    .map(item=>{
      const outcome=item.winner===null?'draw':item.winner===student?'win':'loss';
      counts[outcome]++;
      const points=outcome==='win'?1:outcome==='draw'?.5:0;
      total+=points;
      return {id:item.id,round:item.round,outcome,points,total} as const;
    });
  return {games,counts,total};
}
