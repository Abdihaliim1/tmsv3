// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('T6t npm ci gives everything npm run test:rules needs', () => {
  it('test:rules uses the firebase CLI, and firebase-tools is a dev dependency', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['test:rules']).toMatch(/^firebase /);
    expect(pkg.devDependencies['firebase-tools']).toBeTruthy();
  });
});
