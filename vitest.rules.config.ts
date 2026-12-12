import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/rules/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/._*'],
    testTimeout: 30000,
    // The Storage emulator reads Firestore of one shared project, so files that touch it
    // can disturb each other when run at the same time. One file at a time.
    fileParallelism: false,
    hookTimeout: 30000,
  },
});
