import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import admin from 'firebase-admin';
import { buildInvoiceLinkedLoadPatch } from '../../src/services/invoiceLoadPatch';

const PROJECT = 'demo-tmsv3-rules';
const FS = 'http://127.0.0.1:8085';
const AUTH = 'http://127.0.0.1:9099';
let env: RulesTestEnvironment;
let adminApp: admin.app.App;

const tokens = new Map<string, string>();
async function idToken(uid: string): Promise<string> {
  if (tokens.get(uid)) return tokens.get(uid)!;
  const customToken = await adminApp.auth().createCustomToken(uid);
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: customToken, returnSecureToken: true }),
  });
  const json = await res.json() as { idToken?: string };
  if (!json.idToken) throw new Error('No idToken: ' + JSON.stringify(json));
  tokens.set(uid, json.idToken);
  return json.idToken;
}

async function fsGet(uid: string, path: string): Promise<number> {
  const token = await idToken(uid);
  const res = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.status;
}
async function fsList(uid: string, collection: string): Promise<number> {
  const token = await idToken(uid);
  const res = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${collection}`, { headers: { Authorization: `Bearer ${token}` } });
  return res.status;
}
function encodeValue(v: unknown): Record<string, unknown> {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k,x]) => [k, encodeValue(x)])) } };
  return { stringValue: String(v ?? '') };
}
async function fsPatch(uid: string, path: string, fields: Record<string, unknown>): Promise<number> {
  const token = await idToken(uid);
  const mask = Object.keys(fields).map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const res = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${path}?${mask}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k,v]) => [k, encodeValue(v)])) }),
  });
  return res.status;
}
async function fsPut(uid: string, path: string): Promise<number> {
  const token = await idToken(uid);
  const res = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields: { loadNumber: { stringValue: 'NEW' } } }),
  });
  return res.status;
}

beforeAll(async () => {
  adminApp = admin.initializeApp({ projectId: PROJECT }, 'rules-test');
  for (const uid of ['dispatcher-uid', 'admin-other', 'viewer-uid', 'inactive-uid', 'driver-uid', 'accountant-uid']) {
    try { await adminApp.auth().createUser({ uid, email: `${uid}@rules.test` }); }
    catch (e) { if ((e as { code?: string }).code !== 'auth/uid-already-exists') throw e; }
  }
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'tenants/test-company'), { name: 'Test Company' });
    await setDoc(doc(db, 'tenants/test-company/loads/l1'), { loadNumber: 'L1', rate: 1000, status: 'delivered' });
    await setDoc(doc(db, 'tenants/test-company/employees/e1'), { firstName: 'E' });
    await setDoc(doc(db, 'tenants/test-company/settlements/s1'), { status: 'pending' });
    await setDoc(doc(db, 'users/dispatcher-uid'), { role: 'dispatcher' });
    await setDoc(doc(db, 'users/dispatcher-uid/memberships/test-company'), { role: 'dispatcher', active: true });
    await setDoc(doc(db, 'users/admin-other'), { role: 'admin' });
    await setDoc(doc(db, 'users/admin-other/memberships/other-company'), { role: 'admin', active: true });
    await setDoc(doc(db, 'users/viewer-uid'), { role: 'viewer' });
    await setDoc(doc(db, 'users/viewer-uid/memberships/test-company'), { role: 'viewer', active: true });
    await setDoc(doc(db, 'users/inactive-uid'), { role: 'driver' });
    await setDoc(doc(db, 'users/inactive-uid/memberships/test-company'), { role: 'driver', active: false });
    await setDoc(doc(db, 'users/accountant-uid'), { role: 'accountant' });
    await setDoc(doc(db, 'users/accountant-uid/memberships/test-company'), { role: 'accountant', active: true });
    await setDoc(doc(db, 'users/driver-uid'), { role: 'driver' });
    await setDoc(doc(db, 'users/driver-uid/memberships/test-company'), { role: 'driver', active: true });
    await setDoc(doc(db, 'tenants/test-company/employees/driver-emp'), { firstName: 'Driver', linkedUserId: 'driver-uid' });
    await setDoc(doc(db, 'tenants/test-company/settlements/driver-set'), { status: 'pending', userId: 'driver-uid' });
    await setDoc(doc(db, 'tenants/test-company/settlements/dispatcher-set'), { status: 'pending', userId: 'dispatcher-uid', type: 'dispatcher' });
  });
}, 30000);

afterAll(async () => { await env?.cleanup(); await adminApp?.delete(); });

describe('T4c tenant membership rules', () => {
  it('lets a test-company dispatcher read tenant and loads', async () => {
    expect(await fsGet('dispatcher-uid', 'tenants/test-company')).toBe(200);
    expect(await fsGet('dispatcher-uid', 'tenants/test-company/loads/l1')).toBe(200);
  });

  it('blocks other-admin from test-company tenant, loads, employees and settlements', async () => {
    expect(await fsGet('admin-other', 'tenants/test-company')).toBe(403);
    expect(await fsGet('admin-other', 'tenants/test-company/loads/l1')).toBe(403);
    expect(await fsGet('admin-other', 'tenants/test-company/employees/e1')).toBe(403);
    expect(await fsGet('admin-other', 'tenants/test-company/settlements/s1')).toBe(403);
  });

  it('blocks a viewer from writing a load', async () => {
    expect(await fsPut('viewer-uid', 'tenants/test-company/loads/new')).toBe(403);
  });

  it('lets a dispatcher list the employees collection', async () => {
    expect(await fsList('dispatcher-uid', 'tenants/test-company/employees')).toBe(200);
  });

  it('forces driver/viewer to constrained queries and refuses full collections', async () => {
    expect(await fsList('driver-uid', 'tenants/test-company/employees')).toBe(403);
    expect(await fsList('viewer-uid', 'tenants/test-company/settlements')).toBe(403);
  }, 15000);

  it('lets a driver read only their own employee and settlement', async () => {
    expect(await fsGet('driver-uid', 'tenants/test-company/employees/driver-emp')).toBe(200);
    expect(await fsGet('driver-uid', 'tenants/test-company/settlements/driver-set')).toBe(200);
    expect(await fsGet('driver-uid', 'tenants/test-company/employees/e1')).toBe(403);
    expect(await fsGet('driver-uid', 'tenants/test-company/settlements/s1')).toBe(403);
  });

  it('blocks viewer from employee pay, settlements and creating expenses', async () => {
    expect(await fsGet('viewer-uid', 'tenants/test-company/employees/e1')).toBe(403);
    expect(await fsGet('viewer-uid', 'tenants/test-company/settlements/s1')).toBe(403);
    const token = await idToken('viewer-uid');
    const res = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/tenants/test-company/expenses/new`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { amount: { doubleValue: 10 } } }),
    });
    expect(res.status).toBe(403);
  });

  it('blocks a user with an inactive membership', async () => {
    expect(await fsGet('inactive-uid', 'tenants/test-company')).toBe(403);
  });
  it('accepts the exact invoice-linked load patch as accountant', async () => {
    const load = { id:'l1', loadNumber:'L1', rate:1000, status:'delivered', statusHistory:[] } as never;
    const invoice = { id:'inv1', invoiceNumber:'INV-1', isFactored:false } as never;
    const user = { uid:'accountant-uid', role:'accountant', email:'a@test.local', displayName:'A' } as never;
    const patch = buildInvoiceLinkedLoadPatch(load, invoice, user, []);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', patch as Record<string, unknown>)).toBe(200);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { pay: 5 })).toBe(403);
  });
  it('lets accountant update billing fields but not rate or driver', async () => {
    expect(await fsGet('accountant-uid', 'tenants/test-company/loads/l1')).toBe(200);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { status:'invoiced' })).toBe(200);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { rate:9999 })).toBe(403);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { driverId:'other' })).toBe(403);
  });
  it('dispatcher can create empty-move trip; driver cannot', async () => {
    expect(await fsPatch('dispatcher-uid', 'tenants/test-company/trips/empty-1', { isEmptyMove:true, totalMiles:150 })).toBe(200);
    expect(await fsPatch('driver-uid', 'tenants/test-company/trips/empty-2', { isEmptyMove:true, totalMiles:150 })).toBe(403);
  });
  it('admin may import delivered; dispatcher may not; paid/invoiced never', async () => {
    expect(await fsPatch('admin-other', 'tenants/other-company/loads/imp-d', { status:'delivered', importedAsDelivered:true })).toBe(200);
    expect(await fsPatch('dispatcher-uid', 'tenants/test-company/loads/imp-d2', { status:'delivered', importedAsDelivered:true })).toBe(403);
    expect(await fsPatch('admin-other', 'tenants/other-company/loads/imp-paid', { status:'paid', importedAsDelivered:true })).toBe(403);
    expect(await fsPatch('admin-other', 'tenants/other-company/loads/imp-inv', { status:'invoiced', importedAsDelivered:true })).toBe(403);
  });
  it('accountant can set settlement links but not rate or driver', async () => {
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { settlementId:'s1', settlementNumber:'ST-1', settledAt:'2026-12-01' })).toBe(200);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { dispatcherSettlementId:'d1', dispatcherSettlementNumber:'DSP-1' })).toBe(200);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { rate:9999 })).toBe(403);
    expect(await fsPatch('accountant-uid', 'tenants/test-company/loads/l1', { driverId:'other' })).toBe(403);
  });
});
