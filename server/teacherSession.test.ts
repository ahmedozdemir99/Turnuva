import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieHeader, createTeacherCookie, hasTeacherSession, matchesTeacherSecret, TEACHER_TTL } from './teacherSession.ts';
import { createStudentRoom, createTeacherRoom, joinStudentRoom, requiresTeacherSession } from './liveTournamentRules.ts';

const password='m6jA2s8h!x+';
const secret=password+':'+'a'.repeat(43);

test('teacher login rejects student codes and missing configuration',()=>{
  assert.ok(matchesTeacherSecret(password,secret));
  assert.equal(matchesTeacherSecret(' '+password+' ',secret),false);
  assert.equal(matchesTeacherSecret(password.slice(0,-1),secret),false);
  assert.equal(matchesTeacherSecret('a'.repeat(43),secret),false);
  assert.equal(matchesTeacherSecret('a'.repeat(43),'a'.repeat(43)),false);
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
  assert.equal(hasTeacherSession(value,password+':'+'b'.repeat(43),now),false);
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

test('scrypt teacher setup secrets verify passwords and support partitioned iframe cookies',async()=>{
  const {hashTeacherPassword}=await import('./teacherSession.ts');
  const stored=hashTeacherPassword(password);
  assert.ok(stored.startsWith('scrypt$'));
  assert.equal(matchesTeacherSecret(password,stored),true);
  assert.equal(matchesTeacherSecret(password+'x',stored),false);
  const partitionedCookie=createTeacherCookie(stored,Date.now(),{partitioned:true,secure:true});
  assert.match(partitionedCookie,/; HttpOnly; Secure; SameSite=None; Partitioned$/);
  const pair=partitionedCookie.split(';')[0];
  assert.equal(hasTeacherSession(pair,stored),true);
  const localHttpCookie=createTeacherCookie(stored,Date.now(),{secure:false});
  assert.match(localHttpCookie,/^oyun-ogretmen=.*; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax$/);
  assert.equal(hasTeacherSession(localHttpCookie.split(';')[0],stored,Date.now(),false),false);
  assert.equal(hasTeacherSession(localHttpCookie.split(';')[0],stored,Date.now(),true),true);
});
