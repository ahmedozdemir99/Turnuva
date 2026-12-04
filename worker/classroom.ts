import { gameNames, modeNames, outcomeNames, type ClassroomSession, type GameResult } from '../src/classroom/protocol';
import type { ClassroomStore } from './classroomStore';

const sessionDuration = 8 * 60 * 60;
const cookieName = 'zekalig_session';
const cookiePattern = /(?:^|;\s*)zekalig_session=([a-f0-9]{64})(?:;|$)/;
const bearerPattern = /^Bearer\s+([a-f0-9]{64})$/i;
const alphabet = /^[a-f0-9]{32}$/;
const encoder = new TextEncoder();
const randomToken = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');

async function digest(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 }, key, 256)
  );
  return `pbkdf2$${toHex(salt)}$${toHex(derived)}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const [, saltHex, hashHex] = parts;
  if (!/^[a-f0-9]{32}$/.test(saltHex) || !/^[a-f0-9]{64}$/.test(hashHex)) return false;
  const salt = fromHex(saltHex);
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 }, key, 256)
  );
  return equalHash(toHex(derived), hashHex);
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
  return {
    'Set-Cookie': secure
      ? `${cookieName}=${token}; Path=/; HttpOnly; SameSite=None; Max-Age=${maxAge}; Secure; Partitioned`
      : `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`,
  };
}
export function classroomReady(password: string | undefined): password is string {
  return typeof password === 'string' && password.trim() === password && password.length >= 16 && password.length <= 200;
}

async function resolveRevision(store: ClassroomStore, password?: string): Promise<string | undefined> {
  if (classroomReady(password)) return digest(password);
  return store.getTeacherCredential();
}

function extractToken(request: Request): string | undefined {
  const fromBearer = request.headers.get('authorization')?.match(bearerPattern)?.[1];
  if (fromBearer) return fromBearer;
  return request.headers.get('cookie')?.match(cookiePattern)?.[1];
}

export async function readSession(request: Request, store: ClassroomStore, password?: string): Promise<ClassroomSession> {
  const raw = extractToken(request);
  if (!raw) return null;
  const tokenHash = await digest(raw);
  const now = Date.now();
  const revision = await resolveRevision(store, password);
  if (revision) {
    const teacherSession = await store.readSession(tokenHash, revision, now);
    if (teacherSession?.role === 'teacher') return { role: 'teacher' };
  }
  const studentSession = await store.readStudentSession(tokenHash, now);
  if (studentSession?.role === 'student' && studentSession.studentId && studentSession.name) {
    return { role: 'student', id: studentSession.studentId, name: studentSession.name };
  }
  return null;
}

export function classroomWriteAllowed(request: Request) {
  return (!request.headers.has('origin') || request.headers.get('origin') === new URL(request.url).origin)
    && request.headers.get('sec-fetch-site') !== 'cross-site';
}
function equalHash(first: string, second: string) {
  if (first.length !== second.length) return false;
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

export async function classroomApi(request: Request, store: ClassroomStore, password?: string, ip = ''): Promise<Response> {
  const route = new URL(request.url).pathname.slice('/api/classroom'.length);
  if (request.method !== 'GET' && !classroomWriteAllowed(request)) return error('İstek kaynağı geçersiz.', 403);

  const envConfigured = classroomReady(password);
  const storedCredential = envConfigured ? undefined : await store.getTeacherCredential();
  const hasAnyCredential = envConfigured || Boolean(storedCredential);

  if (request.method === 'GET' && route === '/session') {
    return json({
      session: await readSession(request, store, password),
      configured: true,
      needsSetup: !hasAnyCredential,
    });
  }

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

  // Direct student login by Name (+ optional Classroom) without needing a teacher code
  if (request.method === 'POST' && route === '/student-direct-login') {
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    const rawClass = typeof body.classroom === 'string' ? body.classroom.trim() : '';
    if (rawName.length < 2 || rawName.length > 40 || /[\u0000-\u001F]/.test(rawName)) {
      return error('Lütfen 2–40 karakter arasında geçerli bir ad soyad yazın.', 400);
    }
    if (rawClass.length > 15 || /[\u0000-\u001F]/.test(rawClass)) {
      return error('Sınıf bilgisi en fazla 15 karakter olabilir.', 400);
    }
    const attemptId = await digest(`student-direct:${ip}`);
    const now = Date.now();
    const attempts = await store.countAttempt(attemptId, now, now + 600_000);
    if (attempts > 120) return error('Çok fazla giriş denemesi. 10 dakika sonra tekrar deneyin.', 429);

    const displayName = rawClass ? `${rawName} (${rawClass})`.slice(0, 40) : rawName;
    const student = await store.findOrCreateDirectStudent(displayName);
    if (!student) return error('Öğrenci listesi sınırına ulaşıldı.', 409);

    const token = randomToken();
    await store.openSession(await digest(token), student.code, now + sessionDuration * 1000, student);
    const session: ClassroomSession = { role: 'student', id: student.id, name: student.name };
    return json({ session, token }, 200, cookie(request, token, sessionDuration));
  }

  // First-run teacher password bootstrap when env secret is not set and no credential exists yet
  if (request.method === 'POST' && route === '/teacher-setup') {
    if (hasAnyCredential) {
      return error('Öğretmen şifresi zaten tanımlanmış.', 409);
    }
    const candidatePassword = body.password;
    if (
      typeof candidatePassword !== 'string' ||
      candidatePassword.trim() !== candidatePassword ||
      candidatePassword.length < 8 ||
      candidatePassword.length > 200
    ) {
      return error('Öğretmen şifresi başı ve sonu boşluksuz en az 8 karakter olmalıdır.', 400);
    }
    const credHash = await hashPassword(candidatePassword);
    const claimed = await store.setTeacherCredential(credHash);
    if (!claimed) {
      return error('Öğretmen şifresi zaten tanımlanmış.', 409);
    }
    const token = randomToken();
    const now = Date.now();
    await store.openSession(await digest(token), credHash, now + sessionDuration * 1000);
    const session: ClassroomSession = { role: 'teacher' };
    return json({ session, token }, 201, cookie(request, token, sessionDuration));
  }

  if (request.method === 'POST' && route === '/logout') {
    const raw = extractToken(request);
    if (raw) await store.closeSession(await digest(raw));
    return json({ session: null }, 200, cookie(request, '', 0));
  }

  const session = await readSession(request, store, password);
  if (request.method === 'POST' && route === '/results') {
    if (session?.role !== 'student') return error('Önce adınızla giriş yapın.', 401);
    if (body.studentId !== session.id) return error('Öğrenci oturumu değişti.', 403);
    if (!validResult(body)) return error('Geçersiz oyun sonucu.', 400);
    const { id, game, outcome, mode } = body;
    await store.addResult(session.id, { id, game, outcome, mode }, Date.now());
    return json({ saved: true });
  }

  if (!hasAnyCredential && (route === '/teacher-login' || route === '/student-login')) {
    return error('Öğretmen erişimi henüz yapılandırılmadı.', 503);
  }

  if (request.method === 'POST' && (route === '/teacher-login' || route === '/student-login')) {
    const teacher = route === '/teacher-login';
    const value = teacher ? body.password : body.code;
    if (typeof value !== 'string' || !value.length || value.length > 200) return error('Giriş bilgisi eksik.', 400);
    const normalized = teacher ? value : value.toLowerCase().replace(/[\s-]/g, '');
    if (!teacher && !/^[a-f0-9]{16}$/.test(normalized)) return error('Öğrenci kodu geçersiz.', 401);

    const revision = envConfigured ? await digest(password!) : storedCredential!;
    const [attemptId, candidate] = await Promise.all([
      digest(`${route}:${ip}`),
      digest(normalized),
    ]);
    const now = Date.now();
    const attempts = await store.countAttempt(attemptId, now, now + 600_000);
    if (attempts > (teacher ? 12 : 120)) return error('Çok fazla giriş denemesi. 10 dakika sonra tekrar deneyin.', 429);

    if (teacher) {
      const ok = envConfigured ? equalHash(candidate, revision) : await verifyPassword(value, storedCredential!);
      if (!ok) return error('Öğretmen şifresi hatalı.', 401);
      const token = randomToken();
      await store.openSession(await digest(token), revision, now + sessionDuration * 1000);
      const session: ClassroomSession = { role: 'teacher' };
      return json({ session, token }, 200, cookie(request, token, sessionDuration));
    } else {
      const student = await store.findStudent(candidate);
      if (!student) return error('Öğrenci kodu geçersiz.', 401);
      const token = randomToken();
      if (!await store.openSession(await digest(token), revision, now + sessionDuration * 1000, student)) {
        return error('Öğrenci kodu değişti. Yeni kodla tekrar giriş yapın.', 401);
      }
      const session: ClassroomSession = { role: 'student', id: student.id, name: student.name };
      return json({ session, token }, 200, cookie(request, token, sessionDuration));
    }
  }

  if (session?.role !== 'teacher') return error('Öğretmen girişi gerekli.', 403);
  if (request.method === 'POST' && route === '/students') {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 40 || /[\u0000-\u001F]/.test(name)) return error('En fazla 40 karakterlik bir öğrenci adı veya rumuz girin.', 400);
    const code = randomToken().slice(0, 16);
    const id = crypto.randomUUID();
    const student = { id, name };
    if (!await store.addStudent(student, await digest(code))) return error('Öğrenci listesi sınırına ulaşıldı.', 409);
    return json({ student, code }, 201);
  }
  if (request.method === 'POST' && route === '/renew-code') {
    if (typeof body.id !== 'string') return error('Öğrenci bulunamadı.', 404);
    const code = randomToken().slice(0, 16);
    const student = await store.renewCode(body.id, await digest(code));
    if (!student) return error('Öğrenci bulunamadı.', 404);
    return json({ student, code });
  }
  if (request.method === 'GET' && route === '/report') {
    return json(await store.report());
  }
  return error('İşlem bulunamadı.', 404);
}
