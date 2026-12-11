// @vitest-environment node
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8');
const project = JSON.parse(read('.firebaserc')).projects.default;
const web = {
  VITE_FIREBASE_API_KEY: 'AIza' + 'abcde12'.repeat(5),
  VITE_FIREBASE_AUTH_DOMAIN: project + '.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: project,
  VITE_FIREBASE_STORAGE_BUCKET: project + '.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '567890123456',
  VITE_FIREBASE_APP_ID: '1:567890123456:web:abc123456abc123456abc1',
};

// Static config checks only. Isolate this subprocess from local shell credentials.
function check(overrides: Record<string, string> = {}) {
  return spawnSync(process.execPath, [resolve('scripts/check-release.mjs')], {
    cwd: resolve('src/test'),
    env: { ...web, ...overrides }, encoding: 'utf8',
  });
}

it('accepts complete, consistent web settings without logging the values', () => {
  for (const bucket of [web.VITE_FIREBASE_STORAGE_BUCKET, project + '.appspot.com']) {
    const result = check({ VITE_FIREBASE_STORAGE_BUCKET: bucket });
    expect(result.status).toBe(0);
    expect(result.stdout + result.stderr).not.toContain(web.VITE_FIREBASE_API_KEY);
  }
});

it('fails closed for every missing web field and prints only field names', () => {
  for (const name of Object.keys(web)) {
    const result = check({ [name]: ' ' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(name);
    expect(result.stderr).not.toContain(web.VITE_FIREBASE_API_KEY);
  }
});

it.each([
  ['VITE_USE_EMULATOR', 'true'],
  ['FIRESTORE_EMULATOR_HOST', '127.0.0.1:8085'],
  ['VITE_FIREBASE_PROJECT_ID', 'demo-tms-test'],
  ['VITE_FIREBASE_STORAGE_BUCKET', 'wrong.appspot.com'],
  ['VITE_FIREBASE_AUTH_DOMAIN', 'other.firebaseapp.com'],
  ['VITE_FIREBASE_API_KEY', 'your_api_key'],
  ['VITE_FIREBASE_APP_ID', '1:999999999999:web:abc123456abc123456abc1'],
  ['GCLOUD_PROJECT', 'wrong-target'],
])('rejects mismatched or unsafe %s', (name, value) => {
  const result = check({ [name]: value });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(name);
  expect(result.stderr).not.toContain(value);
});

it('guards Hosting and the container build while keeping compilation available in CI', () => {
  const scripts = JSON.parse(read('package.json')).scripts;
  expect(scripts['check:release']).toBe('node scripts/check-release.mjs');
  expect(scripts['build:release']).toBe('npm run check:release && npm run build');
  expect(JSON.parse(read('firebase.json')).hosting.predeploy).toContain('npm run build:release');
  expect(read('Dockerfile')).toContain('RUN npm run build:release');
  const workflow = read('.github/workflows/deploy-gcp.yml');
  for (const key of Object.keys(web)) {
    expect(workflow).toContain(key);
    expect(read('Dockerfile')).toContain('ARG ' + key);
  }
  expect(workflow).not.toContain("|| 'somtms'");
  expect(workflow).toContain('workflow_dispatch:');
  expect(workflow).not.toMatch(/^  (push|pull_request):/m);
  for (const file of ['deploy.sh', 'authenticate-and-deploy.sh', 'scripts/deploy-gcp.sh', 'scripts/deploy-production.sh']) {
    expect(read(file)).toContain('npm run build:release');
  }
});
