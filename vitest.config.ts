import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Date-only tests are written for a US local zone. Worker threads ignore a
// TZ change made inside a test file, so fix the zone before workers start.
process.env.TZ = 'America/New_York';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/rules/**', '**/._*'],
  },
});


