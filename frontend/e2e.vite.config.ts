// Used only by ../e2e: the real app, with the login client swapped for a local stub.
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const stub = fileURLToPath(new URL('./e2e/neon.stub.ts', import.meta.url));

export default defineConfig({
  plugins: [
    { name: 'e2e-login-stub', enforce: 'pre', resolveId: (source) => (source === './neon' || source.endsWith('/lib/neon') ? stub : null) },
    react(),
  ],
  server: { port: 5199, strictPort: true },
});
