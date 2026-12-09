import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { createSqliteLiveStore } from './liveStore.ts';
import { createStudentRoom, createTeacherRoom, joinStudentRoom, mutateLive } from './liveTournamentRules.ts';
import { hashTeacherPassword, matchesTeacherSecret } from './teacherSession.ts';

const inviteHash = (code: string) => createHash('sha256').update(code).digest('hex');

test('SQLite live store handles room CRUD, CAS updates, publications, rate limits and atomic teacher setup', async () => {
  const store = createSqliteLiveStore(':memory:');
  await store.ping();
  assert.equal(store.isLocalSqlite, true);
  assert.equal(store.canSetupTeacher(), true);
  assert.equal(store.getTeacherSecret(), undefined);

  const secret = hashTeacherPassword('TestSifre12!');
  assert.equal(store.setupTeacherSecret(secret), true);
  assert.equal(store.canSetupTeacher(), false);
  assert.equal(store.setupTeacherSecret(hashTeacherPassword('AnotherPass1!')), false);
  assert.equal(matchesTeacherSecret('TestSifre12!', store.getTeacherSecret()), true);
  assert.equal(matchesTeacherSecret('WrongPass12!', store.getTeacherSecret()), false);

  for (let i = 0; i < 8; i++) {
    assert.equal(await store.checkRateLimit('203.0.113.1', 'teacher-login', 1_000_000), true);
  }
  assert.equal(await store.checkRateLimit('203.0.113.1', 'teacher-login', 1_000_000), false);
  assert.equal(await store.checkRateLimit('203.0.113.2', 'teacher-login', 1_000_000), true);

  const teacher = createTeacherRoom('chess', 4, Date.now(), 'Okul Turnuvası');
  assert.equal(await store.createRoom(teacher.state, inviteHash(teacher.state.studentRoom!.inviteCode)), true);
  // Duplicate invite code hash must fail cleanly
  const dup = createStudentRoom('mangala', 2);
  assert.equal(await store.createRoom(dup.state, inviteHash(teacher.state.studentRoom!.inviteCode)), false);

  const fetched = await store.findRoomByInvite(inviteHash(teacher.state.studentRoom!.inviteCode));
  assert.ok(fetched);
  const p1 = joinStudentRoom(fetched.state, Date.now(), { name: 'Deniz', classroom: '8-A' });
  const p2 = joinStudentRoom(p1.state, Date.now(), { name: 'Mavi', classroom: '8-B' });
  assert.equal(await store.updateRoomStateCAS(teacher.state.id, p2.state, fetched.revision), true);
  // Stale CAS revision must reject
  assert.equal(await store.updateRoomStateCAS(teacher.state.id, p2.state, fetched.revision), false);

  const latest = await store.findRoomById(teacher.state.id);
  assert.ok(latest);
  const prepared = mutateLive(latest.state, { kind: 'prepare' }, true);
  const started = mutateLive(prepared, { kind: 'start' }, true);
  const m = started.matches[0];
  const finished = mutateLive(started, {
    kind: 'set-result',
    matchId: m.id,
    winner: m.players[0],
    expectedDecision: 0,
    expectedStatus: 'active',
  }, true);
  assert.equal(finished.status, 'finished');
  assert.equal(await store.updateRoomStateCAS(teacher.state.id, finished, latest.revision), true);

  const firstArchive = await store.listArchivedTournaments();
  assert.equal(firstArchive.length, 1);
  assert.equal(firstArchive[0].id, teacher.state.id);
  assert.equal(firstArchive[0].matches[0].winner, m.players[0]);
  assert.equal((await store.listArchivedTournaments(firstArchive[0])).length, 0);
  for (const privateField of ['inviteCode','hostHash','playerHashes','moves','studentLabels','teacherTitle','Deniz','8-A']) {
    assert.equal(JSON.stringify(firstArchive[0]).includes(privateField), false);
  }
  assert.equal(await store.updateRoomStateCAS(teacher.state.id, finished, latest.revision), false);
  assert.equal((await store.listArchivedTournaments())[0].finishedAt, firstArchive[0].finishedAt);

  const dir = await store.listDirectory({ includeManaged: true, ownIds: [] });
  assert.equal(dir.managed?.length, 1);
  assert.equal(dir.fixtures.length, 1);
  assert.equal(await store.setPublicationHidden(teacher.state.id, true), true);
  const hiddenDir = await store.listDirectory({ includeManaged: true, ownIds: [] });
  assert.equal(hiddenDir.fixtures.length, 0);
  assert.equal((await store.listPublications()).length, 1);
  const later = teacher.state.expiresAt + 1;
  const nextRoom = createStudentRoom('mangala',2,later);
  assert.equal(await store.createRoom(nextRoom.state, inviteHash(nextRoom.state.studentRoom!.inviteCode), later),true);
  assert.equal(await store.findRoomById(teacher.state.id,later),undefined);
  assert.equal((await store.listArchivedTournaments()).length,1);
  assert.equal(await store.deleteTeacherRoom(teacher.state.id), true);
  assert.equal((await store.listArchivedTournaments()).length,0);
  assert.equal(await store.findRoomById(teacher.state.id), undefined);
});

test('live-tournament API works end-to-end with local SQLite and iframe partitioned cookies', async () => {
  const prevCwd = process.cwd();
  const prevSecret = process.env.TEACHER_PANEL_SECRET;
  const prevDb = process.env.LIVE_DATABASE_URL;
  const prevVercel = process.env.VERCEL;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oyun-kulubu-live-'));
  delete process.env.TEACHER_PANEL_SECRET;
  delete process.env.LIVE_DATABASE_URL;
  delete process.env.VERCEL;

  try {
    process.chdir(tempDir);
    const { default: handler } = await import(`../api/live-tournament.ts?isolated=${Date.now()}`);

    const invoke = async (
      payload: unknown,
      extraHeaders: Record<string, string> = {},
    ): Promise<{ status: number; json: Record<string, unknown>; setCookie?: string }> => {
      const body = JSON.stringify(payload);
      const req = Readable.from([Buffer.from(body)]) as IncomingMessage;
      req.method = 'POST';
      req.headers = {
        'content-type': 'application/json',
        'content-length': String(Buffer.byteLength(body)),
        host: 'app.example.test',
        origin: 'https://app.example.test',
        'x-forwarded-proto': 'https',
        'sec-fetch-site': 'same-origin',
        ...extraHeaders,
      };
      let statusCode = 200;
      const headers = new Map<string, string>();
      const chunks: string[] = [];
      const res = {
        get statusCode() { return statusCode; },
        set statusCode(v: number) { statusCode = v; },
        setHeader(k: string, v: string) { headers.set(k.toLowerCase(), String(v)); },
        end(chunk?: string) { if (chunk) chunks.push(chunk); },
      } as unknown as ServerResponse;

      await handler(req, res);
      return {
        status: statusCode,
        json: JSON.parse(chunks.join('')) as Record<string, unknown>,
        setCookie: headers.get('set-cookie'),
      };
    };

    const crossSite = await invoke({ kind: 'teacher-session' }, { 'sec-fetch-site': 'cross-site' });
    assert.equal(crossSite.status, 403);

    const beforeSetup = await invoke({ kind: 'teacher-session' });
    assert.equal(beforeSetup.status, 200);
    assert.deepEqual(beforeSetup.json, { authorized: false, configured: false, canSetup: true });

    const setup = await invoke({ kind: 'teacher-setup', code: 'GuvenliSifre123!' });
    assert.equal(setup.status, 200);
    assert.equal(setup.json.authorized, true);
    assert.match(setup.setCookie ?? '', /^__Host-oyun-ogretmen=.*; HttpOnly; Secure; SameSite=None; Partitioned$/);
    const cookiePair = setup.setCookie!.split(';')[0];

    const sessionOk = await invoke({ kind: 'teacher-session' }, { cookie: cookiePair });
    assert.deepEqual(sessionOk.json, { authorized: true, configured: true, canSetup: false });

    const avail = await invoke({ kind: 'availability' });
    assert.equal(avail.status, 200);
    assert.equal(avail.json.enabled, true);

    const unauthTeacherRoom = await invoke({ kind: 'create', game: 'chess', players: 4, mode: 'teacher', title: 'Test' });
    assert.equal(unauthTeacherRoom.status, 401);

    assert.equal((await invoke({kind:'teacher-archive-list'})).status,401);
    const emptyArchive=await invoke({kind:'teacher-archive-list'},{cookie:cookiePair});
    assert.equal(emptyArchive.status,200);
    assert.deepEqual(emptyArchive.json,{archives:[],nextBefore:null});
    assert.equal((await invoke({kind:'teacher-archive-list',before:{id:'invalid',finishedAt:6}},{cookie:cookiePair})).status,400);

    const createdRoom = await invoke({ kind: 'create', game: 'chess', players: 4, mode: 'teacher', title: 'Sınıf Kupası' }, { cookie: cookiePair });
    assert.equal(createdRoom.status, 201);
    const view = createdRoom.json.view as { id: string; inviteCode: string };
    assert.match(view.inviteCode, /^\d{4}$/);

    const joined = await invoke({ kind: 'join-room', code: view.inviteCode, name: 'Ali', classroom: '7-A' });
    assert.equal(joined.status, 200);
  } finally {
    process.chdir(prevCwd);
    if (prevSecret !== undefined) process.env.TEACHER_PANEL_SECRET = prevSecret;
    if (prevDb !== undefined) process.env.LIVE_DATABASE_URL = prevDb;
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
