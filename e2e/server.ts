// Test-only stack: a throwaway local Postgres, the real migrations and backend, and a fake login service.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';
import pg from '../backend/node_modules/pg/lib/index.js';
import express from '../backend/node_modules/express/index.js';
import { generateKeyPair, SignJWT } from '../backend/node_modules/jose/dist/webapi/index.js';

const dir = mkdtempSync(join(tmpdir(), 'shutafit-e2e-'));
const db = new EmbeddedPostgres({ databaseDir: join(dir, 'db'), user: 'postgres', password: 'local-test-only', port: 54329, persistent: false, onLog: () => {} });
await db.initialise();
await db.start();
await db.createDatabase('e2e');
process.env.DATABASE_URL = 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e';
// Neon's Data API grants `authenticated` full access to every new table by default. Do the same here,
// so the tests catch a migration that forgets to take the extra privileges away.
const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
await admin.connect();
await admin.query('create role authenticated nologin; alter default privileges in schema public grant select, insert, update, delete on tables to authenticated');
await admin.end();
execFileSync('node', [fileURLToPath(new URL('../backend/scripts/migrate.js', import.meta.url))], { stdio: 'inherit' });

const { createApp } = await import('../backend/src/app.js');
const { requireUser } = await import('../backend/src/auth.js');
const { publicKey, privateKey } = await generateKeyPair('EdDSA');
const AUTH = 'http://127.0.0.1:3199';

const auth = express();
auth.use((req, res, next) => {
  res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type' });
  if (req.method === 'OPTIONS') return void res.end();
  next();
});
auth.post('/token', express.json(), async (req, res) => {
  const { id, email } = req.body;
  res.json({ token: await new SignJWT({ sub: id, email }).setProtectedHeader({ alg: 'EdDSA' }).setIssuer(AUTH).setExpirationTime('1h').sign(privateKey) });
});

const api = createApp(['http://localhost:5199'], requireUser(AUTH, async () => publicKey)).listen(3198, '127.0.0.1');
const login = auth.listen(3199, '127.0.0.1');

async function stop() {
  api.close();
  login.close();
  await db.stop().catch(() => {});
  rmSync(dir, { recursive: true, force: true });
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
