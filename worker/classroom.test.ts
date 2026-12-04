import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import test from 'node:test';
import { classroomApi } from './classroom';
import { sqliteClassroom } from './classroomStore';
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
    assert.deepEqual(report.students, [student]);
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

test('First-run teacher password bootstrap and Bearer token authentication', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const store = sqliteClassroom({ query: <T,>(statement: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(statement).all(...params) as T[] });
    const host = 'https://zekalig.example';
    const call = (path: string, data?: object, bearer?: string) =>
      classroomApi(new Request(host + '/api/classroom/' + path, {
        method: data ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          Origin: host,
          ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      }), store, undefined, 'test-ip-setup');

    const initialSession = await (await call('session')).json();
    assert.equal(initialSession.configured, true);
    assert.equal(initialSession.needsSetup, true);
    assert.equal(initialSession.session, null);

    // Reject weak password (< 8 chars)
    assert.equal((await call('teacher-setup', { password: '123' })).status, 400);

    // Claim initial teacher password
    const setupRes = await call('teacher-setup', { password: 'SinifOgretmeni2026' });
    assert.equal(setupRes.status, 201);
    const setupData = await setupRes.json();
    assert.equal(setupData.session.role, 'teacher');
    assert.match(setupData.token, /^[a-f0-9]{64}$/);

    // Second setup attempt must be rejected
    assert.equal((await call('teacher-setup', { password: 'BaskaSifre123' })).status, 409);

    // Bearer token authenticates teacher routes
    const reportRes = await call('report', undefined, setupData.token);
    assert.equal(reportRes.status, 200);

    // Login with claimed password succeeds
    const loginRes = await call('teacher-login', { password: 'SinifOgretmeni2026' });
    assert.equal(loginRes.status, 200);
  } finally { sqlite.close(); }
});
