import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import test from 'node:test';
import { classroomApi, setupClassroom, type ClassroomDatabase } from './classroom';
import type { ClassroomReport } from '../src/classroom/protocol';

test('Classroom roles, student result ownership, deduplication and credential revocation', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    const db: ClassroomDatabase = { query: <T,>(statement: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(statement).all(...params) as T[] };
    setupClassroom(db);
    const host = 'https://zekalig.example';
    const password = 'test-only-' + randomUUID();
    const call = (path: string, data?: object, cookie?: string, origin = host, secret = password) =>
      classroomApi(new Request(host + '/api/classroom/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
        body: data ? JSON.stringify(data) : undefined,
      }), db, secret, 'test-ip');
    const cookieOf = (response: Response) => {
      const header = response.headers.get('Set-Cookie');
      assert.match(header ?? '', /HttpOnly; SameSite=Strict; Max-Age=28800; Secure/);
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
