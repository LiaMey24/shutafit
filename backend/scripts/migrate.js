// Applies db/migrations/*.sql in order, once each. Runs before every deploy.
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const dir = new URL('../db/migrations/', import.meta.url);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('select pg_advisory_lock(727001)');
  await client.query('create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())');
  // Only the owner may touch the bookkeeping table.
  await client.query('alter table public.schema_migrations enable row level security');
  const done = new Set((await client.query('select name from public.schema_migrations')).rows.map((r) => r.name));
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    await client.query('begin');
    try {
      await client.query(await readFile(new URL(name, dir), 'utf8'));
      await client.query('insert into public.schema_migrations (name) values ($1)', [name]);
      await client.query('commit');
      console.log('applied', name);
    } catch (e) {
      await client.query('rollback');
      throw e;
    }
  }
} finally {
  await client.end();
}
