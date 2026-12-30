import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import helmet from 'helmet';
import { pool } from './db.js';
import { LIMITS, limiters, type Limits } from './limits.js';
import { api } from './routes.js';

export interface AppOptions {
  /** True on Railway, where X-Real-IP comes from its proxy. */
  behindRailway?: boolean;
  limits?: Limits;
}

export function createApp(origins: string[], auth: RequestHandler, { behindRailway = false, limits = LIMITS }: AppOptions = {}) {
  const app = express();
  const limit = limiters(limits, behindRailway);
  app.disable('x-powered-by');
  // This server only answers JSON: nothing in an answer may load, run or be framed.
  app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));
  app.use(cors({ origin: origins }));

  app.get('/health', limit.health, async (_req, res) => {
    try {
      await pool.query('select 1');
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  // Answers hold personal data: only this browser may keep a copy, and it must ask before using it. That
  // keeps ETags working, so an unchanged poll is an empty 304. The limit comes before the body is read.
  const privateCache: RequestHandler = (_req, res, next) => {
    res.set('Cache-Control', 'private, no-cache');
    next();
  };
  // Photos are sent as data URLs, hence the larger body limit.
  app.use('/api', privateCache, auth, limit.user, express.json({ limit: '8mb' }), api);

  const onError: ErrorRequestHandler = (err, req, res, _next) => {
    // A rejected token (see requireUser): counted against the address, apart from signed-in traffic.
    if (err.status === 401) return void limit.failedAuth(req, res, () => res.status(401).json({ error: 'unauthorized' }));
    res.status(err.status ?? 500).json({ error: 'bad request' });
  };
  app.use(onError);
  return app;
}
