import { GAMES } from '../constants/games';
import type { Tournament } from '../types/tournament';

const format = 'oyun-kulubu-fiziksel-turnuva';
export const PHYSICAL_BACKUP_LIMIT = 20 * 1024 * 1024;
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const str = (value: unknown, limit = 1000): value is string => typeof value === 'string' && value.length <= limit;
const id = (value: unknown): value is string => str(value, 160) && value.length > 0;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const index = (value: unknown): value is number => finite(value) && Number.isSafeInteger(value) && value >= 0 && value <= 10000;
const date = (value: unknown) => str(value, 48) && Number.isFinite(Date.parse(value));
const opt = (value: unknown, predicate: (v: unknown) => boolean) => value === undefined || predicate(value);
const slot = (value: unknown) => value === 1 || value === 2;
const optionalPlayer = (value: unknown) => value === null || id(value);
const array = (value: unknown, max: number, check: (v: unknown) => boolean): value is unknown[] =>
  Array.isArray(value) && value.length <= max && value.every(check);

function scoring(value: unknown) {
  return object(value) && finite(value.win) && finite(value.draw) && finite(value.loss) && typeof value.allowDraw === 'boolean';
}
function player(value: unknown) {
  return object(value) && id(value.id) && str(value.name) && str(value.classroom) && index(value.seed);
}
function result(value: unknown) {
  return object(value) && optionalPlayer(value.winnerId) && typeof value.isDraw === 'boolean' && typeof value.isBye === 'boolean' &&
    date(value.recordedAt) && opt(value.scoreP1, finite) && opt(value.scoreP2, finite);
}
function match(value: unknown) {
  return object(value) && id(value.id) && index(value.roundNumber) && index(value.boardNumber) &&
    optionalPlayer(value.player1Id) && optionalPlayer(value.player2Id) && (value.status === 'pending' || value.status === 'completed') &&
    opt(value.result, result) && opt(value.nextMatchId, id) && opt(value.nextMatchSlot, slot) &&
    opt(value.loserNextMatchId, id) && opt(value.loserNextMatchSlot, slot) && opt(value.isThirdPlaceMatch, v => typeof v === 'boolean');
}
function round(value: unknown) {
  return object(value) && index(value.roundNumber) && str(value.name) && date(value.createdAt) && array(value.matches, 10000, match);
}
function podium(value: unknown) {
  return object(value) && (value.rank === 1 || value.rank === 2 || value.rank === 3) && id(value.playerId) &&
    str(value.playerName) && str(value.classroom) && finite(value.points) && index(value.wins) && finite(value.buchholz);
}
function isTournament(value: unknown): value is Tournament {
  if (!object(value) || !id(value.id) || !str(value.title) || !str(value.schoolOrClass) || !str(value.gameType, 64) ||
      !Object.hasOwn(GAMES, value.gameType) || !opt(value.customGameName, str) ||
      (value.format !== 'swiss' && value.format !== 'elimination') ||
      (value.status !== 'active' && value.status !== 'completed') || !index(value.currentRound) || !index(value.totalRounds) ||
      !scoring(value.scoring) || !array(value.players, 10000, player) || !array(value.rounds, 500, round) ||
      !optionalPlayer(value.winnerId) || !array(value.podium, 3, podium) ||
      !date(value.createdAt) || !opt(value.completedAt, date) || !opt(value.withdrawnPlayerIds, v => array(v, 10000, id))) return false;

  const tournament = value as unknown as Tournament;
  const playerIds = new Set(tournament.players.map(p => p.id));
  const matches = tournament.rounds.flatMap(r => r.matches);
  const matchRounds = new Map(matches.map(m => [m.id, m.roundNumber]));
  const hasPlayer = (v: string | null | undefined) => v == null || playerIds.has(v);
  const safeLink = (v: string | undefined, m: Tournament['rounds'][number]['matches'][number]) =>
    v === undefined || ((matchRounds.get(v) ?? -1) > m.roundNumber);
  return tournament.players.length >= 2 && tournament.rounds.length > 0 &&
    playerIds.size === tournament.players.length && matchRounds.size === matches.length && hasPlayer(tournament.winnerId) &&
    tournament.podium.every(p => hasPlayer(p.playerId)) && (tournament.withdrawnPlayerIds ?? []).every(hasPlayer) &&
    matches.every(m => hasPlayer(m.player1Id) && hasPlayer(m.player2Id) && hasPlayer(m.result?.winnerId) &&
      safeLink(m.nextMatchId, m) && safeLink(m.loserNextMatchId, m));
}

export function encodePhysicalBackup(tournaments: Tournament[]) {
  return JSON.stringify({ format, version: 1, exportedAt: new Date().toISOString(), tournaments });
}

export function decodePhysicalBackup(contents: string): Tournament[] {
  const invalid = 'Bu dosya geçerli bir Oyun Kulübü fiziksel turnuva yedeği değil.';
  if (contents.length > PHYSICAL_BACKUP_LIMIT) throw new Error('Yedek dosyası çok büyük.');
  let value: unknown;
  try { value = JSON.parse(contents); } catch { throw new Error(invalid); }
  if (!object(value) || value.format !== format || value.version !== 1 || !date(value.exportedAt) ||
      !Array.isArray(value.tournaments) || value.tournaments.length > 10000 || !value.tournaments.every(isTournament) ||
      new Set(value.tournaments.map(t => t.id)).size !== value.tournaments.length) throw new Error(invalid);
  return value.tournaments;
}

export function mergePhysicalBackup(current: Tournament[], incoming: Tournament[]) {
  const existingIds = new Set(current.map(t => t.id));
  return [...current, ...incoming.filter(t => {
    if (existingIds.has(t.id)) return false;
    existingIds.add(t.id);
    return true;
  })];
}
