// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps shared logins out of the historical guides and source snapshots', () => {
  const files = [
    'AUTHENTICATION.md', 'CUSTOM_DOMAIN_SETUP.md', 'DEPLOYMENT_SUCCESS.md', 'SESSION_SUMMARY.md',
    'docs/CORE_VALUES_AND_LOGIC.md', 'tms-core-review/docs/CORE_VALUES_AND_LOGIC.md',
    'tms-core-review/src/context/AuthContext.tsx', 'TMS_CORE_COMBINED.ts',
  ];
  // Report filenames only, even if a real credential is accidentally added again.
  const login = /VALID_CREDENTIALS|password:\**\s*[`'"][^\s`'"]+[`'"]|login with:\s*`[^`]+`\s*\/\s*`/i;
  expect(files.filter(path => login.test(readFileSync(path, 'utf8')))).toEqual([]);
});

it('uses placeholders for Firebase web keys throughout setup notes', () => {
  const files = [
    'FIREBASE_SETUP_INSTRUCTIONS.md', 'FIX_API_KEY.md', 'FIX_API_KEY_RESTRICTIONS.md',
    'QUICK_FIX_FIREBASE.md', 'SETUP_FIREBASE_NOW.md', 'TEST_API_KEY.md',
  ];
  expect(files.filter(path => /AIza[\w-]{35}/.test(readFileSync(path, 'utf8')))).toEqual([]);
});
