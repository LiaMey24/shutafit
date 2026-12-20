import pg from 'pg';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
// An idle connection dropped by Neon must not crash the process.
pool.on('error', (e) => console.error('[db] idle client error', e.message));

export interface User {
  id: string;
  email: string;
}

export type Query = (text: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;

/** Runs `fn` in one transaction as the signed-in user, so the RLS policies decide what it may touch. */
export async function asUser<T>(user: User, fn: (q: Query) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local role authenticated');
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: user.id, email: user.email }),
    ]);
    const result = await fn(async (text, values) => (await client.query(text, values)).rows);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
