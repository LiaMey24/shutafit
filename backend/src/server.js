import pg from 'pg';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 8080;
const allowedOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const db = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, ssl: { rejectUnauthorized: true } })
  : null;
if (!db) console.warn('DATABASE_URL is not set: /api/db will report "unconfigured".');

const app = createApp({ db, allowedOrigins, env: process.env.APP_ENV || 'development' });
app.listen(port, '0.0.0.0', () => console.log(`shutafit-backend listening on ${port}`));
