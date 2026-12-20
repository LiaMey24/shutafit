// Thin API for Shutafit. The frontend still talks to Neon through the Data API;
// this service holds the server-side DATABASE_URL and exposes health/status only.
import express from 'express';

/**
 * @param {{ db?: { query: (sql: string) => Promise<{ rows: any[] }> } | null, allowedOrigins?: string[], env?: string }} opts
 */
export function createApp({ db = null, allowedOrigins = [], env = 'development' } = {}) {
  const app = express();
  app.disable('x-powered-by');

  // CORS: only the configured frontend origin(s) may call the API from a browser.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'shutafit-backend', env });
  });

  app.get('/api/db', async (_req, res) => {
    if (!db) return res.status(503).json({ status: 'unconfigured' });
    try {
      const { rows } = await db.query(
        'select now() as time, (select count(*)::int from public.profiles where is_demo) as demo_profiles, (select count(*)::int from public.profiles where not is_demo) as real_profiles',
      );
      res.json({ status: 'ok', ...rows[0] });
    } catch (err) {
      console.error('db check failed:', err instanceof Error ? err.message : err);
      res.status(503).json({ status: 'error' });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: 'not found' }));
  return app;
}
