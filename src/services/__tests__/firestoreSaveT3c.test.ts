import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  deleteSentinel: { __deleteField: true },
  setDocMock: vi.fn(),
  txSetMock: vi.fn(),
  cloudData: { value: { updatedAt: 'v1' } as Record<string, unknown> | null },
  offline: { value: false },
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), doc: vi.fn((_db, path) => ({ path })),
  getDoc: vi.fn(), getDocs: vi.fn(), setDoc: h.setDocMock, updateDoc: vi.fn(),
  deleteDoc: vi.fn(), deleteField: vi.fn(() => h.deleteSentinel),
  query: vi.fn(), orderBy: vi.fn(), onSnapshot: vi.fn(), writeBatch: vi.fn(),
  runTransaction: vi.fn(async (_db, cb) => {
    if (h.offline.value) throw Object.assign(new Error('offline'), { code: 'unavailable' });
    return cb({
      get: async () => ({ exists: () => h.cloudData.value !== null, data: () => h.cloudData.value }),
      set: h.txSetMock,
    });
  }),
}));
vi.mock('../../lib/firebase', () => ({ db: {} }));

import { saveEmployee, updateDocumentWithVersion } from '../firestoreService';

const hasUndefined = (value: unknown): boolean => {
  if (value === undefined) return true;
  if (Array.isArray(value)) return value.some(hasUndefined);
  if (value && typeof value === 'object') return Object.values(value).some(hasUndefined);
  return false;
};

describe('T3c Firestore save payloads', () => {
  beforeEach(() => {
    h.setDocMock.mockClear(); h.txSetMock.mockClear(); h.cloudData.value = { updatedAt: 'v1' }; h.offline.value = false;
  });

  it('employee without SSN has no undefined values and deletes ssn', async () => {
    await saveEmployee('t1', { id: 'e1', firstName: 'A', lastName: 'B', driverNumber: '1', ssn: undefined } as never);
    const payload = h.setDocMock.mock.calls[0][1];
    expect(hasUndefined(payload)).toBe(false);
    expect(payload.ssn).toBe(h.deleteSentinel);
    expect('ssnLast4' in payload).toBe(false);
  });

  it('employee with SSN keeps only last4', async () => {
    await saveEmployee('t1', { id: 'e1', firstName: 'A', lastName: 'B', ssn: '123-45-6789' } as never);
    const payload = h.setDocMock.mock.calls[0][1];
    expect(payload.ssnLast4).toBe('6789');
    expect(JSON.stringify(payload)).not.toContain('123-45');
  });

  it('load transaction payload has no undefined values', async () => {
    await updateDocumentWithVersion('t1', 'loads', {
      id: 'l1', lockedAt: undefined, isLocked: undefined, updatedAt: 'v1',
    } as never, 'v1');
    const payload = h.txSetMock.mock.calls[0][1];
    expect(hasUndefined(payload)).toBe(false);
    expect(payload.updatedAt).toBeTruthy();
  });

  it('refuses stale form versions', async () => {
    await expect(updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 'v2' } as never, 'v0'))
      .rejects.toThrow('This record was changed by someone else. Reload and try again.');
    expect(h.txSetMock).not.toHaveBeenCalled();
  });

  it('refuses an unversioned edit when the server already has a version', async () => {
    await expect(updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 'v2' }))
      .rejects.toThrow('changed by someone else');
    expect(h.txSetMock).not.toHaveBeenCalled();
  });

  it('permits the first version on a legacy record, without recreating a missing load', async () => {
    h.cloudData.value = { rate: 1000 };
    await updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 'v2' });
    h.cloudData.value = null;
    await expect(updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 'v3' }))
      .rejects.toThrow();
    expect(h.txSetMock).toHaveBeenCalledTimes(1);
  });

  it('does not queue a blind overwrite offline and checks for changes on retry', async () => {
    h.offline.value = true;
    const save = () => updateDocumentWithVersion('t1', 'loads', { id: 'l1', updatedAt: 'v2' }, 'v1');
    await expect(save()).rejects.toThrow();
    expect(h.setDocMock).not.toHaveBeenCalled();
    h.offline.value = false;
    h.cloudData.value = { updatedAt: 'other' };
    await expect(save()).rejects.toThrow('changed by someone else');
    expect(h.txSetMock).not.toHaveBeenCalled();
  });
});
