// Apply SQL files to DATABASE_URL in one transaction, in the order given.
// Usage: DATABASE_URL=... node scripts/migrate.mjs ../db/migrations/001_initial_schema.sql ...
// Get the URL from the Neon CLI (`neonctl connection-string <branch>`); never commit it.
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const files = process.argv.slice(2);
if (!process.env.DATABASE_URL || files.length === 0) {
  console.error('usage: DATABASE_URL=... node scripts/migrate.mjs <file.sql>...');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('begin');
  for (const f of files) {
    await client.query(await readFile(f, 'utf8'));
    console.log('applied', f);
  }
  await client.query('commit');
} catch (err) {
  await client.query('rollback');
  console.error('rolled back:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
