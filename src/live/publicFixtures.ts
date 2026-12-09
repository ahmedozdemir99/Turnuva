import { isBoardGame, type BoardGame } from '../games/boardGames.ts';

export const PUBLIC_FIXTURE_LIMIT = 40;
export type PublicFixtureStatus = 'prepared' | 'active' | 'finished';
export type PublicFixture = {
  id: string;
  game: BoardGame;
  status: PublicFixtureStatus;
  createdAt: number;
  playerCount: number;
};
export type TeacherPublication = PublicFixture & {status:'finished';hidden:boolean};
export function isTeacherPublication(value:unknown):value is TeacherPublication {
  return isPublicFixture(value)&&value.status==='finished'&&'hidden' in value&&typeof value.hidden==='boolean';
}

export type ManagedFixture = Omit<PublicFixture,'status'> & {
  status:PublicFixtureStatus|'waiting'|'cancelled'; title:string; hidden:boolean;
};
export function isManagedFixture(value:unknown):value is ManagedFixture {
  if(!value||typeof value!=='object')return false;
  const row=value as Record<string,unknown>;
  return ['waiting','prepared','active','finished','cancelled'].includes(String(row.status)) &&
    typeof row.title==='string'&&row.title.length<=60&&typeof row.hidden==='boolean'&&
    typeof row.playerCount==='number'&&Number.isInteger(row.playerCount)&&row.playerCount>=0&&row.playerCount<=16&&
    isPublicFixture({...row,status:'active',playerCount:2});
}

export const publicFixtureStatuses: Record<PublicFixtureStatus, string> = {
  prepared: 'Fikstür hazır',
  active: 'Oynanıyor',
  finished: 'Tamamlandı',
};

export function isPublicFixtureId(value: unknown): value is string {
  return typeof value==='string' && /^[A-Za-z0-9_-]{22}$/u.test(value);
}

export function isPublicFixture(value: unknown): value is PublicFixture {
  if(!value || typeof value!=='object')return false;
  const entry=value as Record<string,unknown>;
  return isPublicFixtureId(entry.id) && typeof entry.game==='string' && isBoardGame(entry.game) &&
    (entry.status==='prepared'||entry.status==='active'||entry.status==='finished') &&
    typeof entry.createdAt==='number' && Number.isSafeInteger(entry.createdAt) && entry.createdAt>0 && entry.createdAt<8.64e15 &&
    typeof entry.playerCount==='number' && Number.isInteger(entry.playerCount) && entry.playerCount>=2 && entry.playerCount<=16;
}

export function fixtureViewerHref(id: string) {
  // No invitation, account key or player token is carried to the read-only route.
  return '/?turnuva=canli&id='+encodeURIComponent(id);
}

export const STUDENT_FIXTURE_LIMIT = 16;
const studentFixtureStorage = 'oyun-kulubu:student-fixtures:v1';

export function normalizeStudentFixtureIds(value: unknown): string[] {
  if(!Array.isArray(value))return [];
  return [...new Set(value.slice(0, STUDENT_FIXTURE_LIMIT * 2).filter(isPublicFixtureId))].slice(0, STUDENT_FIXTURE_LIMIT);
}

export function readRememberedStudentFixtures(): string[] {
  try{
    const saved=localStorage.getItem(studentFixtureStorage);
    return saved&&saved.length<=4096?normalizeStudentFixtureIds(JSON.parse(saved)):[];
  }catch{return [];}
}

export function rememberStudentFixture(id: string): void {
  if(!isPublicFixtureId(id))return;
  try{
    localStorage.setItem(studentFixtureStorage,JSON.stringify(normalizeStudentFixtureIds([id,...readRememberedStudentFixtures()])));
  }catch{/* Rooms still work with storage disabled. */}
}
