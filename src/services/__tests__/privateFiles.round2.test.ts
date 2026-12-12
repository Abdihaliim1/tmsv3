import { it, expect, vi, beforeEach } from 'vitest';
import type { FirebaseStorage } from 'firebase/storage';
import { privateFilePath, readPrivateFile, uploadReceipt } from '../privateFiles';

const sdk = vi.hoisted(() => ({ ref: vi.fn(), getBytes: vi.fn(), uploadBytes: vi.fn() }));
vi.mock('firebase/storage', () => sdk);

const bucket = 'demo-tms-test.appspot.com';
const storage = { app: { options: { storageBucket: bucket } } } as FirebaseStorage;
const receipt = 'tenants/A/expenses/receipts/123_fuel.pdf';
const bol = 'tenants/A/plannedLoads/123/BOL/v1_123_bol.jpg';
const legacy = (path: string) =>
  `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=old-fixture`;

beforeEach(() => {
  vi.clearAllMocks();
  sdk.getBytes.mockResolvedValue(new ArrayBuffer(8));
  sdk.ref.mockImplementation((_storage, path) => ({ fullPath: path }));
});

it('persists a tenant path without issuing a token when attaching a receipt', async () => {
  const upload = new File(['photo'], 'fill up.JPG', { type: 'image/jpeg' });
  const path = await uploadReceipt(storage, 'A', 'member-a', upload);
  expect(path).toMatch(/^tenants\/A\/expenses\/receipts\/[^/?#]+_fill_up\.JPG$/);
  expect(sdk.uploadBytes).toHaveBeenCalledWith({ fullPath: path }, upload,
    expect.objectContaining({ contentType: 'image/jpeg', customMetadata: { ownerUid: 'member-a' } }));
});

it.each([receipt, bol])('uses authenticated reads even for a legacy reference to %s', async path => {
  const kind = path === receipt ? 'receipt' : 'document';
  for (const stored of [path, legacy(path), `gs://${bucket}/${path}`]) {
    const blob = await readPrivateFile(storage, 'A', stored, kind);
    expect(sdk.ref).toHaveBeenLastCalledWith(storage, path);
    expect(sdk.getBytes).toHaveBeenLastCalledWith({ fullPath: path }, 25 * 1024 * 1024);
    expect(blob.type).toBe(path === receipt ? 'application/pdf' : 'image/jpeg');
  }
});

it('rejects another company, another bucket and external links before any request', async () => {
  const bad = [
    legacy(receipt.replace('/A/', '/B/')), legacy(receipt).replace(bucket, 'other.appspot.com'),
    legacy(receipt).replace('firebasestorage.googleapis.com', 'fake-firebasestorage.googleapis.com'),
    'https://example.invalid/receipt.pdf', 'javascript:void(0)', 'tenants/A/expenses/receipts/../a.pdf',
    receipt + '?token=abc', bol,
  ];
  for (const candidate of bad) {
    expect(privateFilePath(storage, 'A', candidate, 'receipt')).toBeNull();
    await expect(readPrivateFile(storage, 'A', candidate, 'receipt')).rejects.toThrow();
  }
  expect(sdk.getBytes).not.toHaveBeenCalled();
});

it('rejects name and type mismatches, oversized files and missing tenant context locally', async () => {
  for (const file of [
    new File(['x'], 'bad.exe', { type: 'application/pdf' }),
    new File(['x'], 'photo.png', { type: 'text/html' }),
    { name: 'big.pdf', type: 'application/pdf', size: 30 * 1024 * 1024 } as File,
  ]) await expect(uploadReceipt(storage, 'A', 'member-a', file)).rejects.toThrow();
  await expect(uploadReceipt(storage, null, 'member-a', new File(['x'], 'x.pdf'))).rejects.toThrow();
  expect(sdk.uploadBytes).not.toHaveBeenCalled();
});
