import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import { pool } from './db.js';
import { api } from './routes.js';

export function createApp(origins: string[], auth: RequestHandler) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: origins }));

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('select 1');
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  // Photos are sent as data URLs, hence the larger body limit.
  app.use('/api', auth, express.json({ limit: '8mb' }), api);

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    res.status(err.status ?? 500).json({ error: 'bad request' });
  };
  app.use(onError);
  return app;
}
