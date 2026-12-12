import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { deleteObject, getBytes, getMetadata, listAll, ref, updateMetadata, uploadBytes } from 'firebase/storage';

// The Storage emulator reads Firestore in the CLI's own project. Never substitute
// a per-suite project ID here. Isolate the fixtures by UID, tenant and object path.
const projectId = 'demo-tmsv3-rules';
const company = 'storage-company-a';
const base = `tenants/${company}`;
const receipts = `${base}/expenses/receipts`;
const receipt = `${receipts}/fuel.pdf`;
const bol = `${base}/loads/storage-load/BOL/v1_bol.pdf`;
const pdf = { contentType: 'application/pdf' };
const bytes = new TextEncoder().encode('%PDF-1.4\n%%EOF');
let env: RulesTestEnvironment;

const file = (uid: string | null, path = receipt) => {
  const ctx = uid ? env.authenticatedContext(uid) : env.unauthenticatedContext();
  return ref(ctx.storage(`gs://${projectId}.appspot.com`), path);
};
const denied = (operation: Promise<unknown>) =>
  expect(operation).rejects.toMatchObject({ code: 'storage/unauthorized' });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8085 },
    storage: { host: '127.0.0.1', port: 9199, rules: readFileSync('storage.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    for (const [uid, tenant, role, active] of [
      ['storage-a', company, 'admin', true],
      ['storage-b', 'storage-company-b', 'admin', true],
      ['storage-inactive', company, 'admin', false],
      ['storage-viewer', company, 'viewer', true],
      ['storage-driver', company, 'driver', true],
      ['storage-dispatcher', company, 'dispatcher', true],
      ['storage-accountant', company, 'accountant', true],
    ] as const) {
      await setDoc(doc(db, `users/${uid}/memberships/${tenant}`), { role, active });
    }
    await setDoc(doc(db, `users/storage-mismatch/memberships/${company}`),
      { tenantId: 'storage-company-b', active: true, role: 'admin' });
    await setDoc(doc(db, 'users/storage-stranger'), { role: 'admin', isPlatformAdmin: true });
    await setDoc(doc(db, 'users/storage-viewer'), { role: 'admin' });
  });
  await uploadBytes(file('storage-a'), bytes, pdf);
  await uploadBytes(file('storage-dispatcher', bol), bytes, pdf);
});

afterAll(async () => { await env?.cleanup(); });

describe('02: company files use live Firestore memberships', () => {
  it('allows a member to read and replace a receipt in the same company', async () => {
    expect(new Uint8Array(await getBytes(file('storage-a')))).toEqual(bytes);
    await uploadBytes(file('storage-accountant'), bytes, pdf);
    expect((await getMetadata(file('storage-a'))).size).toBe(bytes.length);
  });

  // R2b-3: storage-viewer moved to its own test below: it may open the BOL (read only).
  it.each(['storage-b', 'storage-stranger', 'storage-inactive', 'storage-mismatch', null])(
    'denies receipt and load access for %s, including signed-in nonmembers', async uid => {
      await denied(listAll(file(uid, receipts)));
      await denied(uploadBytes(file(uid, `${receipts}/new.pdf`), bytes, pdf));
      for (const path of [receipt, bol]) {
        const target = file(uid, path);
        await denied(getBytes(target));
        await denied(getMetadata(target));
        await denied(uploadBytes(target, bytes, pdf));
        await denied(updateMetadata(target, { contentType: 'application/pdf' }));
        await denied(deleteObject(target));
      }
    },
  );

  it('R2b-3: a viewer opens operating documents only, never receipts, and changes nothing', async () => {
    const uid = 'storage-viewer';
    await denied(getBytes(file(uid, receipt)));
    await denied(listAll(file(uid, receipts)));
    expect(new Uint8Array(await getBytes(file(uid, bol)))).toEqual(bytes);
    const target = file(uid, bol);
    await denied(uploadBytes(target, bytes, pdf));
    await denied(updateMetadata(target, { contentType: 'application/pdf' }));
    await denied(deleteObject(target));
  });

  it('rejects a 30 MiB object on both upload and replacement', async () => {
    const oversized = new Uint8Array(30 * 1024 * 1024);
    await denied(uploadBytes(file('storage-a', `${receipts}/big.pdf`), oversized, pdf));
    await denied(uploadBytes(file('storage-a'), oversized, pdf));
    expect((await getMetadata(file('storage-a'))).size).toBe(bytes.length);
  });

  it('rejects executable names, invalid MIME, and a nested receipt path', async () => {
    const executable = { contentType: 'application/x-msdownload' };
    await denied(uploadBytes(file('storage-a', `${receipts}/bad.exe`), bytes, executable));
    await denied(uploadBytes(file('storage-a', `${receipts}/renamed.EXE`), bytes, pdf));
    await denied(uploadBytes(file('storage-a', `${receipts}/nested/file.pdf`), bytes, pdf));
    await denied(uploadBytes(file('storage-a', `${receipts}/bad.pdf`), bytes, executable));
    await denied(uploadBytes(file('storage-a'), bytes, executable));
    await denied(updateMetadata(file('storage-a'), executable));
    await denied(uploadBytes(file('storage-a', bol), bytes, executable));
  });

  it('allows a driver to attach their own receipt without replacing company files', async () => {
    const owner = 'storage-driver';
    const mine = file(owner, `${receipts}/driver.pdf`);
    const metadata = { ...pdf, customMetadata: { ownerUid: owner } };
    await uploadBytes(mine, bytes, metadata);
    expect(new Uint8Array(await getBytes(mine))).toEqual(bytes);
    await denied(getBytes(file(owner)));
    await denied(uploadBytes(file(owner), bytes, metadata));
    await denied(uploadBytes(file(owner, `${receipts}/another.pdf`), bytes, {
      ...pdf, customMetadata: { ownerUid: 'other' },
    }));
    await denied(deleteObject(mine));
  });

  it('does not let an uploader delete operating documents or enumerate payroll', async () => {
    const target = file('storage-dispatcher', bol);
    expect((await getMetadata(target)).contentType).toBe('application/pdf');
    await denied(deleteObject(target));
    await denied(listAll(file('storage-dispatcher', `${base}/settlements`)));
  });
});
