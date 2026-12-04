import assert from 'node:assert/strict';
import { pbkdf2Sync, randomUUID } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import test from 'node:test';
import { classroomApi, readSession } from './classroom';
import { sqliteClassroom } from './classroomStore';
import { GameRoom, gameRoomRequest, type RoomStorage, type RoomTransaction } from './gameRooms';
import type { ClassroomReport } from '../src/classroom/protocol';

test('Classroom roles, student result ownership, deduplication and credential revocation', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const store = sqliteClassroom({ query: <T,>(statement: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(statement).all(...params) as T[] });
    const host = 'https://zekalig.example';
    const password = 'test-only-' + randomUUID();
    const call = (path: string, data?: object, cookie?: string, origin = host, secret = password) =>
      classroomApi(new Request(host + '/api/classroom/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
        body: data ? JSON.stringify(data) : undefined,
      }), store, secret, 'test-ip');
    const cookieOf = (response: Response) => {
      const header = response.headers.get('Set-Cookie');
      assert.match(header ?? '', /HttpOnly; SameSite=None; Max-Age=28800; Secure; Partitioned/);
      return header!.split(';')[0];
    };

    assert.equal((await call('report')).status, 403);
    assert.equal((await call('teacher-login', { password }, undefined, host, '')).status, 503);
    assert.equal((await call('teacher-login', { password }, undefined, 'https://other.example')).status, 403);
    assert.equal((await call('teacher-login', { password: 'incorrect' })).status, 401);
    const teacher = cookieOf(await call('teacher-login', { password }));
    const response = await call('students', { name: 'Deneme' }, teacher);
    assert.equal(response.status, 201);
    const { student, code } = await response.json();
    const learner = cookieOf(await call('student-login', { code }));
    assert.equal((await call('report', undefined, learner)).status, 403);
    assert.equal((await call('students', { name: 'Yasak' }, learner)).status, 403);
    const result = { id: randomUUID().replaceAll('-', ''), game: 'rebus', outcome: 'solved', mode: 'puzzle' };
    assert.equal((await call('results', { ...result, studentId: 'another' }, learner)).status, 403);
    assert.equal((await call('results', { ...result, mode: 'solo', studentId: student.id }, learner)).status, 400);
    assert.equal((await call('results', { ...result, studentId: student.id }, learner)).status, 200);
    assert.equal((await call('results', { ...result, studentId: student.id }, learner)).status, 200);
    const report: ClassroomReport = await (await call('report', undefined, teacher)).json();
    assert.equal(report.students.length, 1);
    assert.deepEqual({ id: report.students[0].id, name: report.students[0].name }, student);
    assert.ok(report.students[0].lastLoginAt);
    assert.equal(report.totals[0].count, 1);
    assert.equal(report.latest[0].id, result.id);
    const renewal = await call('renew-code', { id: student.id }, teacher);
    assert.equal(renewal.status, 200);
    assert.equal((await call('student-login', { code })).status, 401);
    assert.equal((await call('results', { ...result, studentId: student.id }, learner)).status, 401);
    assert.equal((await call('report', undefined, teacher, host, password + 'new')).status, 403);
    await call('logout', {}, teacher);
    assert.equal((await call('report', undefined, teacher)).status, 403);
    for (let attempt = 0; attempt < 10; attempt++) await call('teacher-login', { password: 'incorrect' });
    assert.equal((await call('teacher-login', { password })).status, 429);
  } finally { sqlite.close(); }
});

test('Public setup stays closed and previously stored teacher credentials still work', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const store = sqliteClassroom({ query: <T,>(statement: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(statement).all(...params) as T[] });
    const host = 'https://zekalig.example';
    const call = (path: string, data?: object, bearer?: string, secret?: string) =>
      classroomApi(new Request(host + '/api/classroom/' + path, {
        method: data ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          Origin: host,
          ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      }), store, secret, 'test-ip-setup');

    const initialSession = await (await call('session')).json();
    assert.equal(initialSession.configured, false);
    assert.equal(initialSession.session, null);
    assert.equal((await call('teacher-setup', { password: 'VisitorPassword2026' })).status, 410);
    assert.equal(await store.getTeacherCredential(), undefined);

    const visitor = await (await call('student-direct-login', { name: 'Deneme Öğrenci' })).json();
    assert.equal(visitor.session.role, 'student');
    assert.equal((await call('teacher-setup', { password: 'VisitorPassword2026' }, visitor.token)).status, 410);
    assert.equal((await call('report', undefined, visitor.token)).status, 403);

    const password = 'TestEski8';
    const salt = Buffer.alloc(16, 7);
    const hash = pbkdf2Sync(password, salt, 100_000, 32, 'sha256').toString('hex');
    const credential = `pbkdf2$${salt.toString('hex')}$${hash}`;
    sqlite.prepare("INSERT INTO settings(key, value) VALUES ('teacher_credential', ?)").run(credential);

    assert.equal((await (await call('session')).json()).configured, true);
    assert.equal((await call('teacher-setup', { password: 'VisitorPassword2026' }, visitor.token)).status, 410);
    assert.equal(await store.getTeacherCredential(), credential);
    const login = await call('teacher-login', { password });
    assert.equal(login.status, 200);
    const teacher = await login.json();
    assert.equal(teacher.session.role, 'teacher');
    assert.equal((await call('report', undefined, teacher.token)).status, 200);

    // An owner can carry a previous password into a deployment as a runtime secret.
    assert.equal((await call('teacher-login', { password }, undefined, password)).status, 200);
  } finally { sqlite.close(); }
});

test('Direct student login without teacher codes and online room create/join/move', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const store = sqliteClassroom({ query: <T,>(statement: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(statement).all(...params) as T[] });
    const host = 'https://zekalig.example';
    const call = (path: string, data?: object, bearer?: string, secret?: string) =>
      classroomApi(new Request(host + '/api/classroom/' + path, {
        method: data ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          Origin: host,
          ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      }), store, secret, 'test-ip-direct');

    // Reject empty or 1-char name
    assert.equal((await call('student-direct-login', { name: 'A' })).status, 400);

    // Direct login succeeds even without teacher password configured
    const firstRes = await call('student-direct-login', { name: 'Zeynep Yılmaz', classroom: '6-A' });
    assert.equal(firstRes.status, 200);
    const first = await firstRes.json();
    assert.equal(first.session.role, 'student');
    assert.equal(first.session.name, 'Zeynep Yılmaz (6-A)');
    assert.match(first.token, /^[a-f0-9]{64}$/);

    // Session endpoint recognizes student Bearer token
    const sessionCheck = await (await call('session', undefined, first.token)).json();
    assert.equal(sessionCheck.session.role, 'student');
    assert.equal(sessionCheck.session.id, first.session.id);

    // Saving a game result works for direct student
    const saveRes = await call('results', {
      id: 'online-A1B2C3D4E5',
      studentId: first.session.id,
      game: 'mangala',
      outcome: 'win',
      mode: 'online',
    }, first.token);
    assert.equal(saveRes.status, 200);

    const statsRes = await call('my-stats', undefined, first.token);
    assert.equal(statsRes.status, 200);
    assert.deepEqual(await statsRes.json(), { total: 1, wins: 1, solved: 0 });

    // Re-entering with same name/class reuses the student record
    const secondRes = await call('student-direct-login', { name: 'zeynep yılmaz', classroom: '6-a' });
    assert.equal(secondRes.status, 200);
    const second = await secondRes.json();
    assert.equal(second.session.id, first.session.id);

    const password = 'DenemeOgretmen2026';
    const teacher = await (await call('teacher-login', { password }, undefined, password)).json();
    const opponent = await (await call('student-direct-login', { name: 'Deneme Oyuncusu' })).json();
    const identify = async (request: Request) => {
      const session = await readSession(request, store);
      return session?.role === 'student' ? session.id : null;
    };

    // Online games are observed by the teacher without sharing player credentials.
    const roomData = new Map<string, unknown>();
    const rooms = {
      getByName(code: string) {
        const storage: Pick<RoomStorage, 'transaction' | 'deleteAll'> = {
          async transaction<T>(cb: (tx: RoomTransaction) => Promise<T>): Promise<T> {
            return cb({
              async get<V>() { return roomData.get(code) as V | undefined; },
              async put(_key, val) { roomData.set(code, val); },
              async setAlarm() {},
            });
          },
          async deleteAll() { roomData.delete(code); },
        };
        return new GameRoom({ storage, track: store.recordRoom });
      },
    };
    const createRes = await gameRoomRequest(new Request(host + '/api/game-rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: host,
        'X-Zekalig-Classroom-Authorization': `Bearer ${first.token}`, 'X-Zekalig-Student-Id': 'forged' },
      body: JSON.stringify({ game: 'chess' }),
    }), rooms, identify);
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.match(created.room.code, /^[A-F0-9]{10}$/);
    assert.equal(created.side, 0);

    const joinRes = await gameRoomRequest(new Request(`${host}/api/game-rooms/${created.room.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: host,
        'X-Zekalig-Classroom-Authorization': `Bearer ${opponent.token}` },
      body: JSON.stringify({}),
    }), rooms, identify);
    assert.equal(joinRes.status, 200);
    const joined = await joinRes.json();
    assert.equal(joined.room.ready, true);
    assert.equal(joined.side, 1);

    let report: ClassroomReport = await (await call('report', undefined, teacher.token, password)).json();
    assert.deepEqual(report.rooms[0].studentIds, [first.session.id, opponent.session.id]);
    assert.equal(report.rooms[0].ready, true);
    assert.equal(report.rooms[0].outcome, null);
    assert.ok(report.students.every(student => student.lastLoginAt));

    const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
    for (const [revision, move] of moves.entries()) {
      const token = revision % 2 ? joined.token : created.token;
      const moveRes = await gameRoomRequest(new Request(`${host}/api/game-rooms/${created.room.code}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: host, Authorization: `Bearer ${token}` },
        body: JSON.stringify({ move, revision }),
      }), rooms);
      assert.equal(moveRes.status, 200);
    }
    // A delayed room update must not replace the final match state.
    await store.recordRoom(report.rooms[0]);
    report = await (await call('report', undefined, teacher.token, password)).json();
    assert.equal(report.rooms.length, 1);
    assert.equal(report.rooms[0].outcome, 1);
    assert.equal(report.rooms[0].moveCount, 4);
    assert.equal(report.rooms[0].code, created.room.code);
    assert.doesNotMatch(JSON.stringify(report.rooms), /"tokens?"|"moves"/);
    assert.equal((await call('report', undefined, first.token)).status, 403);
  } finally { sqlite.close(); }
});

