// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const run = (env: Record<string, string>) =>
  spawnSync(process.execPath, [resolve('scripts/seed-test-data.mjs')], { env: { PATH: process.env.PATH || '', ...env }, encoding: 'utf8', timeout: 20000 });

describe('T6t the seed script writes only to local emulators', () => {
  it('refuses a non-local Auth host before touching anything', () => {
    const r = run({ FIRESTORE_EMULATOR_HOST: '127.0.0.1:1', FIREBASE_AUTH_EMULATOR_HOST: 'auth.example.com:443' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Refusing to seed a non-local Auth host');
  });
  it('still refuses a non-local Firestore host', () => {
    const r = run({ FIRESTORE_EMULATOR_HOST: 'db.example.com:443', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:1' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('non-local Firestore host');
  });
});
