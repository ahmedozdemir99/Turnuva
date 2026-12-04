import { gameNames, modeNames, outcomeNames, type ClassroomSession, type GameResult } from '../src/classroom/protocol';

type Value = string | number | null;
export interface ClassroomDatabase {
  query<T = Record<string, Value>>(statement: string, ...bindings: Value[]): T[];
}
type SessionRow = { role: 'teacher' | 'student'; studentId: string | null; name: string | null };
const sessionDuration = 8 * 60 * 60;
const cookieName = 'zekalig_session';
const cookiePattern = /(?:^|;\s*)zekalig_session=([a-f0-9]{64})(?:;|$)/;
const alphabet = /^[a-f0-9]{32}$/;
const encoder = new TextEncoder();
const randomToken = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
async function digest(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function setupClassroom(db: ClassroomDatabase) {
  db.query('CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT UNIQUE NOT NULL)');
  db.query(`CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, role TEXT NOT NULL, studentId TEXT, expires INTEGER NOT NULL, revision TEXT NOT NULL
  )`);
  db.query(`CREATE TABLE IF NOT EXISTS results (
    studentId TEXT NOT NULL, id TEXT NOT NULL, game TEXT NOT NULL, outcome TEXT NOT NULL,
    mode TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (studentId, id)
  )`);
  db.query('CREATE INDEX IF NOT EXISTS results_recent ON results(at DESC)');
  db.query('CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)');
}

function json(value: unknown, status = 200, extra?: Record<string, string>) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
}
function error(message: string, status: number) {
  return json({ error: message }, status);
}
function cookie(request: Request, token: string, maxAge: number) {
  const url = new URL(request.url);
  const secure = !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.protocol === 'https:';
  return { 'Set-Cookie': `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}` };
}
export function classroomReady(password: string | undefined): password is string {
  return typeof password === 'string' && password.trim() === password && password.length >= 16 && password.length <= 200;
}
export async function readSession(request: Request, db: ClassroomDatabase, password?: string): Promise<ClassroomSession> {
  const raw = request.headers.get('cookie')?.match(cookiePattern)?.[1];
  if (!raw || !classroomReady(password)) return null;
  const [token, revision] = await Promise.all([digest(raw), digest(password)]);
  const [session] = db.query<SessionRow>(`SELECT sessions.role, studentId, students.name
    FROM sessions LEFT JOIN students ON students.id = sessions.studentId
    WHERE token = ? AND expires > ? AND revision = ?`, token, Date.now(), revision);
  if (session?.role === 'teacher') return { role: 'teacher' };
  if (session?.role === 'student' && session.studentId && session.name) {
    return { role: 'student', id: session.studentId, name: session.name };
  }
  return null;
}
export function classroomWriteAllowed(request: Request) {
  return (!request.headers.has('origin') || request.headers.get('origin') === new URL(request.url).origin)
    && request.headers.get('sec-fetch-site') !== 'cross-site';
}
function equalHash(first: string, second: string) {
  let difference = 0;
  for (let i = 0; i < first.length; i++) difference |= first.charCodeAt(i) ^ second.charCodeAt(i);
  return difference === 0;
}
function validResult(body: Record<string, unknown>): body is Record<string, unknown> & GameResult {
  if (typeof body.id !== 'string' || typeof body.game !== 'string' ||
      typeof body.mode !== 'string' || typeof body.outcome !== 'string') return false;
  if (!Object.hasOwn(gameNames, body.game) || !Object.hasOwn(modeNames, body.mode) ||
      !Object.hasOwn(outcomeNames, body.outcome)) return false;
  const puzzle = ['sudoku', 'kendoku', 'apartman', 'rebus'].includes(body.game);
  const allowedOutcome = puzzle ? body.outcome === 'solved' || (body.game === 'rebus' && body.outcome === 'revealed') :
    ['win', 'loss', 'draw'].includes(body.outcome);
  return allowedOutcome && (puzzle === (body.mode === 'puzzle')) &&
    (body.mode === 'online' ? /^online-[A-F0-9]{10}$/.test(body.id) : alphabet.test(body.id));
}

export async function classroomApi(request: Request, db: ClassroomDatabase, password?: string, ip = ''): Promise<Response> {
  const route = new URL(request.url).pathname.slice('/api/classroom'.length);
  if (request.method !== 'GET' && !classroomWriteAllowed(request)) return error('İstek kaynağı geçersiz.', 403);
  if (request.method === 'GET' && route === '/session') {
    return json({ session: await readSession(request, db, password), configured: classroomReady(password) });
  }
  if (!classroomReady(password)) return error('Öğretmen erişimi henüz yapılandırılmadı.', 503);

  let body: Record<string, unknown> = {};
  if (request.method === 'POST') {
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return error('Geçersiz istek.', 415);
    try {
      const text = await request.text();
      if (text.length > 2048) return error('İstek çok büyük.', 413);
      const value: unknown = JSON.parse(text);
      if (!value || typeof value !== 'object' || Array.isArray(value)) return error('Geçersiz istek.', 400);
      body = value as Record<string, unknown>;
    } catch { return error('Geçersiz istek.', 400); }
  }

  if (request.method === 'POST' && (route === '/teacher-login' || route === '/student-login')) {
    const teacher = route === '/teacher-login';
    const value = teacher ? body.password : body.code;
    if (typeof value !== 'string' || !value.length || value.length > 200) return error('Giriş bilgisi eksik.', 400);
    const normalized = teacher ? value : value.toLowerCase().replace(/[\s-]/g, '');
    if (!teacher && !/^[a-f0-9]{16}$/.test(normalized)) return error('Öğrenci kodu geçersiz.', 401);
    const [attemptId, candidate, revision] = await Promise.all([
      digest(`${route}:${ip}`), digest(normalized), digest(password),
    ]);
    const now = Date.now();
    db.query('DELETE FROM attempts WHERE expires <= ?', now);
    const [attempt] = db.query<{ count: number }>(`INSERT INTO attempts(id, count, expires) VALUES (?, 1, ?)
      ON CONFLICT(id) DO UPDATE SET count = count + 1 RETURNING count`, attemptId, now + 600_000);
    if (attempt.count > (teacher ? 12 : 120)) return error('Çok fazla giriş denemesi. 10 dakika sonra tekrar deneyin.', 429);

    const [student] = teacher ? [] : db.query<{ id: string; name: string }>('SELECT id, name FROM students WHERE code = ?', candidate);
    if (teacher ? !equalHash(candidate, revision) : !student) return error(teacher ? 'Öğretmen şifresi hatalı.' : 'Öğrenci kodu geçersiz.', 401);
    const token = randomToken();
    const tokenHash = await digest(token);
    db.query('DELETE FROM sessions WHERE expires <= ? OR revision != ?', now, revision);
    db.query('INSERT INTO sessions(token, role, studentId, expires, revision) VALUES (?, ?, ?, ?, ?)',
      tokenHash, teacher ? 'teacher' : 'student', student?.id ?? null, now + sessionDuration * 1000, revision);
    const session: ClassroomSession = teacher ? { role: 'teacher' } : { role: 'student', ...student! };
    return json({ session }, 200, cookie(request, token, sessionDuration));
  }
  if (request.method === 'POST' && route === '/logout') {
    const raw = request.headers.get('cookie')?.match(cookiePattern)?.[1];
    if (raw) db.query('DELETE FROM sessions WHERE token = ?', await digest(raw));
    return json({ session: null }, 200, cookie(request, '', 0));
  }

  const session = await readSession(request, db, password);
  if (request.method === 'POST' && route === '/results') {
    if (session?.role !== 'student') return error('Öğrenci kodunuzla giriş yapın.', 401);
    if (body.studentId !== session.id) return error('Öğrenci oturumu değişti.', 403);
    if (!validResult(body)) return error('Geçersiz oyun sonucu.', 400);
    db.query(`INSERT INTO results(studentId, id, game, outcome, mode, at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(studentId, id) DO NOTHING`, session.id, body.id, body.game, body.outcome, body.mode, Date.now());
    return json({ saved: true });
  }

  if (session?.role !== 'teacher') return error('Öğretmen girişi gerekli.', 403);
  if (request.method === 'POST' && route === '/students') {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 40 || /[\u0000-\u001F]/.test(name)) return error('En fazla 40 karakterlik bir öğrenci adı veya rumuz girin.', 400);
    const code = randomToken().slice(0, 16);
    const id = crypto.randomUUID();
    const codeHash = await digest(code);
    const records = db.query(`INSERT INTO students(id, name, code)
      SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM students) < 500 RETURNING id`, id, name, codeHash);
    if (!records.length) return error('Öğrenci listesi sınırına ulaşıldı.', 409);
    return json({ student: { id, name }, code }, 201);
  }
  if (request.method === 'POST' && route === '/renew-code') {
    if (typeof body.id !== 'string') return error('Öğrenci bulunamadı.', 404);
    const code = randomToken().slice(0, 16);
    const codeHash = await digest(code);
    const [student] = db.query('UPDATE students SET code = ? WHERE id = ? RETURNING id, name', codeHash, body.id);
    if (!student) return error('Öğrenci bulunamadı.', 404);
    db.query('DELETE FROM sessions WHERE studentId = ?', body.id);
    return json({ student, code });
  }
  if (request.method === 'GET' && route === '/report') {
    return json({
      students: db.query('SELECT id, name FROM students ORDER BY name, id'),
      totals: db.query('SELECT studentId, game, outcome, mode, COUNT(*) AS count FROM results GROUP BY studentId, game, outcome, mode'),
      latest: db.query('SELECT studentId, id, game, outcome, mode, at FROM results ORDER BY at DESC LIMIT 100'),
    });
  }
  return error('İşlem bulunamadı.', 404);
}
