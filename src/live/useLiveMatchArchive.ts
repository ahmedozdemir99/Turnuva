import { useEffect } from 'react';
import { findGameArchiveEntry, saveGameArchive, type GameArchiveInput } from '../games/gameArchive';
import { putClubGame } from '../games/chess/chessClubData';
import { liveRequest, LiveRequestError, type LiveView } from './liveClient';

function archiveMatches(view:LiveView|undefined){
  if(!view||view.role==='viewer')return [];
  return view.matches.filter(m=>m.status==='done'&&m.winner!==undefined&&
    (view.teacherRoom&&view.role==='host'||view.player!==undefined&&m.players.includes(view.player)));
}

export function useLiveMatchArchive(view:LiveView|undefined, token:string|undefined,manage=false){
  const games=archiveMatches(view);
  const version=games.map(m=>[m.id,m.winner,m.teacherDecision??0].join(':')).join('|');
  useEffect(()=>{
    if(!view||(!token&&!manage)||!games.length)return;
    const abort=new AbortController();
    const mode=view.teacherRoom||view.playerCount>2?'tournament':'online';
    const records=games.map(match=>{
      const leftWon=match.winner===match.players[0];
      const outcome=match.winner===null?'draw':view.game==='chess'?(leftWon?'white':'black'):(leftWon?'blue':'burgundy');
      const paper:GameArchiveInput={id:`live:${view.id}:${match.id}`,game:view.game,mode,outcome};
      saveGameArchive(paper);
      return {match,paper,leftWon};
    });
    async function storeNotation(){
      if(view!.game!=='chess')return;
      for(const {match,paper,leftWon} of records){
        if(abort.signal.aborted)break;
        const tag=match.winner===null?'1/2-1/2':leftWon?'1-0':'0-1';
        if(findGameArchiveEntry(paper.id)?.pgn?.includes(`[Result "${tag}"]`))continue;
        for(let attempt=0;attempt<2;attempt++){
          try{
            const score=await liveRequest({kind:'archive-match',id:view!.id,token,manage,matchId:match.id},abort.signal);
            if(abort.signal.aborted||score.decision!==(match.teacherDecision??0))break;
            saveGameArchive({...paper,pgn:score.pgn});
            if(view!.player!==undefined&&score.plies>0){
              try{
                const at=findGameArchiveEntry(paper.id)?.at??Date.now();
                putClubGame({id:paper.id,pgn:score.pgn,date:new Date(at).toISOString(),plies:score.plies,
                  label:'Çevrimiçi · '+(mode==='tournament'?'Turnuva':'Oyun odası'),
                  result:match.winner===null?'Berabere':leftWon?'Beyaz kazandı':'Siyah kazandı'});
              }catch{/* Archive can still exist even if the legacy view reached quota. */}
            }
            break;
          }catch(error){
            if(abort.signal.aborted||error instanceof LiveRequestError&&error.status<500)break;
          }
        }
      }
    }
    void storeNotation();
    return ()=>abort.abort();
    // Polls without any change in confirmed outcomes do not refetch score sheets.
  },[view?.id,view?.game,view?.role,view?.player,token,manage,version]);
}
