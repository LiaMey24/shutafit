// Write the demo profiles (is_demo = true) of DATABASE_URL as an idempotent SQL seed file.
// Usage: DATABASE_URL=... node scripts/export-demo.mjs ../db/migrations/003_seed_demo_profiles.sql
import { writeFile } from 'node:fs/promises';
import pg from 'pg';

const out = process.argv[2];
if (!process.env.DATABASE_URL || !out) {
  console.error('usage: DATABASE_URL=... node scripts/export-demo.mjs <out.sql>');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows, fields } = await client.query(
  'select * from public.profiles where is_demo order by id',
);
await client.end();

const lit = (v) => {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v)) return `array[${v.map(lit).join(',')}]::text[]`;
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (v instanceof Date) return `'${v.toISOString()}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const cols = fields.map((f) => f.name);
const values = rows.map((r) => `  (${cols.map((c) => lit(r[c])).join(', ')})`).join(',\n');
const sql = `-- 003_seed_demo_profiles.sql
-- The ${rows.length} demo profiles (is_demo = true), exported from Neon branch \`dev\` by
-- backend/scripts/export-demo.mjs. Idempotent: existing ids are left as they are.
insert into public.profiles (${cols.join(', ')}) values
${values}
on conflict (id) do nothing;
`;
await writeFile(out, sql);
console.log(`wrote ${rows.length} demo profiles to ${out}`);
