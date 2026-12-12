// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { uploadEntityDocument } from '../documentService';

const writes = vi.hoisted(() => ({
  metadata: vi.fn(), resumable: vi.fn(), simple: vi.fn(), link: vi.fn(),
}));
vi.mock('../../lib/firebase', () => ({ db: {}, storage: {} }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn() }));
vi.mock('firebase/storage', () => ({
  ref: (_: unknown, path: string) => ({ fullPath: path }),
  uploadBytesResumable: writes.resumable, uploadBytes: writes.simple, getDownloadURL: writes.link,
}));
vi.mock('firebase/firestore', () => ({
  doc: (_: unknown, path: string) => path,
  getDoc: async () => ({ exists: () => true, data: () => ({}) }),
  updateDoc: writes.metadata, arrayUnion: (entry: unknown) => [entry], serverTimestamp: () => 'now',
}));

beforeEach(() => {
  vi.clearAllMocks();
  writes.resumable.mockImplementation(() => ({
    on: (_event: string, _progress: unknown, _error: unknown, done: () => void) => done(),
    snapshot: { ref: {} },
  }));
  writes.simple.mockResolvedValue({ ref: {} });
  writes.link.mockResolvedValue('https://example.invalid/?token=old');
});

it.each(['load', 'plannedLoad'] as const)('stores private paths for a %s upload, including the simple retry', async entityType => {
  if (entityType === 'plannedLoad') {
    writes.resumable.mockImplementationOnce(() => { throw new Error('UPLOAD_STALLED'); });
  }
  const result = await uploadEntityDocument({
    tenantId: 'A', entityId: 'load-1', actorUid: 'user-1', entityType, type: 'RATE_CON',
    file: new File(['fixture'], 'rate.pdf', { type: 'application/pdf' }),
  });
  expect(writes.link).not.toHaveBeenCalled();
  expect(result.storagePath).toMatch(/^tenants\/A\/(plannedLoads|loads)\/load-1\/RATE_CON\/v1_[^?#]+\.pdf$/);
  expect(result.url).toBe(result.storagePath);
  expect(writes.metadata.mock.calls[0][1]).toMatchObject({
    rateConUrl: result.storagePath, rateConfirmationUrl: result.storagePath,
    documents: [{ url: result.storagePath }], tmsDocuments: [{ url: result.storagePath }],
  });
});
