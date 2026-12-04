import type { ClassroomReport, GameResult, Student } from '../src/classroom/protocol';

export type StoredSession = {
  role: 'teacher' | 'student';
  studentId: string | null;
  name: string | null;
};

export interface ClassroomStore {
  countAttempt(id: string, at: number, expires: number): Promise<number>;
  findStudent(code: string): Promise<(Student & { code: string }) | undefined>;
  findOrCreateDirectStudent(name: string): Promise<(Student & { code: string }) | undefined>;
  openSession(token: string, revision: string, expires: number, student?: Student & { code: string }): Promise<boolean>;
  readSession(token: string, revision: string, at: number): Promise<StoredSession | undefined>;
  readStudentSession(token: string, at: number): Promise<StoredSession | undefined>;
  closeSession(token: string): Promise<void>;
  addStudent(student: Student, code: string): Promise<boolean>;
  renewCode(id: string, code: string): Promise<Student | undefined>;
  addResult(studentId: string, result: GameResult, at: number): Promise<void>;
  report(): Promise<ClassroomReport>;
  getTeacherCredential(): Promise<string | undefined>;
  setTeacherCredential(hash: string): Promise<boolean>;
}

type Value = string | number | null;
export interface ClassroomDatabase {
  query<T = Record<string, Value>>(statement: string, ...bindings: Value[]): T[];
}

export function sqliteClassroom(db: ClassroomDatabase): ClassroomStore {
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
  db.query('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');

  return {
    async countAttempt(id, at, expires) {
      db.query('DELETE FROM attempts WHERE expires <= ?', at);
      return db.query<{ count: number }>(`INSERT INTO attempts(id, count, expires) VALUES (?, 1, ?)
        ON CONFLICT(id) DO UPDATE SET count = count + 1 RETURNING count`, id, expires)[0].count;
    },
    async findStudent(code) {
      return db.query<Student & { code: string }>('SELECT id, name, code FROM students WHERE code = ?', code)[0];
    },
    async findOrCreateDirectStudent(name) {
      const existing = db.query<Student & { code: string }>(
        "SELECT id, name, code FROM students WHERE LOWER(name) = LOWER(?) AND code LIKE 'direct:%' LIMIT 1",
        name
      )[0];
      if (existing) return existing;
      const id = crypto.randomUUID();
      const code = `direct:${id}`;
      const inserted = db.query<{ id: string }>(
        `INSERT INTO students(id, name, code)
         SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM students) < 500 RETURNING id`,
        id, name, code
      );
      if (!inserted.length) return undefined;
      return { id, name, code };
    },
    async openSession(token, revision, expires, student) {
      db.query('DELETE FROM sessions WHERE expires <= ?', Date.now());
      if (!student) {
        db.query("DELETE FROM sessions WHERE role = 'teacher' AND revision != ?", revision);
      } else if (!db.query('SELECT id FROM students WHERE id = ? AND code = ?', student.id, student.code).length) {
        return false;
      }
      db.query('INSERT INTO sessions(token, role, studentId, expires, revision) VALUES (?, ?, ?, ?, ?)',
        token, student ? 'student' : 'teacher', student?.id ?? null, expires, student ? student.code : revision);
      return true;
    },
    async readSession(token, revision, at) {
      return db.query<StoredSession>(`SELECT sessions.role, studentId, students.name
        FROM sessions LEFT JOIN students ON students.id = sessions.studentId
        WHERE token = ? AND expires > ? AND sessions.role = 'teacher' AND revision = ?`, token, at, revision)[0];
    },
    async readStudentSession(token, at) {
      return db.query<StoredSession>(`SELECT sessions.role, studentId, students.name
        FROM sessions INNER JOIN students ON students.id = sessions.studentId
        WHERE token = ? AND expires > ? AND sessions.role = 'student' AND students.code = sessions.revision`, token, at)[0];
    },
    async closeSession(token) {
      db.query('DELETE FROM sessions WHERE token = ?', token);
    },
    async addStudent(student, code) {
      return db.query(`INSERT INTO students(id, name, code)
        SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM students) < 500 RETURNING id`, student.id, student.name, code).length > 0;
    },
    async renewCode(id, code) {
      const [student] = db.query<Student>('UPDATE students SET code = ? WHERE id = ? RETURNING id, name', code, id);
      if (student) db.query('DELETE FROM sessions WHERE studentId = ?', id);
      return student;
    },
    async addResult(studentId, { id, game, outcome, mode }, at) {
      db.query(`INSERT INTO results(studentId, id, game, outcome, mode, at) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(studentId, id) DO NOTHING`, studentId, id, game, outcome, mode, at);
    },
    async report() {
      return {
        students: db.query('SELECT id, name FROM students ORDER BY name, id'),
        totals: db.query('SELECT studentId, game, outcome, mode, COUNT(*) AS count FROM results GROUP BY studentId, game, outcome, mode'),
        latest: db.query('SELECT studentId, id, game, outcome, mode, at FROM results ORDER BY at DESC LIMIT 100'),
      };
    },
    async getTeacherCredential() {
      const row = db.query<{ value: string }>(
        "SELECT value FROM settings WHERE key = 'teacher_credential'"
      )[0];
      return row?.value || undefined;
    },
    async setTeacherCredential(hash) {
      return db.query<{ key: string }>(
        "INSERT INTO settings(key, value) VALUES ('teacher_credential', ?) ON CONFLICT(key) DO NOTHING RETURNING key",
        hash
      ).length > 0;
    },
  };
}
