import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { classroomApi, classroomWriteAllowed, readSession } from './worker/classroom.ts';
import { sqliteClassroom } from './worker/classroomStore.ts';
import liveTournament from './api/live-tournament.ts';
import { firestoreStores } from './server/firestore.ts';
import { GameRoom, gameRoomRequest, type RoomStorage } from './worker/gameRooms.ts';
import { createInitialSeedTournaments, updateLegacySampleSchool } from './src/data/seedData.ts';
import type { Tournament } from './src/types/tournament.ts';
import { computeCareerStats } from './src/utils/tournamentEngine.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'tournaments.json');

interface StoreShape {
  tournaments: Tournament[];
}

function ensureStore(): StoreShape {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreShape = {
      tournaments: createInitialSeedTournaments(),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreShape;
    if (!Array.isArray(parsed.tournaments)) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const fallback: StoreShape = {
      tournaments: createInitialSeedTournaments(),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

function writeStore(data: StoreShape): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function toWebRequest(req: express.Request) {
  const host = req.get('x-forwarded-host')?.split(',')[0].trim() || req.get('host');
  const protocol = req.get('x-forwarded-proto')?.split(',')[0].trim() === 'https' ? 'https' : req.protocol;
  const headers = new Headers();
  for (const name of ['cookie', 'origin', 'sec-fetch-site', 'content-type', 'authorization', 'content-length', 'x-zekalig-classroom-authorization']) {
    const value = req.get(name);
    if (value) headers.set(name, value);
  }
  return new Request(`${protocol}://${host}${req.originalUrl}`, {
    method: req.method, headers,
    body: req.method === 'POST' || req.method === 'PUT' ? JSON.stringify(req.body ?? {}) : undefined,
  });
}

function mountGameRooms(app: express.Express, remote?: ReturnType<typeof firestoreStores>, identify?: (auth: Request) => Promise<string | null>) {
  if (!remote && !fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const roomsDb = remote ? undefined : new DatabaseSync(path.join(DATA_DIR, 'rooms.sqlite'));
  roomsDb?.exec('CREATE TABLE IF NOT EXISTS game_rooms (code TEXT PRIMARY KEY, state TEXT NOT NULL, expires INTEGER NOT NULL)');
  const roomLocks = new Map<string, Promise<unknown>>();
  const localRooms = {
    getByName(code: string) {
      const storage: Pick<RoomStorage, 'transaction' | 'deleteAll'> = {
        transaction<T>(callback: (tx: Parameters<RoomStorage['transaction']>[0] extends (t: infer A) => unknown ? A : never) => Promise<T>): Promise<T> {
          const prev = roomLocks.get(code) ?? Promise.resolve();
          const run = prev.then(async () => {
            const now = Date.now();
            roomsDb!.prepare('DELETE FROM game_rooms WHERE expires <= ?').run(now);
            const row = roomsDb!.prepare('SELECT state, expires FROM game_rooms WHERE code = ?').get(code) as
              | { state: string; expires: number }
              | undefined;
            let state: unknown = row && row.expires > now ? JSON.parse(row.state) : undefined;
            let expires: number = row?.expires ?? now + 48 * 60 * 60 * 1000;
            let changed = false;
            const result = await callback({
              async get<V>() { return state as V | undefined; },
              async put(_key, value) { state = value; changed = true; },
              async setAlarm(time) { expires = time; changed = true; },
            });
            if (changed && state !== undefined) {
              roomsDb!.prepare(
                'INSERT INTO game_rooms(code, state, expires) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET state = excluded.state, expires = excluded.expires'
              ).run(code, JSON.stringify(state), expires);
            }
            return result;
          });
          roomLocks.set(code, run.catch(() => undefined));
          return run;
        },
        async deleteAll() {
          roomsDb!.prepare('DELETE FROM game_rooms WHERE code = ?').run(code);
        },
      };
      return new GameRoom({ storage, track: remote?.classroom.recordRoom });
    },
  };
  const roomStore = remote?.rooms ?? localRooms;
  app.use(['/api/game-rooms', '/api/game-rooms/*'], express.json({ limit: '64kb' }));
  app.all(['/api/game-rooms', '/api/game-rooms/*'], async (req, res, next) => {
    try {
      const response = await gameRoomRequest(toWebRequest(req), roomStore, identify);
      for (const [key, value] of response.headers) res.setHeader(key, value);
      res.status(response.status).send(await response.text());
    } catch (error) { next(error); }
  });
}

function mountLegacyWorkspace(app: express.Express, remote?: ReturnType<typeof firestoreStores>) {
  app.use(express.json({ limit: '5mb' }));
  ensureStore();
  const classroomDb = remote ? undefined : new DatabaseSync(path.join(DATA_DIR, 'classroom.sqlite'));
  const classroom = remote?.classroom ?? sqliteClassroom({
    query: <T,>(statement: string, ...bindings: SQLInputValue[]) =>
      classroomDb!.prepare(statement).all(...bindings) as T[],
  });
  const password = process.env.ZEKALIG_TEACHER_PASSWORD;
  mountGameRooms(app, remote, async (auth) => {
    const session = await readSession(auth, classroom, password);
    return session?.role === 'student' ? session.id : null;
  });
  app.all('/api/classroom/*', async (req, res, next) => {
    try {
      const response = await classroomApi(toWebRequest(req), classroom, password, req.ip);
      for (const [key, value] of response.headers) res.setHeader(key, value);
      res.status(response.status).send(await response.text());
    } catch (error) { next(error); }
  });
  app.use(['/api/tournaments', '/api/players'], async (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const request = toWebRequest(req);
      if ((req.method !== 'GET' && !classroomWriteAllowed(request)) ||
          (await readSession(request, classroom, password))?.role !== 'teacher') {
        res.status(403).json({ error: 'Öğretmen girişi gerekli.' });
        return;
      }
      next();
    } catch (error) { next(error); }
  });

  // Tournament and classroom storage share the same deployment mode.
  const listTournaments = async () => {
    const list = remote ? await remote.listTournaments() : ensureStore().tournaments
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return list.map(updateLegacySampleSchool);
  };
  const saveTournament = async (tournament: Tournament) => {
    if (remote) return remote.saveTournament(tournament);
    const store = ensureStore();
    const index = store.tournaments.findIndex(item => item.id === tournament.id);
    if (index === -1) store.tournaments.unshift(tournament);
    else store.tournaments[index] = tournament;
    writeStore(store);
  };

  app.get('/api/tournaments', async (_req, res, next) => {
    try { res.json({ tournaments: await listTournaments() }); } catch (error) { next(error); }
  });

  app.post('/api/tournaments', async (req, res, next) => {
    const tournament = req.body as Tournament;
    if (!tournament || typeof tournament.id !== 'string' || !tournament.id || tournament.id.length > 200 ||
      !tournament.title || !Array.isArray(tournament.players)) {
      res.status(400).json({ error: 'Geçersiz turnuva verisi.' });
      return;
    }
    try { await saveTournament(tournament); res.status(201).json({ tournament }); } catch (error) { next(error); }
  });

  app.put('/api/tournaments/:id', async (req, res, next) => {
    const updated = req.body as Tournament;
    if (!updated || updated.id !== req.params.id || updated.id.length > 200 ||
      !updated.title || !Array.isArray(updated.players)) {
      res.status(400).json({ error: 'Geçersiz turnuva verisi.' });
      return;
    }
    try { await saveTournament(updated); res.json({ tournament: updated }); } catch (error) { next(error); }
  });

  app.delete('/api/tournaments/:id', async (req, res, next) => {
    const { id } = req.params;
    try {
      if (remote) await remote.deleteTournament(id);
      else {
        const store = ensureStore();
        store.tournaments = store.tournaments.filter(tournament => tournament.id !== id);
        writeStore(store);
      }
      res.json({ deletedId: id });
    } catch (error) { next(error); }
  });

  app.get('/api/players', async (_req, res, next) => {
    try { res.json({ players: computeCareerStats(await listTournaments()) }); } catch (error) { next(error); }
  });

}

async function startServer(){
  const app=express();
  const projectId = process.env.ZEKALIG_FIRESTORE_PROJECT;
  const remote = projectId ? firestoreStores(projectId, process.env.ZEKALIG_FIRESTORE_DATABASE) : undefined;
  const legacy=process.env.ZEKALIG_LEGACY_WORKSPACE==='true';
  if(legacy)mountLegacyWorkspace(app, remote);
  else {
    mountGameRooms(app, remote);
    app.all('/api/live-tournament',(req,res)=>liveTournament(req,res));
  }
  // Retired classroom endpoints must not serve a cached or redirected HTML page.
  app.all('/api/*',(_req,res)=>res.setHeader('Cache-Control','no-store').status(404).json({error:'Bu adres kullanılmıyor.'}));

  const hasDist = fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));
  const runningViaTsx = process.env.npm_lifecycle_event === 'dev' || process.execArgv.some(arg => arg.includes('tsx'));
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--production') || (hasDist && !runningViaTsx);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
      mode: legacy?'legacy':'aistudio',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath,{setHeaders(res,file){
      if(file.endsWith('.webmanifest')||file.endsWith('/sw.js')||file.endsWith('.html'))res.setHeader('Cache-Control','no-cache');
    }}));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Oyun Kulübü server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
