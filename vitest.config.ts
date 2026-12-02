import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@juego/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
      '@juego/session': path.resolve(__dirname, 'packages/session/src/index.ts'),
      '@juego/domain': path.resolve(__dirname, 'packages/domain/src/index.ts')
    }
  },
  test: {
    include: ['packages/*/src/**/__tests__/**/*.test.ts', 'apps/*/src/**/__tests__/**/*.test.ts'],
    environment: 'node'
  }
});
