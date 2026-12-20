import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withServer(app, fn) {
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

test('health reports ok and env', async () => {
  await withServer(createApp({ env: 'dev' }), async (base) => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', service: 'shutafit-backend', env: 'dev' });
  });
});

test('db endpoint is 503 without a database', async () => {
  await withServer(createApp(), async (base) => {
    const res = await fetch(`${base}/api/db`);
    assert.equal(res.status, 503);
  });
});

test('db endpoint returns query row', async () => {
  const db = { query: async () => ({ rows: [{ time: 't', demo_profiles: 20, real_profiles: 1 }] }) };
  await withServer(createApp({ db }), async (base) => {
    const body = await (await fetch(`${base}/api/db`)).json();
    assert.equal(body.status, 'ok');
    assert.equal(body.demo_profiles, 20);
  });
});

test('CORS only echoes allowed origins', async () => {
  await withServer(createApp({ allowedOrigins: ['https://ok.example'] }), async (base) => {
    const ok = await fetch(`${base}/api/health`, { headers: { Origin: 'https://ok.example' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://ok.example');
    const bad = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(bad.headers.get('access-control-allow-origin'), null);
  });
});
