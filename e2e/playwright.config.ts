import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 25_000 },
  // The installed Chrome, so no browser download is needed.
  use: { channel: 'chrome', baseURL: 'http://localhost:5199', locale: 'he-IL' },
  webServer: [
    { command: 'npx tsx server.ts', url: 'http://127.0.0.1:3198/health', gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 } },
    { command: 'npm --prefix ../frontend run dev -- --config e2e.vite.config.ts', url: 'http://localhost:5199' },
  ],
});
