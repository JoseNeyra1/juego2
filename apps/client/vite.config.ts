import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@juego/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      '@juego/session': path.resolve(__dirname, '../../packages/session/src/index.ts'),
      '@juego/domain': path.resolve(__dirname, '../../packages/domain/src/index.ts')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      }
    }
  }
});
