/**
 * R2b-3: drivers can open their old receipts again (after the migration tags them) and the
 * operating documents (BOL, rate confirmation) of their company; never another company's
 * files, never invoice or settlement files.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import admin from 'firebase-admin';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { getBytes, ref } from 'firebase/storage';
// @ts-expect-error plain JS module
import { applyReceiptOwners, planReceiptOwners } from '../../scripts/lib/receiptOwners.mjs';

// The Storage emulator reads Firestore in the CLI's own project (see storage.round2).
const projectId = 'demo-tmsv3-rules';
const bucketName = `${projectId}.appspot.com`;
const T = 'receipt-co';
const oldReceipt = `tenants/${T}/expenses/receipts/1700000000000_fuel.pdf`;
const bol = `tenants/${T}/loads/RL1/BOL/v1_bol.pdf`;
const settlementFile = `tenants/${T}/settlements/S1/statement/v1_s.pdf`;
const otherBol = 'tenants/receipt-other/loads/X/BOL/v1_bol.pdf';
const app = admin.initializeApp({ projectId, storageBucket: bucketName }, 'receipt-owners-test');
const db = app.firestore();
const bucket = app.storage().bucket(bucketName);
let env: RulesTestEnvironment;
const read = (uid: string, path: string) => getBytes(ref(env.authenticatedContext(uid).storage(`gs://${bucketName}`), path));
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'storage/unauthorized' });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId,
    storage: { host: '127.0.0.1', port: 9199, rules: readFileSync('storage.rules', 'utf8') },
  });
  for (const [uid, t] of [['rc-driver', T], ['rc-driver2', T], ['rc-foreign', 'receipt-other']]) {
    await db.doc(`users/${uid}/memberships/${t}`).set({ tenantId: t, role: 'driver', active: true });
  }
  await db.doc(`tenants/${T}`).set({ name: 'Receipt Co' });
  await db.doc(`tenants/${T}/employees/D1`).set({ firstName: 'Dee', linkedUserId: 'rc-driver' });
  await db.doc(`tenants/${T}/expenses/E1`).set({ type: 'fuel', amount: 80, driverId: 'D1', receipt: oldReceipt });
  for (const path of [oldReceipt, bol, settlementFile, otherBol]) {
    await bucket.file(path).save(Buffer.from('%PDF-1.4\n%%EOF'), { contentType: 'application/pdf' });
  }
}, 30000);
afterAll(async () => { await env?.cleanup(); await app.delete(); });

describe('Driver files (R2b-3)', () => {
  it('an old receipt without an owner tag: refused, then tagged by the migration, then the driver opens it', async () => {
    await denied(read('rc-driver', oldReceipt));
    const plan = await planReceiptOwners(db, bucket);
    expect(plan.tag).toEqual([{ tenantId: T, expenseId: 'E1', path: oldReceipt, ownerUid: 'rc-driver' }]);
    await applyReceiptOwners(bucket, plan);
    await expect(read('rc-driver', oldReceipt)).resolves.toBeTruthy();
    await denied(read('rc-driver2', oldReceipt));
    expect((await planReceiptOwners(db, bucket)).tag).toEqual([]);
  });

  it('a driver opens the BOL of their own company, not another company, not settlement files', async () => {
    await expect(read('rc-driver', bol)).resolves.toBeTruthy();
    await denied(read('rc-foreign', bol));
    await denied(read('rc-driver', otherBol));
    await denied(read('rc-driver', settlementFile));
  });
});
