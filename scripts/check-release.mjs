// Offline check. Resolve public settings the same way as the Vite production build.
import { readFileSync } from 'node:fs';
import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), '');
const project = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url), 'utf8')).projects.default;
const sender = env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '';
const invalid = new Set();
function requireField(key, condition) {
  if (!condition) invalid.add(key);
}

requireField('VITE_FIREBASE_PROJECT_ID',
  !!project && !project.startsWith('demo-') && env.VITE_FIREBASE_PROJECT_ID === project);
requireField('VITE_FIREBASE_AUTH_DOMAIN', env.VITE_FIREBASE_AUTH_DOMAIN === `${project}.firebaseapp.com`);
requireField('VITE_FIREBASE_STORAGE_BUCKET',
  [`${project}.appspot.com`, `${project}.firebasestorage.app`].includes(env.VITE_FIREBASE_STORAGE_BUCKET));
requireField('VITE_FIREBASE_API_KEY', /^AIza[\w-]{35}$/.test(env.VITE_FIREBASE_API_KEY ?? ''));
requireField('VITE_FIREBASE_MESSAGING_SENDER_ID', /^[1-9]\d+$/.test(sender));
const app = /^1:(\d+):web:[a-f0-9]+$/i.exec(env.VITE_FIREBASE_APP_ID ?? '');
requireField('VITE_FIREBASE_APP_ID', !!app && app[1] === sender);
requireField('VITE_USE_EMULATOR', !env.VITE_USE_EMULATOR || env.VITE_USE_EMULATOR === 'false');
for (const key of [
  'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST',
  'VITE_AUTH_EMULATOR_PORT', 'VITE_FIRESTORE_EMULATOR_PORT', 'VITE_STORAGE_EMULATOR_PORT',
]) requireField(key, !env[key]);
// Firebase sets GCLOUD_PROJECT for the Hosting predeploy hook.
if (env.GCLOUD_PROJECT !== undefined) requireField('GCLOUD_PROJECT', env.GCLOUD_PROJECT === project);

if (invalid.size) {
  console.error('Release blocked. Check these settings against .firebaserc and the Firebase web app: ' + [...invalid].join(', '));
  process.exitCode = 1;
} else {
  console.log('Release settings passed offline checks.');
}
