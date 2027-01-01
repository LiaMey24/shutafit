import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { shareImage } from './shareImage';

export default defineConfig({
  plugins: [react(), shareImage()],
  server: { port: 5173 },
});
