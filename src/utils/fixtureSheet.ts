import type { Tournament } from '../types/tournament';

export function fixtureSheet(tournament:Tournament) {
  const players=new Map(tournament.players.map(player=>[player.id,player]));
  const label=(id:string|null)=>{
    const player=id&&players.get(id);
    return player?player.name+(player.classroom?' · '+player.classroom:''):'';
  };
  const rows=tournament.rounds.flatMap(round=>round.matches.map(match=>{
    const result=match.result;
    return {
      round:round.roundNumber+' · '+round.name,
      table:match.isThirdPlaceMatch?'3. sıra':String(match.boardNumber),
      first:label(match.player1Id),second:label(match.player2Id),
      score1:result?.scoreP1?.toString()??'',score2:result?.scoreP2?.toString()??'',
      result:!result?'':result.isBye?'BAY':result.isDraw?'Berabere':label(result.winnerId)+' kazandı',
    };
  }));
  return rows;
}

export const fixtureSheetHeaders=['Tur','Masa','Oyuncu 1','Oyuncu 2','Skor 1','Skor 2','Sonuç'];
function csvCell(value:string) {
  // Protect spreadsheet users when a pupil name or custom label begins with a formula marker.
  const cell=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(value)?"'"+value:value;
  return '"'+cell.replace(/"/g,'""')+'"';
}

export function exportFixtureCsv(tournament:Tournament){
  return '\uFEFF'+[fixtureSheetHeaders,...fixtureSheet(tournament).map(row=>Object.values(row))]
    .map(line=>line.map(csvCell).join(';')).join('\r\n');
}
