import { describe, it, expect, vi } from 'vitest';

// A transaction that behaves like Firestore: any read after a write throws.
const h = vi.hoisted(() => ({ store: new Map<string, any>(), ops: [] as string[] }));
vi.mock('../../lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  serverTimestamp: () => 'ts',
  runTransaction: async (_db: unknown, fn: (t: any) => Promise<void>) => {
    let wrote = false;
    const t = {
      get: async (ref: { path: string }) => {
        if (wrote) throw new Error('Firestore transactions require all reads to be executed before all writes.');
        h.ops.push('get ' + ref.path);
        const v = h.store.get(ref.path);
        return { exists: () => v !== undefined, data: () => v };
      },
      set: (ref: { path: string }, v: any) => { wrote = true; h.ops.push('set ' + ref.path); h.store.set(ref.path, v); },
      delete: (ref: { path: string }) => { wrote = true; h.ops.push('delete ' + ref.path); h.store.delete(ref.path); },
    };
    await fn(t);
  },
}));
import { claimUniqueKey } from '../uniqueKeyService';

describe('T6t renaming a load number', () => {
  it('claims the new number and frees the old one, all reads before writes', async () => {
    await claimUniqueKey({ tenantId: 't1', kind: 'loadNumber', value: 'LOAD-7', entityId: 'l1' });
    h.ops.length = 0;
    await claimUniqueKey({ tenantId: 't1', kind: 'loadNumber', value: 'C1-01-03', entityId: 'l1', previousValue: 'LOAD-7' });
    const keys = [...h.store.keys()];
    expect(keys.some(k => k.toLowerCase().includes('c1-01-03'))).toBe(true);
    expect(keys.some(k => k.toLowerCase().includes('load-7'))).toBe(false);
    expect(h.ops.findIndex(o => o.startsWith('set'))).toBeGreaterThan(h.ops.lastIndexOf(h.ops.filter(o => o.startsWith('get')).pop()!) - 1);
  });
});
