import { GAMES } from '../constants/games';
import type { GameType, Tournament, TournamentFormat } from '../types/tournament';
import { computeStandings } from './tournamentEngine';

type PublicResult = 'pending' | 'draw' | 'bye' | 'first' | 'second' | 'completed';
type PublicMatch = [board: number, first: number, second: number, result: PublicResult, score1?: number, score2?: number];
type PublicRound = [number: number, matches: PublicMatch[]];
type Ranking = [rank: number, player: number, played: number, wins: number, draws: number, losses: number, points: number];
export interface PublicTournament {
  game: GameType;
  format: TournamentFormat;
  status: 'active' | 'completed';
  playerCount: number;
  date: string;
  rounds: PublicRound[];
  standings: Ranking[];
}
const maxLength = 28_000;
const marker = 't1.';
const results = new Set(['pending', 'draw', 'bye', 'first', 'second', 'completed']);
const int = (v: unknown, low: number, high: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= low && v <= high;
const score = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1_000_000;
export const publicPlayerCode = (n: number) => n ? 'OY-' + String(n).padStart(2,'0') : '—';

export function createPublicTournament(tournament: Tournament, date = new Date()): PublicTournament {
  // Codes follow private roster order; the public payload never receives original IDs or user text.
  const code = new Map(tournament.players.map((p, i) => [p.id, i + 1]));
  const player = (id: string | null | undefined) => id ? code.get(id) ?? 0 : 0;
  return {
    game: Object.hasOwn(GAMES,tournament.gameType) ? tournament.gameType : 'diger',
    format: tournament.format,
    status: tournament.status,
    date: date.toISOString(),
    playerCount: tournament.players.length,
    rounds: tournament.rounds.map(round => [round.roundNumber, round.matches.map(match => {
      const first = player(match.player1Id), second = player(match.player2Id);
      const winner = player(match.result?.winnerId);
      const result: PublicResult = match.status === 'pending' ? 'pending' : match.result?.isBye ? 'bye'
        : match.result?.isDraw ? 'draw' : first && winner === first ? 'first'
        : second && winner === second ? 'second' : 'completed';
      const row:PublicMatch = [match.boardNumber,first,second,result];
      if (score(match.result?.scoreP1) && score(match.result?.scoreP2)) row.push(match.result.scoreP1, match.result.scoreP2);
      return row;
    })]),
    standings: computeStandings(tournament).map(row =>
      [row.rank,player(row.player.id),row.played,row.wins,row.draws,row.losses,row.points]),
  };
}

export function encodePublicTournament(data: PublicTournament) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const token = marker + btoa(Array.from(bytes, n => String.fromCharCode(n)).join(''))
    .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  if (token.length > maxLength || !decodePublicTournament(token)) throw new Error('Bu turnuva tek bir paylaşım bağlantısı için fazla büyük veya eksik.');
  return token;
}

export function decodePublicTournament(hash: string): PublicTournament | null {
  const token=hash.replace(/^#/,'');
  if (!token.startsWith(marker) || token.length > maxLength || !/^t1\.[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const bytes=Uint8Array.from(atob(token.slice(marker.length).replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
    const data: unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if (!data || typeof data!=='object' || Array.isArray(data)) return null;
    const { game, format, status, date, playerCount, rounds, standings } = data as Record<string,unknown>;
    if (typeof game!=='string' || !Object.hasOwn(GAMES,game) || (format!=='swiss'&&format!=='elimination') ||
        (status!=='active'&&status!=='completed') || typeof date!=='string' || date.length!==24 ||
        !Number.isFinite(Date.parse(date)) || !int(playerCount,2,512) || !Array.isArray(rounds) || rounds.length>128 ||
        !Array.isArray(standings) || standings.length>playerCount) return null;
    const roundSet=new Set<number>();
    for (const round of rounds) {
      if (!Array.isArray(round) || round.length!==2 || !int(round[0],1,128) || roundSet.has(round[0]) || !Array.isArray(round[1]) || round[1].length>512) return null;
      roundSet.add(round[0]);
      const boards=new Set<number>();
      for (const m of round[1]) {
        if (!Array.isArray(m) || (m.length!==4&&m.length!==6) || !int(m[0],1,512) || boards.has(m[0]) ||
          !int(m[1],0,playerCount) || !int(m[2],0,playerCount) || !results.has(m[3]) ||
          (m.length===6 && (!score(m[4])||!score(m[5])))) return null;
        boards.add(m[0]);
      }
    }
    const playerSet=new Set<number>();
    for (const row of standings) {
      if (!Array.isArray(row) || row.length!==7 || !int(row[0],1,playerCount) || !int(row[1],1,playerCount) ||
        playerSet.has(row[1]) || !row.slice(2,6).every(n=>int(n,0,512)) || !score(row[6])) return null;
      playerSet.add(row[1]);
    }
    // Rebuild the exact public schema so extra keys are never read or passed downstream.
    return { game:game as GameType,format,status,date,playerCount,rounds:rounds as PublicRound[],standings:standings as Ranking[] };
  }catch{return null}
}
