import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieHeader, createTeacherCookie, hasTeacherSession, matchesTeacherSecret, TEACHER_TTL } from './teacherSession.ts';
import { createStudentRoom, createTeacherRoom, joinStudentRoom, requiresTeacherSession } from './liveTournamentRules.ts';

const secret='test_'+'a'.repeat(32);

test('teacher login rejects student codes and missing configuration',()=>{
  assert.ok(matchesTeacherSecret(secret,secret));
  assert.ok(matchesTeacherSecret(' '+secret+' ',secret));
  assert.equal(matchesTeacherSecret('1234',secret),false);
  assert.equal(matchesTeacherSecret(secret,undefined),false);
  assert.equal(matchesTeacherSecret(secret,'1234'),false);
});

test('teacher cookie has safe flags, expires and rejects forgery or secret rotation',()=>{
  const now=Date.now();
  const header=createTeacherCookie(secret,now);
  const value=header.split(';')[0];
  assert.match(header,/; HttpOnly; Secure; SameSite=Strict$/);
  assert.match(cookieHeader(),/Max-Age=0/);
  assert.ok(hasTeacherSession('other=abc; '+value,secret,now));
  assert.equal(hasTeacherSession(value,secret,now+TEACHER_TTL*1000),false);
  assert.equal(hasTeacherSession(value,secret+'1',now),false);
  assert.equal(hasTeacherSession(value.slice(0,-1)+(value.endsWith('a')?'b':'a'),secret,now),false);
  assert.equal(hasTeacherSession(cookieHeader().split(';')[0],secret,now),false);
});

test('only the organizer of a teacher room additionally needs a teacher session',()=>{
  const teacher=createTeacherRoom('chess',3);
  const player=joinStudentRoom(teacher.state,Date.now(),{name:'Deneme',classroom:'8-A'});
  const student=createStudentRoom('chess',3);
  assert.equal(requiresTeacherSession(player.state,teacher.token),true);
  assert.equal(requiresTeacherSession(player.state,player.token),false);
  assert.equal(requiresTeacherSession(player.state),false);
  assert.equal(requiresTeacherSession(student.state,student.token),false);
});
