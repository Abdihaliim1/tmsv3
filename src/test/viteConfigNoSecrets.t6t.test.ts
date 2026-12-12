// @vitest-environment node
import { describe, it, expect } from 'vitest';
import config from '../../vite.config';

describe('T6t the build does not put server secrets into browser code', () => {
  it('a GEMINI_API_KEY in the environment is not substituted into the bundle', () => {
    process.env.GEMINI_API_KEY = 'secret-key-should-not-ship';
    const fn = config as unknown as (e: { mode: string; command: string }) => Record<string, unknown>;
    const c = fn({ mode: 'production', command: 'build' });
    expect(JSON.stringify(c.define ?? {})).not.toContain('secret-key-should-not-ship');
    delete process.env.GEMINI_API_KEY;
  });
});
