import express from 'express';
import fs from 'fs';
import path from 'path';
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

  // Ensure initial store exists
  ensureStore();

  // API: List all tournaments
  app.get('/api/tournaments', (_req, res) => {
    const store = ensureStore();
    const sorted = [...store.tournaments].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ tournaments: sorted });
  });

  // API: Create a new tournament
  app.post('/api/tournaments', (req, res) => {
    const tournament = req.body as Tournament;
    if (!tournament || !tournament.id || !tournament.title || !Array.isArray(tournament.players)) {
      res.status(400).json({ error: 'Geçersiz turnuva verisi.' });
      return;
    }
    const store = ensureStore();
    store.tournaments = [tournament, ...store.tournaments.filter((t) => t.id !== tournament.id)];
    writeStore(store);
    res.status(201).json({ tournament });
  });

  // API: Update an existing tournament
  app.put('/api/tournaments/:id', (req, res) => {
    const { id } = req.params;
    const updated = req.body as Tournament;
    if (!updated || updated.id !== id) {
      res.status(400).json({ error: 'Turnuva kimliği uyuşmuyor.' });
      return;
    }
    const store = ensureStore();
    const index = store.tournaments.findIndex((t) => t.id === id);
    if (index === -1) {
      store.tournaments.unshift(updated);
    } else {
      store.tournaments[index] = updated;
    }
    writeStore(store);
    res.json({ tournament: updated });
  });

  // API: Delete a tournament
  app.delete('/api/tournaments/:id', (req, res) => {
    const { id } = req.params;
    const store = ensureStore();
    store.tournaments = store.tournaments.filter((t) => t.id !== id);
    writeStore(store);
    res.json({ deletedId: id });
  });

  // API: Aggregated cross-tournament player statistics
  app.get('/api/players', (_req, res) => {
    const store = ensureStore();
    const players = computeCareerStats(store.tournaments);
    res.json({ players });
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
