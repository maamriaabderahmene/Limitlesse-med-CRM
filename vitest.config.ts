import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  test: {
    // Playwright E2E specs live in e2e/ and require @playwright/test (not
    // installed in this environment). Exclude them from the Vitest run.
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
