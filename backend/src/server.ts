import { createApp } from './app.js';
import { requireUser } from './auth.js';

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

env('DATABASE_URL');
const origins = env('FRONTEND_ORIGIN').split(',').map((s) => s.trim().replace(/\/$/, ''));
const port = Number(process.env.PORT ?? 3001);

createApp(origins, requireUser(env('NEON_AUTH_URL'))).listen(port, () => console.log(`API listening on ${port}`));
