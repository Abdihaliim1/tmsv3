import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  setDoc: vi.fn(),
  cloud: { value: { updatedAt: 't0' } as Record<string, unknown> | null },
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), doc: vi.fn((_db, path) => ({ path })), getDoc: vi.fn(), getDocs: vi.fn(),
  setDoc: h.setDoc, updateDoc: vi.fn(), deleteDoc: vi.fn(),
  deleteField: vi.fn(() => ({ __delete: true })), query: vi.fn(), orderBy: vi.fn(),
  onSnapshot: vi.fn(), writeBatch: vi.fn(),
  runTransaction: vi.fn(async (_db, cb) => cb({
    get: async () => ({ exists: () => h.cloud.value !== null, data: () => h.cloud.value }),
    set: (_ref, payload) => { h.cloud.value = { ...(h.cloud.value || {}), ...payload }; },
  })),
}));
vi.mock('../../lib/firebase', () => ({ db: {} }));

import { saveEmployee, updateDocumentWithVersion } from '../firestoreService';

const hasUndefined = (value: unknown): boolean => {
  if (value === undefined) return true;
  if (Array.isArray(value)) return value.some(hasUndefined);
  if (value && typeof value === 'object') return Object.values(value).some(hasUndefined);
  return false;
};

describe('T3d timestamp consistency', () => {
  beforeEach(() => { h.setDoc.mockClear(); h.cloud.value = { updatedAt: 't0' }; });

  it('allows two consecutive edits without reload', async () => {
    await updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 't1' } as never, 't0');
    expect((h.cloud.value as { updatedAt: string }).updatedAt).toBe('t1');
    await updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 't2' } as never, 't1');
    expect((h.cloud.value as { updatedAt: string }).updatedAt).toBe('t2');
  });

  it('refuses a real concurrent change', async () => {
    h.cloud.value = { updatedAt: 'other' };
    await expect(updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 't2' } as never, 't1'))
      .rejects.toThrow('This record was changed by someone else. Reload and try again.');
  });

  it('saveEmployee preserves its own updatedAt and drops undefined fields', async () => {
    await saveEmployee('t1', { id: 'e1', firstName: 'A', lastName: 'B', email: undefined, updatedAt: 't1' } as never);
    const payload = h.setDoc.mock.calls[0][1];
    expect(payload.updatedAt).toBe('t1');
    expect(hasUndefined(payload)).toBe(false);
  });
});
