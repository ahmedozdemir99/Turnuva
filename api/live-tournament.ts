import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import {
  cookieHeader,
  createTeacherCookie,
  hashTeacherPassword,
  hasTeacherSession,
  matchesTeacherSecret,
  teacherConfigured,
  validTeacherPasswordFormat,
  type CookieOptions,
} from '../server/teacherSession.ts';
import { ARCHIVE_PAGE_SIZE, getLiveStore, type RateAction } from '../server/liveStore.ts';
import { isBoardGame, type Action } from '../src/games/boardGames.ts';
import {
  createStudentRoom,
  createTeacherRoom,
  joinStudentRoom,
  parseStudentLabel,
  LIVE_GAMES,
  LiveError,
  mutateLive,
  projectChessArchive,
  projectLive,
  projectManagedFixture,
  projectPublicFixture,
  projectTeacherPublication,
  projectRememberedStudentFixture,
  requiresTeacherSession,
  type LiveMutation,
} from '../server/liveTournamentRules.ts';

import { normalizeStudentFixtureIds } from '../src/live/publicFixtures.ts';

type Request = IncomingMessage & { body?: unknown };
const maxBody = 4096;
const tournamentId = /^[A-Za-z0-9_-]{22}$/u;
const capability = /^[A-Za-z0-9_-]{22,64}$/u;
const operations = new Set(['start','move','cancel','prepare','reopen','remove-player','edit-teacher-room','rename-player','set-result','reshuffle']);
const teacherOperations = new Set(['edit-teacher-room','rename-player','set-result','reshuffle','publication-list','publication-set','teacher-archive-list']);

const inviteHash = (code: string) => createHash('sha256').update(code).digest('hex');

function readIP(req: Request) {
  const edgeIP = req.headers['x-vercel-forwarded-for'] ?? req.headers['x-forwarded-for'];
  const rawIP = Array.isArray(edgeIP) ? edgeIP[0] : edgeIP;
  return (typeof rawIP === 'string' && rawIP.trim() ? rawIP.split(',')[0].slice(0, 64) : req.socket?.remoteAddress?.slice(0, 64) ?? 'unknown').trim();
}

function requestHttps(req: Request) {
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  if (typeof proto === 'string') return proto.split(',')[0].trim().toLowerCase() === 'https';
  if ((req.socket as { encrypted?: boolean } | undefined)?.encrypted) return true;
  if (typeof req.headers.origin === 'string') return req.headers.origin.startsWith('https://');
  return Boolean(process.env.VERCEL);
}

function sessionCookieOptions(req: Request): CookieOptions {
  const secure = requestHttps(req);
  return { secure, partitioned: secure };
}

function send(res: ServerResponse, status: number, data: object) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(JSON.stringify(data));
}

async function parse(req: Request): Promise<Record<string, unknown>> {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw new LiveError(415, 'JSON istek bekleniyor.');
  if (Number(req.headers['content-length']) > maxBody) throw new LiveError(413, 'İstek çok büyük.');
  let body = req.body;
  if (body === undefined) {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const raw of req) {
      const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
      size += data.length;
      if (size > maxBody) throw new LiveError(413, 'İstek çok büyük.');
      chunks.push(data);
    }
    body = Buffer.concat(chunks).toString('utf8');
  }
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > maxBody) throw new LiveError(413, 'İstek çok büyük.');
    try { body = JSON.parse(body); } catch { throw new LiveError(400, 'İstek düzgün okunamadı.'); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LiveError(400, 'İstek biçimi geçersiz.');
  if (Buffer.byteLength(JSON.stringify(body)) > maxBody) throw new LiveError(413, 'İstek çok büyük.');
  return body as Record<string, unknown>;
}

export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'POST gerekli.' });
  }
  try {
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      return send(res, 403, { error: 'Bu kaynaktan işlem yapılamaz.' });
    }
    if (req.headers.origin) {
      let originHost: string;
      try { originHost = new URL(req.headers.origin).host; }
      catch { return send(res, 403, { error: 'Bu kaynaktan işlem yapılamaz.' }); }
      const forwardedHost = req.headers['x-forwarded-host'];
      const proxyHost = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
      const expectedHost = proxyHost?.split(',')[0]?.trim() || req.headers.host;
      if (!expectedHost || originHost !== expectedHost) return send(res, 403, { error: 'Bu kaynaktan işlem yapılamaz.' });
    }

    const data = await parse(req);
    const store = getLiveStore();
    const teacherSecret = store?.getTeacherSecret() ?? process.env.TEACHER_PANEL_SECRET;
    const cookieOpts = sessionCookieOptions(req);
    const teacher = hasTeacherSession(req.headers.cookie, teacherSecret, Date.now(), !cookieOpts.secure);
    const configured = teacherConfigured(teacherSecret);
    const canSetup = Boolean(store?.canSetupTeacher());
    const managing = data.manage === true;
    const teacherRequired = () => send(res, 401, { error: 'Bu işlem için öğretmen girişi gerekli.' });
    const ip = readIP(req);
    const rateCheck = (action: RateAction) => store ? store.checkRateLimit(ip, action) : Promise.resolve(false);

    if (data.kind === 'teacher-session') {
      return send(res, 200, { authorized: teacher, configured, canSetup });
    }
    if (data.kind === 'teacher-logout') {
      res.setHeader('Set-Cookie', cookieHeader('', 0, cookieOpts));
      return send(res, 200, { authorized: false, configured, canSetup });
    }
    if (data.kind === 'teacher-setup') {
      if (!store || !canSetup) return send(res, 409, { error: 'Öğretmen şifresi zaten tanımlı veya ilk kurulum kapalı.' });
      if (!await rateCheck('teacher-login')) return send(res, 429, { error: 'Çok fazla deneme oldu. Biraz bekleyip tekrar dene.' });
      if (!validTeacherPasswordFormat(data.code)) {
        return send(res, 400, { error: 'Şifre 10–64 karakter arasında olmalı; boşluk ve iki nokta (:) içermemeli.' });
      }
      const nextSecret = hashTeacherPassword(data.code);
      if (!store.setupTeacherSecret(nextSecret)) {
        return send(res, 409, { error: 'Öğretmen şifresi zaten tanımlı.' });
      }
      res.setHeader('Set-Cookie', createTeacherCookie(nextSecret, Date.now(), cookieOpts));
      return send(res, 200, { authorized: true, configured: true, canSetup: false });
    }
    if (data.kind === 'teacher-login') {
      if (!store || !configured) return send(res, 503, { error: 'Öğretmen girişi şu anda kullanılamıyor.' });
      if (!await rateCheck('teacher-login')) return send(res, 429, { error: 'Çok fazla giriş denemesi oldu. Biraz bekleyip tekrar dene.' });
      if (!matchesTeacherSecret(data.code, teacherSecret)) return send(res, 401, { error: 'Öğretmen şifresi doğru değil.' });
      res.setHeader('Set-Cookie', createTeacherCookie(teacherSecret, Date.now(), cookieOpts));
      return send(res, 200, { authorized: true, configured: true, canSetup: false });
    }
    if (data.kind === 'availability') {
      if (!store) return send(res, 200, { enabled: false });
      try {
        await store.ping();
        return send(res, 200, { enabled: true, games: LIVE_GAMES });
      } catch {
        return send(res, 503, { enabled: false, error: 'Veritabanı bağlantısı hazır değil.' });
      }
    }

    if ((data.kind === 'create' && data.mode === 'teacher' || typeof data.kind === 'string' && teacherOperations.has(data.kind)) && !teacher) return teacherRequired();
    if ((managing || data.kind === 'delete-teacher-room') && !teacher) return teacherRequired();
    if (!store) return send(res, 503, { error: 'Öğrenci odaları şu anda kullanılamıyor.' });

    if (data.kind === 'teacher-archive-list') {
      const before = data.before;
      if (before !== undefined && (!before || typeof before !== 'object' || Array.isArray(before) ||
        !('id' in before) || typeof before.id !== 'string' || !tournamentId.test(before.id) ||
        !('finishedAt' in before) || typeof before.finishedAt !== 'number' ||
        !Number.isSafeInteger(before.finishedAt) || before.finishedAt < 1)) {
        return send(res, 400, { error: 'Arşiv sayfası geçersiz.' });
      }
      const archives = await store.listArchivedTournaments(before as {id:string;finishedAt:number} | undefined);
      const last = archives.length === ARCHIVE_PAGE_SIZE ? archives.at(-1) : undefined;
      return send(res, 200, { archives, nextBefore:last ? {id:last.id,finishedAt:last.finishedAt} : null });
    }

    if (data.kind === 'publication-list') {
      const rows = await store.listPublications();
      return send(res, 200, { publications: rows.map(row => projectTeacherPublication(row)).filter(item => item !== null) });
    }
    if (data.kind === 'publication-set') {
      if (typeof data.id !== 'string' || !tournamentId.test(data.id) || typeof data.hidden !== 'boolean') {
        return send(res, 400, { error: 'Turnuva veya yayın durumu geçersiz.' });
      }
      const updated = await store.setPublicationHidden(data.id, data.hidden);
      if (!updated) return send(res, 404, { error: 'Yönetilebilir, tamamlanmış bir öğretmen turnuvası bulunamadı.' });
      return send(res, 200, { hidden: data.hidden });
    }
    if (data.kind === 'public-fixtures') {
      const ownIds = normalizeStudentFixtureIds(data.ownIds);
      const directory = await store.listDirectory({ includeManaged: teacher, ownIds });
      return send(res, 200, {
        ...(directory.managed && { managedFixtures: directory.managed.map(row => projectManagedFixture(row)).filter(item => item !== null) }),
        fixtures: directory.fixtures.map(row => projectPublicFixture(row)).filter(item => item !== null),
        ownFixtures: directory.ownFixtures.map(row => projectRememberedStudentFixture(row, ownIds)).filter(item => item !== null),
      });
    }
    if (data.kind === 'create' && Object.hasOwn(data, 'accessKey')) {
      return send(res, 410, { error: 'Eski yönetim anahtarlı sistem kapatıldı. Ana sayfadan öğrenci odası aç.' });
    }
    if (data.kind === 'create') {
      if (typeof data.game !== 'string' || !isBoardGame(data.game) || typeof data.players !== 'number') {
        return send(res, 400, { error: 'Oyun veya oda kapasitesi geçersiz.' });
      }
      const game = data.game, capacity = data.players;
      const label = data.mode === 'teacher' ? undefined : parseStudentLabel(data.name, data.classroom);
      const factory = () => label ? createStudentRoom(game, capacity, Date.now(), label) : createTeacherRoom(game, capacity, Date.now(), data.title);
      if (!await rateCheck('create')) {
        return send(res, 429, { error: 'Bu ağdan çok fazla oda açıldı. Açık bir odaya katıl veya daha sonra dene.' });
      }
      let created = factory();
      for (let attempt = 0; attempt < 4; attempt++) {
        const ok = await store.createRoom(created.state, inviteHash(created.state.studentRoom!.inviteCode));
        if (ok) return send(res, 201, { view: projectLive(created.state, created.token), token: created.token });
        created = factory();
      }
      return send(res, 429, { error: 'Şu anda yeni oda açılamıyor. Açık bir odaya katıl veya biraz sonra dene.' });
    }
    if (data.kind === 'join-room') {
      if (typeof data.code !== 'string' || data.code.length > 12) return send(res, 400, { error: '4 haneli davet kodunu gir.' });
      const code = data.code.replace(/[ -]/gu, '').toUpperCase();
      if (!/^\d{4}$/u.test(code)) return send(res, 400, { error: '4 haneli davet kodunu gir.' });
      const label = parseStudentLabel(data.name, data.classroom);
      if (!await rateCheck('join')) return send(res, 429, { error: 'Çok fazla katılma denemesi oldu. Biraz bekleyip tekrar dene.' });
      for (let attempt = 0; attempt < 5; attempt++) {
        const result = await store.findRoomByInvite(inviteHash(code));
        if (!result) return send(res, 404, { error: 'Bu davet koduyla açık oda bulunamadı.' });
        const joined = joinStudentRoom(result.state, Date.now(), label);
        if (await store.updateRoomStateCAS(result.state.id, joined.state, result.revision)) {
          return send(res, 200, { view: projectLive(joined.state, joined.token), token: joined.token });
        }
      }
      return send(res, 409, { error: 'Oda güncellendi. Tekrar katılmayı dene.' });
    }

    if (typeof data.id !== 'string' || !tournamentId.test(data.id)) return send(res, 400, { error: 'Turnuva bağlantısı geçersiz.' });
    if (data.token !== undefined && (typeof data.token !== 'string' || !capability.test(data.token))) return send(res, 403, { error: 'Bu bağlantının yetkisi geçersiz.' });
    const token = typeof data.token === 'string' ? data.token : undefined;

    if (data.kind === 'delete-teacher-room') {
      if (data.confirm !== true) return send(res, 400, { error: 'Kalıcı silmeyi onayla.' });
      const deleted = await store.deleteTeacherRoom(data.id);
      if (!deleted) return send(res, 404, { error: 'Silinebilir okul turnuvası bulunamadı.' });
      return send(res, 200, { deleted: true });
    }
    if (data.kind === 'archive-match') {
      if (!token && !managing) return send(res, 403, { error: 'Maç notasyonu için oyuncu veya öğretmen bağlantısı gerekli.' });
      if (typeof data.matchId !== 'string' || !/^r[0-9]{1,2}m[0-9]{1,2}$/.test(data.matchId)) {
        return send(res, 400, { error: 'Maç bağlantısı geçersiz.' });
      }
      const result = await store.findRoomById(data.id);
      if (!result) return send(res, 404, { error: 'Turnuva bulunamadı veya bağlantının süresi doldu.' });
      if (requiresTeacherSession(result.state, token) && !teacher) return teacherRequired();
      return send(res, 200, projectChessArchive(result.state, data.matchId, token, managing));
    }
    if (data.kind === 'read') {
      const result = await store.findRoomById(data.id);
      if (result && requiresTeacherSession(result.state, token) && !teacher) return teacherRequired();
      return result ? send(res, 200, { view: projectLive(result.state, token, managing) }) : send(res, 404, { error: 'Turnuva bulunamadı veya bağlantının süresi doldu.' });
    }
    if (typeof data.kind !== 'string' || !operations.has(data.kind) || (!token && !managing)) {
      return send(res, 403, { error: 'Bu işlem için oyuncu veya düzenleyici bağlantısı gerekli.' });
    }
    if (data.kind === 'move' && (typeof data.matchId !== 'string' || !/^r[0-9]{1,2}m[0-9]{1,2}$/.test(data.matchId) || !Number.isSafeInteger(data.revision) ||
      (typeof data.move !== 'number' && typeof data.move !== 'string') || (typeof data.move === 'string' && data.move.length > 24))) {
      return send(res, 400, { error: 'Hamle bilgisi geçersiz.' });
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await store.findRoomById(data.id);
      if (!result) return send(res, 404, { error: 'Turnuva bulunamadı veya bağlantının süresi doldu.' });
      if (requiresTeacherSession(result.state, token) && !teacher) return teacherRequired();
      const next = mutateLive(result.state, {
        kind: data.kind as LiveMutation['kind'], token, member: data.member as string | undefined,
        matchId: data.matchId as string | undefined, revision: data.revision as number | undefined, move: data.move as Action | undefined,
        title: data.title, game: data.game, capacity: data.capacity, name: data.name, classroom: data.classroom,
        winner: data.winner, expectedDecision: data.expectedDecision, expectedStatus: data.expectedStatus,
      }, managing);
      if (next === result.state) return send(res, 200, { view: projectLive(next, token, managing) });
      if (await store.updateRoomStateCAS(data.id, next, result.revision)) {
        return send(res, 200, { view: projectLive(next, token, managing) });
      }
    }
    return send(res, 409, { error: 'Turnuva değişti. Güncel durumu görüp tekrar dene.' });
  } catch (error) {
    if (error instanceof LiveError) return send(res, error.status, { error: error.message });
    // Do not include provider errors, connection strings, body fields or seat tokens in logs.
    console.warn('Live tournament request could not reach its storage.');
    return send(res, 503, { error: 'Canlı turnuva hizmeti şu anda yanıt vermiyor.' });
  }
}
