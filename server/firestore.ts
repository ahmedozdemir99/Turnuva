import { FieldPath, FieldValue, Firestore } from '@google-cloud/firestore';
import type { ClassroomReport, GameResult, RoomActivity } from '../src/classroom/protocol.ts';
import type { ClassroomStore, StoredSession } from '../worker/classroomStore.ts';
import type { Tournament } from '../src/types/tournament.ts';
import { GameRoom, type RoomStorage } from '../worker/gameRooms.ts';

type StudentDocument = {
  name: string;
  code: string;
  tally?: Record<string, number>;
  lastLoginAt?: number;
};
type SessionDocument = {
  role: StoredSession['role'];
  studentId: string | null;
  studentCode: string | null;
  revision: string;
  expires: number;
};

export function firestoreStores(projectId: string, databaseId?: string) {
  const firestore = new Firestore({ projectId, databaseId });
  const school = firestore.collection('zekalig').doc('school');
  const students = school.collection('students');
  const sessions = school.collection('sessions');
  const attempts = school.collection('loginAttempts');
  const results = school.collection('results');
  const tournaments = school.collection('tournaments');
  const rooms = school.collection('rooms');
  const activity = school.collection('roomActivity');
  const studentCount = school.collection('settings').doc('studentCount');

  const classroom: ClassroomStore = {
    countAttempt(id, at, expires) {
      const ref = attempts.doc(id);
      return firestore.runTransaction(async transaction => {
        const previous = (await transaction.get(ref)).data();
        const active = previous && previous.expires > at;
        const count = active ? previous.count + 1 : 1;
        const end = active ? previous.expires : expires;
        transaction.set(ref, { count, expires: end, expiresAt: new Date(end) });
        return count as number;
      });
    },
    async findStudent(code) {
      const [match] = (await students.where('code', '==', code).limit(1).get()).docs;
      return match ? { id: match.id, name: match.get('name'), code } : undefined;
    },
    async findOrCreateDirectStudent(name) {
      const normalized = name.trim().toLocaleLowerCase('tr-TR');
      const existing = (await students.where('directKey', '==', normalized).limit(1).get()).docs[0];
      if (existing) {
        return { id: existing.id, name: existing.get('name'), code: existing.get('code') };
      }
      const id = crypto.randomUUID();
      const code = `direct:${id}`;
      const created = await firestore.runTransaction(async transaction => {
        const count = (await transaction.get(studentCount)).get('count') ?? 0;
        if (count >= 500) return false;
        transaction.create(students.doc(id), { name, code, directKey: normalized });
        transaction.set(studentCount, { count: count + 1 });
        return true;
      });
      return created ? { id, name, code } : undefined;
    },
    openSession(token, revision, expires, student) {
      return firestore.runTransaction(async transaction => {
        if (student && (await transaction.get(students.doc(student.id))).get('code') !== student.code) return false;
        const record: SessionDocument = {
          role: student ? 'student' : 'teacher', studentId: student?.id ?? null,
          studentCode: student?.code ?? null, revision, expires,
        };
        transaction.create(sessions.doc(token), { ...record, expiresAt: new Date(expires) });
        if (student) transaction.update(students.doc(student.id), { lastLoginAt: Date.now() });
        return true;
      });
    },
    async readSession(token, revision, at) {
      const session = (await sessions.doc(token).get()).data() as SessionDocument | undefined;
      if (!session || session.expires <= at || session.role !== 'teacher' || session.revision !== revision) return undefined;
      return { role: 'teacher', studentId: null, name: null };
    },
    async readStudentSession(token, at) {
      const session = (await sessions.doc(token).get()).data() as SessionDocument | undefined;
      if (!session || session.expires <= at || session.role !== 'student' || !session.studentId) return undefined;
      const student = (await students.doc(session.studentId).get()).data() as StudentDocument | undefined;
      if (!student || student.code !== session.studentCode) return undefined;
      return { role: 'student', studentId: session.studentId, name: student.name };
    },
    async closeSession(token) { await sessions.doc(token).delete(); },
    addStudent(student, code) {
      return firestore.runTransaction(async transaction => {
        const count = (await transaction.get(studentCount)).get('count') ?? 0;
        if (count >= 500) return false;
        transaction.create(students.doc(student.id), { name: student.name, code });
        transaction.set(studentCount, { count: count + 1 });
        return true;
      });
    },
    renewCode(id, code) {
      if (!/^[a-f0-9-]{36}$/.test(id)) return Promise.resolve(undefined);
      const ref = students.doc(id);
      return firestore.runTransaction(async transaction => {
        const student = await transaction.get(ref);
        if (!student.exists) return undefined;
        transaction.update(ref, { code });
        return { id, name: student.get('name') };
      });
    },
    async addResult(studentId, result, at) {
      const batch = firestore.batch();
      batch.create(results.doc(`${studentId}_${result.id}`), { ...result, studentId, at });
      batch.update(students.doc(studentId),
        new FieldPath('tally', `${result.game}:${result.mode}:${result.outcome}`), FieldValue.increment(1));
      try { await batch.commit(); }
      catch (error) {
        if ((error as { code?: number }).code !== 6) throw error; // ALREADY_EXISTS: same result was submitted before.
      }
    },
    async studentStats(studentId) {
      const snap = await students.doc(studentId).get();
      const tally = (snap.data() as StudentDocument | undefined)?.tally ?? {};
      let total = 0;
      let wins = 0;
      let solved = 0;
      for (const [key, count] of Object.entries(tally)) {
        const outcome = key.split(':')[2];
        total += count;
        if (outcome === 'win') wins += count;
        if (outcome === 'solved') solved += count;
      }
      return { total, wins, solved };
    },
    recordRoom(room) {
      const document = activity.doc(room.code);
      return firestore.runTransaction(async transaction => {
        const previous = (await transaction.get(document)).data() as RoomActivity | undefined;
        if (previous && (previous.updatedAt > room.updatedAt ||
          previous.moveCount + Number(previous.ready) > room.moveCount + Number(room.ready))) return;
        transaction.set(document, room);
      });
    },
    async report() {
      const [roster, recent, recentRooms] = await Promise.all([
        students.orderBy('name').get(), results.orderBy('at', 'desc').limit(100).get(),
        activity.orderBy('updatedAt', 'desc').limit(100).get(),
      ]);
      return {
        students: roster.docs.map(row => ({ id: row.id, name: row.get('name'), lastLoginAt: row.get('lastLoginAt') })),
        rooms: recentRooms.docs.map(row => row.data() as RoomActivity),
        totals: roster.docs.flatMap(row => {
          const { tally } = row.data() as StudentDocument;
          return Object.entries(tally ?? {}).map(([key, count]) => {
            const [game, mode, outcome] = key.split(':') as [GameResult['game'], GameResult['mode'], GameResult['outcome']];
            return { studentId: row.id, game, mode, outcome, count };
          });
        }),
        latest: recent.docs.map(row => row.data() as ClassroomReport['latest'][number]),
      };
    },
    async getTeacherCredential() {
      const snap = await school.collection('settings').doc('teacherCredential').get();
      const value = snap.get('hash');
      return typeof value === 'string' && value ? value : undefined;
    },
  };

  const tournamentRef = (id: string) => tournaments.doc(Buffer.from(id).toString('base64url'));
  return {
    classroom,
    rooms: {
      getByName(code: string) {
        const ref = rooms.doc(code);
        const storage: Pick<RoomStorage, 'transaction' | 'deleteAll'> = {
          transaction(callback) {
            return firestore.runTransaction(async transaction => {
              const document = (await transaction.get(ref)).data();
              let state: unknown = document && document.expires > Date.now() ? document.state : undefined;
              let expires: number = document?.expires ?? 0;
              let changed = false;
              const response = await callback({
                async get<T>() { return state as T | undefined; },
                async put(_key, value) { state = value; changed = true; },
                async setAlarm(time) { expires = time; changed = true; },
              });
              if (changed) transaction.set(ref, { state, expires, expiresAt: new Date(expires) });
              return response;
            });
          },
          async deleteAll() { await ref.delete(); },
        };
        return new GameRoom({ storage, track: classroom.recordRoom });
      },
    },
    async listTournaments() {
      return (await tournaments.orderBy('createdAt', 'desc').get()).docs.map(row => row.data() as Tournament);
    },
    async saveTournament(tournament: Tournament) {
      await tournamentRef(tournament.id).set(tournament, { merge: false });
    },
    async deleteTournament(id: string) { await tournamentRef(id).delete(); },
  };
}
