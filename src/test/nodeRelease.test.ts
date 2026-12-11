// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8');

it('pins the same compatible Node 22 patch in local, CI and container builds', () => {
  const pin = read('.nvmrc').trim();
  expect(pin).toMatch(/^22\.\d+\.\d+$/);
  expect(Number(pin.split('.')[1])).toBeGreaterThanOrEqual(12);
  expect(read('Dockerfile')).toContain(`FROM node:${pin}-alpine`);
  for (const file of ['checks', 'deploy-gcp']) {
    expect(read(`.github/workflows/${file}.yml`)).toContain('node-version-file: .nvmrc');
  }
  expect(read('.github/workflows/checks.yml')).toMatch(/java-version: 21\b/);
});

it('declares a supported engine range in both npm manifests', () => {
  const engines = JSON.parse(read('package.json')).engines;
  expect(engines.node).toBe('^22.12.0 || >=24.0.0');
  expect(JSON.parse(read('package-lock.json')).packages[''].engines).toEqual(engines);
});

it('runs the same emulator checks on fix/codex-r1-r2 without triggering deployment', () => {
  const checks = read('.github/workflows/checks.yml');
  expect(checks).toMatch(/branches:.*'fix\/codex-r1-r2'/);
  expect(checks).toContain('npm run test:rules');
  expect(checks).not.toMatch(/firebase deploy|secrets\./);
  expect(read('.github/workflows/deploy-gcp.yml')).not.toMatch(/^\s+(push|pull_request):/m);
});
