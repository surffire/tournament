import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'tournaments.json');

interface StoredTournament {
  id: string;
  updatedAt?: number;
  version?: number;
  [key: string]: unknown;
}

const tournaments = new Map<string, StoredTournament>();
const sseClients = new Map<string, Set<Response>>();

function loadFromDisk(): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.id === 'string') {
          tournaments.set(item.id, item as StoredTournament);
        }
      }
    }
  } catch (err) {
    console.error('Failed to load persisted tournaments:', err);
  }
}

let writeTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSaveToDisk(): void {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const list = Array.from(tournaments.values());
      fs.writeFileSync(DATA_FILE, JSON.stringify(list), 'utf-8');
    } catch (err) {
      console.error('Failed to save tournaments:', err);
    }
  }, 150);
}

function broadcastEvent(tournamentId: string, eventName: string, payload: unknown): void {
  const clients = sseClients.get(tournamentId);
  if (!clients || clients.size === 0) return;
  const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(serialized);
    } catch {
      clients.delete(res);
    }
  }
}

async function startServer(): Promise<void> {
  loadFromDisk();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // List recent tournaments
  app.get('/api/tournaments', (_req: Request, res: Response) => {
    const list = Array.from(tournaments.values()).sort((a, b) => {
      const timeA = typeof a.createdAt === 'number' ? a.createdAt : 0;
      const timeB = typeof b.createdAt === 'number' ? b.createdAt : 0;
      return timeB - timeA;
    });
    res.json({ tournaments: list });
  });

  // Get single tournament by ID
  app.get('/api/tournaments/:id', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const found = tournaments.get(id);
    if (!found) {
      res.status(404).json({ error: 'Tournament not found' });
      return;
    }
    res.json({ tournament: found });
  });

  // Create or upsert a tournament
  app.post('/api/tournaments', (req: Request, res: Response) => {
    const body = req.body as { tournament?: StoredTournament };
    const tournament = body?.tournament;
    if (!tournament || typeof tournament.id !== 'string') {
      res.status(400).json({ error: 'Valid tournament object with id is required' });
      return;
    }

    const enriched: StoredTournament = {
      ...tournament,
      updatedAt: Date.now(),
      version: typeof tournament.version === 'number' ? tournament.version : 1,
    };

    tournaments.set(enriched.id, enriched);
    scheduleSaveToDisk();
    broadcastEvent(enriched.id, 'tournament:updated', { tournament: enriched });
    res.status(201).json({ tournament: enriched });
  });

  // Update an existing tournament (scores, rounds, late joiners, drop-outs, completion)
  app.put('/api/tournaments/:id', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const body = req.body as { tournament?: StoredTournament };
    const incoming = body?.tournament;
    if (!incoming || incoming.id !== id) {
      res.status(400).json({ error: 'Tournament payload id mismatch' });
      return;
    }

    const prev = tournaments.get(id);
    const nextVersion = (prev && typeof prev.version === 'number' ? prev.version : 0) + 1;

    const updated: StoredTournament = {
      ...incoming,
      updatedAt: Date.now(),
      version: nextVersion,
    };

    tournaments.set(id, updated);
    scheduleSaveToDisk();
    broadcastEvent(id, 'tournament:updated', { tournament: updated });
    res.json({ tournament: updated });
  });

  // Delete a tournament
  app.delete('/api/tournaments/:id', (req: Request, res: Response) => {
    const id = String(req.params.id);
    tournaments.delete(id);
    scheduleSaveToDisk();
    broadcastEvent(id, 'tournament:deleted', { id });
    res.json({ ok: true });
  });

  // Server-Sent Events stream for live player share links & TV leaderboard mode
  app.get('/api/tournaments/:id/events', (req: Request, res: Response) => {
    const id = String(req.params.id);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clients = sseClients.get(id);
    if (!clients) {
      clients = new Set<Response>();
      sseClients.set(id, clients);
    }
    clients.add(res);

    const existing = tournaments.get(id);
    if (existing) {
      res.write(`event: tournament:init\ndata: ${JSON.stringify({ tournament: existing })}\n\n`);
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      const set = sseClients.get(id);
      if (set) {
        set.delete(res);
        if (set.size === 0) {
          sseClients.delete(id);
        }
      }
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Court Grid server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
