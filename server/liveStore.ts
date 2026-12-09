import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { neon } from '@neondatabase/serverless';
import type { FixtureDirectoryRow, LiveState } from './liveTournamentRules.ts';
import { PUBLIC_FIXTURE_LIMIT } from '../src/live/publicFixtures.ts';

export type RateAction = 'create' | 'join' | 'teacher-login';

export interface LiveStore {
  readonly isLocalSqlite: boolean;
  ping(): Promise<void>;
  getTeacherSecret(): string | undefined;
  canSetupTeacher(): boolean;
  setupTeacherSecret(formattedSecret: string): boolean;
  checkRateLimit(ip: string, action: RateAction, now?: number): Promise<boolean>;
  listPublications(now?: number): Promise<FixtureDirectoryRow[]>;
  setPublicationHidden(id: string, hidden: boolean, now?: number): Promise<boolean>;
  listDirectory(options: {
    now?: number;
    includeManaged: boolean;
    ownIds: readonly string[];
  }): Promise<{
    managed?: FixtureDirectoryRow[];
    fixtures: FixtureDirectoryRow[];
    ownFixtures: FixtureDirectoryRow[];
  }>;
  createRoom(state: LiveState, inviteHash: string, now?: number): Promise<boolean>;
  findRoomByInvite(inviteHash: string, now?: number): Promise<{ state: LiveState; revision: number } | undefined>;
  findRoomById(id: string, now?: number): Promise<{ state: LiveState; revision: number } | undefined>;
  updateRoomStateCAS(id: string, nextState: LiveState, expectedRevision: number, now?: number): Promise<boolean>;
  deleteTeacherRoom(id: string): Promise<boolean>;
}

function rateLimitSpec(action: RateAction) {
  const windowMs = action === 'create' ? 900_000 : 600_000;
  const cap = action === 'teacher-login' ? 8 : action === 'create' ? 24 : 60;
  return { windowMs, cap };
}

function createNeonStore(databaseUrl: string, rateSalt: string, teacherSecret?: string): LiveStore {
  const db = neon(databaseUrl);
  let prepared: Promise<unknown> | undefined;

  function schema() {
    if (!prepared) {
      prepared = db.transaction([
        db`SELECT pg_advisory_xact_lock(20261209)`,
        db`CREATE TABLE IF NOT EXISTS oyun_kulubu_rooms_v2 (
          id text PRIMARY KEY, invitation text UNIQUE NOT NULL, state jsonb NOT NULL,
          revision integer NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL
        )`,
        db`CREATE TABLE IF NOT EXISTS oyun_kulubu_room_limits_v2 (
          bucket text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
        )`,
      ]).catch(error => { prepared = undefined; throw error; });
    }
    return prepared;
  }

  return {
    isLocalSqlite: false,
    async ping() {
      await db`SELECT 1`;
    },
    getTeacherSecret: () => teacherSecret,
    canSetupTeacher: () => false,
    setupTeacherSecret: () => false,
    async checkRateLimit(ip, action, now = Date.now()) {
      await schema();
      const { windowMs, cap } = rateLimitSpec(action);
      const win = Math.floor(now / windowMs);
      const expiry = new Date((win + 2) * windowMs).toISOString();
      const key = createHmac('sha256', rateSalt).update(`${action}:${win}:${ip}`).digest('hex');
      const row = await db`INSERT INTO oyun_kulubu_room_limits_v2 (bucket,hits,expires_at) VALUES (${key},1,${expiry}::timestamptz)
        ON CONFLICT (bucket) DO UPDATE SET hits=oyun_kulubu_room_limits_v2.hits+1
        WHERE oyun_kulubu_room_limits_v2.hits < ${cap} RETURNING hits`;
      return row.length > 0;
    },
    async listPublications() {
      await schema();
      return await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
          state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
          state->'expiresAt' AS "expiresAt", state->'publicationHidden' AS hidden,
          jsonb_array_length(state->'playerHashes') AS "playerCount"
        FROM oyun_kulubu_rooms_v2
        WHERE expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb AND state->>'status'='finished'
        ORDER BY expires_at DESC, id
        LIMIT 96` as FixtureDirectoryRow[];
    },
    async setPublicationHidden(id, hidden) {
      await schema();
      const rows = await db`UPDATE oyun_kulubu_rooms_v2
        SET state=jsonb_set(state,'{publicationHidden}',to_jsonb(${hidden}::boolean),true),revision=revision+1
        WHERE id=${id} AND expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb
          AND state->>'status'='finished'
        RETURNING id`;
      return rows.length > 0;
    },
    async listDirectory({ includeManaged, ownIds }) {
      await schema();
      const managed = includeManaged
        ? await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
            state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
            state->'expiresAt' AS "expiresAt", state->'publicationHidden' AS hidden, state->>'teacherTitle' AS title,
            jsonb_array_length(state->'playerHashes') AS "playerCount"
          FROM oyun_kulubu_rooms_v2
          WHERE expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb
          ORDER BY CASE state->>'status' WHEN 'active' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, expires_at DESC, id
          LIMIT 96` as FixtureDirectoryRow[]
        : undefined;
      const fixtures = await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
          state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
          state->'expiresAt' AS "expiresAt",
          jsonb_array_length(state->'playerHashes') AS "playerCount"
        FROM oyun_kulubu_rooms_v2
        WHERE expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb
          AND state->'publicationHidden' IS DISTINCT FROM 'true'::jsonb
          AND (state->>'status' IN ('active','finished')
            OR (state->>'status'='waiting' AND state->'studentRoom'->'prepared'='true'::jsonb))
        ORDER BY CASE state->>'status' WHEN 'active' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, expires_at DESC, id
        LIMIT ${PUBLIC_FIXTURE_LIMIT}` as FixtureDirectoryRow[];
      const ownFixtures = ownIds.length
        ? await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
            state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
            state->'expiresAt' AS "expiresAt",
            jsonb_array_length(state->'playerHashes') AS "playerCount"
          FROM oyun_kulubu_rooms_v2
          WHERE id=ANY(${ownIds}::text[]) AND expires_at>now()
            AND jsonb_typeof(state->'studentRoom')='object'
            AND state->'studentRoom'->'teacher' IS DISTINCT FROM 'true'::jsonb
            AND state->>'status' IN ('active','finished')
          ORDER BY CASE state->>'status' WHEN 'active' THEN 0 ELSE 1 END, expires_at DESC, id` as FixtureDirectoryRow[]
        : [];
      return { managed, fixtures, ownFixtures };
    },
    async createRoom(state, inviteHash) {
      await schema();
      const inserted = await db.transaction([
        db`SELECT pg_advisory_xact_lock(20261210)`,
        db`DELETE FROM oyun_kulubu_rooms_v2 WHERE expires_at <= now()`,
        db`DELETE FROM oyun_kulubu_room_limits_v2 WHERE expires_at <= now()`,
        db`INSERT INTO oyun_kulubu_rooms_v2 (id,invitation,state,expires_at)
          SELECT ${state.id},${inviteHash},${JSON.stringify(state)}::jsonb,${new Date(state.expiresAt).toISOString()}::timestamptz
          WHERE (SELECT count(*) FROM oyun_kulubu_rooms_v2 WHERE expires_at>now() AND state->>'status' IN ('waiting','active')) < 48
          ON CONFLICT (invitation) DO NOTHING RETURNING id`,
      ]);
      return inserted[3].length > 0;
    },
    async findRoomByInvite(inviteHash) {
      await schema();
      const rows = await db`SELECT state,revision FROM oyun_kulubu_rooms_v2 WHERE invitation=${inviteHash} AND expires_at>now()` as { state: LiveState; revision: number }[];
      return rows[0];
    },
    async findRoomById(id) {
      await schema();
      const rows = await db`SELECT state,revision FROM oyun_kulubu_rooms_v2 WHERE id=${id} AND expires_at>now()` as { state: LiveState; revision: number }[];
      return rows[0];
    },
    async updateRoomStateCAS(id, nextState, expectedRevision) {
      await schema();
      const rows = await db`UPDATE oyun_kulubu_rooms_v2 SET state=${JSON.stringify(nextState)}::jsonb,revision=revision+1
        WHERE id=${id} AND revision=${expectedRevision} AND expires_at>now() RETURNING revision`;
      return rows.length > 0;
    },
    async deleteTeacherRoom(id) {
      await schema();
      const deleted = await db`DELETE FROM oyun_kulubu_rooms_v2
        WHERE id=${id} AND state->'studentRoom'->'teacher'='true'::jsonb RETURNING id`;
      return deleted.length > 0;
    },
  };
}

function toDirectoryRow(id: string, state: LiveState, includeHidden: boolean, includeTitle: boolean): FixtureDirectoryRow {
  return {
    id,
    game: state.game,
    status: state.status,
    teacher: state.studentRoom?.teacher,
    prepared: state.studentRoom?.prepared,
    expiresAt: state.expiresAt,
    playerCount: state.playerHashes.length,
    ...(includeHidden && { hidden: state.publicationHidden }),
    ...(includeTitle && { title: state.teacherTitle }),
  };
}

const statusRank = (status: LiveState['status']) => status === 'active' ? 0 : status === 'waiting' ? 1 : 2;

export function createSqliteLiveStore(dbPath: string, envTeacherSecret?: string, envRateSalt?: string): LiveStore {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS live_rooms (
      id TEXT PRIMARY KEY,
      invitation TEXT UNIQUE NOT NULL,
      state TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS live_room_limits (
      bucket TEXT PRIMARY KEY,
      hits INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS live_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  function getSetting(key: string): string | undefined {
    const row = sqlite.prepare('SELECT value FROM live_settings WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value;
  }

  let effectiveSalt = envRateSalt;
  if (!effectiveSalt) {
    effectiveSalt = getSetting('rate_salt');
    if (!effectiveSalt) {
      effectiveSalt = randomBytes(32).toString('hex');
      sqlite.prepare('INSERT OR IGNORE INTO live_settings (key, value) VALUES (?, ?)').run('rate_salt', effectiveSalt);
      effectiveSalt = getSetting('rate_salt') ?? effectiveSalt;
    }
  }

  return {
    isLocalSqlite: true,
    async ping() {
      sqlite.prepare('SELECT 1').get();
    },
    getTeacherSecret() {
      return envTeacherSecret || getSetting('teacher_secret');
    },
    canSetupTeacher() {
      return !envTeacherSecret && !getSetting('teacher_secret');
    },
    setupTeacherSecret(formattedSecret: string) {
      if (envTeacherSecret) return false;
      const result = sqlite.prepare('INSERT OR IGNORE INTO live_settings (key, value) VALUES (?, ?)').run('teacher_secret', formattedSecret);
      return Number(result.changes) > 0;
    },
    async checkRateLimit(ip, action, now = Date.now()) {
      const { windowMs, cap } = rateLimitSpec(action);
      const win = Math.floor(now / windowMs);
      const expiry = (win + 2) * windowMs;
      const key = createHmac('sha256', effectiveSalt!).update(`${action}:${win}:${ip}`).digest('hex');
      sqlite.prepare('DELETE FROM live_room_limits WHERE expires_at <= ?').run(now);
      const existing = sqlite.prepare('SELECT hits FROM live_room_limits WHERE bucket = ?').get(key) as { hits: number } | undefined;
      if (!existing) {
        sqlite.prepare('INSERT INTO live_room_limits (bucket, hits, expires_at) VALUES (?, 1, ?)').run(key, expiry);
        return true;
      }
      if (existing.hits >= cap) return false;
      const updated = sqlite.prepare('UPDATE live_room_limits SET hits = hits + 1 WHERE bucket = ? AND hits < ?').run(key, cap);
      return Number(updated.changes) > 0;
    },
    async listPublications(now = Date.now()) {
      const rows = sqlite.prepare('SELECT id, state FROM live_rooms WHERE expires_at > ?').all(now) as { id: string; state: string }[];
      const items: { row: FixtureDirectoryRow; expiresAt: number; id: string }[] = [];
      for (const r of rows) {
        const state = JSON.parse(r.state) as LiveState;
        if (state.studentRoom?.teacher === true && state.status === 'finished') {
          items.push({ row: toDirectoryRow(r.id, state, true, false), expiresAt: state.expiresAt, id: r.id });
        }
      }
      items.sort((a, b) => b.expiresAt - a.expiresAt || a.id.localeCompare(b.id));
      return items.slice(0, 96).map(x => x.row);
    },
    async setPublicationHidden(id, hidden, now = Date.now()) {
      const row = sqlite.prepare('SELECT state, revision FROM live_rooms WHERE id = ? AND expires_at > ?').get(id, now) as { state: string; revision: number } | undefined;
      if (!row) return false;
      const state = JSON.parse(row.state) as LiveState;
      if (state.studentRoom?.teacher !== true || state.status !== 'finished') return false;
      const next: LiveState = { ...state, publicationHidden: hidden };
      const res = sqlite.prepare('UPDATE live_rooms SET state = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND expires_at > ?')
        .run(JSON.stringify(next), id, row.revision, now);
      return Number(res.changes) > 0;
    },
    async listDirectory({ now = Date.now(), includeManaged, ownIds }) {
      const rows = sqlite.prepare('SELECT id, state FROM live_rooms WHERE expires_at > ?').all(now) as { id: string; state: string }[];
      const parsed = rows.map(r => ({ id: r.id, state: JSON.parse(r.state) as LiveState }));

      const managed = includeManaged
        ? parsed
            .filter(({ state }) => state.studentRoom?.teacher === true)
            .sort((a, b) => statusRank(a.state.status) - statusRank(b.state.status) || b.state.expiresAt - a.state.expiresAt || a.id.localeCompare(b.id))
            .slice(0, 96)
            .map(({ id, state }) => toDirectoryRow(id, state, true, true))
        : undefined;

      const fixtures = parsed
        .filter(({ state }) =>
          state.studentRoom?.teacher === true &&
          state.publicationHidden !== true &&
          (state.status === 'active' || state.status === 'finished' || (state.status === 'waiting' && state.studentRoom.prepared === true))
        )
        .sort((a, b) => statusRank(a.state.status) - statusRank(b.state.status) || b.state.expiresAt - a.state.expiresAt || a.id.localeCompare(b.id))
        .slice(0, PUBLIC_FIXTURE_LIMIT)
        .map(({ id, state }) => toDirectoryRow(id, state, false, false));

      const ownSet = new Set(ownIds);
      const ownFixtures = ownIds.length
        ? parsed
            .filter(({ id, state }) =>
              ownSet.has(id) &&
              Boolean(state.studentRoom) &&
              state.studentRoom?.teacher !== true &&
              (state.status === 'active' || state.status === 'finished')
            )
            .sort((a, b) => (a.state.status === 'active' ? 0 : 1) - (b.state.status === 'active' ? 0 : 1) || b.state.expiresAt - a.state.expiresAt || a.id.localeCompare(b.id))
            .map(({ id, state }) => toDirectoryRow(id, state, false, false))
        : [];

      return { managed, fixtures, ownFixtures };
    },
    async createRoom(state, inviteHash, now = Date.now()) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        sqlite.prepare('DELETE FROM live_rooms WHERE expires_at <= ?').run(now);
        sqlite.prepare('DELETE FROM live_room_limits WHERE expires_at <= ?').run(now);
        const rows = sqlite.prepare('SELECT state FROM live_rooms WHERE expires_at > ?').all(now) as { state: string }[];
        const activeCount = rows.filter(r => {
          const s = JSON.parse(r.state) as LiveState;
          return s.status === 'waiting' || s.status === 'active';
        }).length;
        if (activeCount >= 48) {
          sqlite.exec('COMMIT');
          return false;
        }
        const existingInvite = sqlite.prepare('SELECT id FROM live_rooms WHERE invitation = ?').get(inviteHash);
        if (existingInvite) {
          sqlite.exec('COMMIT');
          return false;
        }
        sqlite.prepare('INSERT INTO live_rooms (id, invitation, state, revision, expires_at) VALUES (?, ?, ?, 0, ?)')
          .run(state.id, inviteHash, JSON.stringify(state), state.expiresAt);
        sqlite.exec('COMMIT');
        return true;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    async findRoomByInvite(inviteHash, now = Date.now()) {
      const row = sqlite.prepare('SELECT state, revision FROM live_rooms WHERE invitation = ? AND expires_at > ?').get(inviteHash, now) as { state: string; revision: number } | undefined;
      return row ? { state: JSON.parse(row.state) as LiveState, revision: row.revision } : undefined;
    },
    async findRoomById(id, now = Date.now()) {
      const row = sqlite.prepare('SELECT state, revision FROM live_rooms WHERE id = ? AND expires_at > ?').get(id, now) as { state: string; revision: number } | undefined;
      return row ? { state: JSON.parse(row.state) as LiveState, revision: row.revision } : undefined;
    },
    async updateRoomStateCAS(id, nextState, expectedRevision, now = Date.now()) {
      const res = sqlite.prepare('UPDATE live_rooms SET state = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND expires_at > ?')
        .run(JSON.stringify(nextState), id, expectedRevision, now);
      return Number(res.changes) > 0;
    },
    async deleteTeacherRoom(id) {
      const row = sqlite.prepare('SELECT state FROM live_rooms WHERE id = ?').get(id) as { state: string } | undefined;
      if (!row) return false;
      const state = JSON.parse(row.state) as LiveState;
      if (state.studentRoom?.teacher !== true) return false;
      const res = sqlite.prepare('DELETE FROM live_rooms WHERE id = ?').run(id);
      return Number(res.changes) > 0;
    },
  };
}

let cachedStore: LiveStore | undefined;

export function getLiveStore(): LiveStore | undefined {
  const url = process.env.LIVE_DATABASE_URL || process.env.LIVE_POSTGRES_URL;
  const rateSalt = process.env.ROOM_RATE_SALT;
  const teacherSecret = process.env.TEACHER_PANEL_SECRET;

  if (url && rateSalt) {
    if (!cachedStore || cachedStore.isLocalSqlite) {
      cachedStore = createNeonStore(url, rateSalt, teacherSecret);
    }
    return cachedStore;
  }

  // On Vercel serverless without external Postgres, fail closed rather than creating ephemeral local files.
  if (process.env.VERCEL) {
    return undefined;
  }

  if (!cachedStore || !cachedStore.isLocalSqlite) {
    const dbPath = path.resolve(process.cwd(), 'data', 'live-tournaments.sqlite');
    cachedStore = createSqliteLiveStore(dbPath, teacherSecret, rateSalt);
  }
  return cachedStore;
}
