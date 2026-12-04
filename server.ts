import express from 'express';
import fs from 'fs';
import path from 'path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { classroomApi, classroomWriteAllowed, readSession } from './worker/classroom.ts';
import { sqliteClassroom } from './worker/classroomStore.ts';
import { firestoreStores } from './server/firestore.ts';
import { gameRoomRequest } from './worker/gameRooms.ts';
import { createServer as createViteServer } from 'vite';
import { createInitialSeedTournaments } from './src/data/seedData.ts';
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const projectId = process.env.ZEKALIG_FIRESTORE_PROJECT;
  const remote = projectId ? firestoreStores(projectId, process.env.ZEKALIG_FIRESTORE_DATABASE) : undefined;
  // Cloud Run instances do not share local storage.
  const needsPersistentStore = Boolean(process.env.K_SERVICE) && !remote;
  const classroom = remote?.classroom ?? (needsPersistentStore ? undefined : (() => {
    ensureStore();
    const database = new DatabaseSync(path.join(DATA_DIR, 'classroom.sqlite'));
    return sqliteClassroom({ query: <T,>(statement: string, ...bindings: SQLInputValue[]) =>
      database.prepare(statement).all(...bindings) as T[] });
  })());
  const password = process.env.ZEKALIG_TEACHER_PASSWORD;
  const toRequest = (req: express.Request) => {
    const host = req.get('host');
    const protocol = req.get('x-forwarded-proto')?.split(',')[0].trim() === 'https' ? 'https' : req.protocol;
    const headers = new Headers();
    for (const name of ['cookie', 'origin', 'sec-fetch-site', 'content-type', 'authorization', 'content-length']) {
      const value = req.get(name);
      if (value) headers.set(name, value);
    }
    return new Request(`${protocol}://${host}${req.originalUrl}`, {
      method: req.method, headers,
      body: req.method === 'POST' || req.method === 'PUT' ? JSON.stringify(req.body ?? {}) : undefined,
    });
  };
  app.all(['/api/game-rooms', '/api/game-rooms/*'], async (req, res, next) => {
    if (!remote) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({ error: 'Çevrimiçi odalar için Firestore bağlantısı gerekli.' });
      return;
    }
    try {
      const response = await gameRoomRequest(toRequest(req), remote.rooms);
      for (const [key, value] of response.headers) res.setHeader(key, value);
      res.status(response.status).send(await response.text());
    } catch (error) { next(error); }
  });
  app.all('/api/classroom/*', async (req, res, next) => {
    try {
      if (!classroom) {
        res.setHeader('Cache-Control', 'no-store');
        if (req.method === 'GET' && req.path === '/api/classroom/session') {
          res.json({ session: null, configured: false, setupMessage: 'Öğretmen paneli için kalıcı Firestore bağlantısı gerekli.' });
        } else {
          res.status(503).json({ error: 'Kalıcı Firestore bağlantısı yapılandırılmadı.' });
        }
        return;
      }
      const response = await classroomApi(toRequest(req), classroom, password, req.ip);
      for (const [key, value] of response.headers) res.setHeader(key, value);
      res.status(response.status).send(await response.text());
    } catch (error) { next(error); }
  });
  app.use(['/api/tournaments', '/api/players'], async (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const request = toRequest(req);
      if (!classroom || (req.method !== 'GET' && !classroomWriteAllowed(request)) ||
          (await readSession(request, classroom, password))?.role !== 'teacher') {
        res.status(403).json({ error: 'Öğretmen girişi gerekli.' });
        return;
      }
      next();
    } catch (error) { next(error); }
  });

  // Tournament and classroom storage share the same deployment mode.
  const listTournaments = () => remote ? remote.listTournaments() : ensureStore().tournaments
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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

  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--production');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZekaLig server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
