/**
 * Emulator-only test data. Refuses to run without emulator hosts.
 */
import admin from 'firebase-admin';

const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const PROJECT = 'demo-tms-test';
if (!FIRESTORE_HOST || !AUTH_HOST) {
  console.error('Refusing to seed: start the emulators and set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST.');
  process.exit(1);
}
if (!FIRESTORE_HOST.startsWith('127.0.0.1') && !FIRESTORE_HOST.startsWith('localhost')) {
  console.error('Refusing to seed a non-local Firestore host:', FIRESTORE_HOST);
  process.exit(1);
}
if (!AUTH_HOST.startsWith('127.0.0.1') && !AUTH_HOST.startsWith('localhost')) {
  console.error('Refusing to seed a non-local Auth host:', AUTH_HOST);
  process.exit(1);
}

admin.initializeApp({ projectId: PROJECT });
const db = admin.firestore();
db.settings({ ignoreUndefinedProperties: true });
const stamp = (data) => ({ createdAt: data.createdAt || iso(now), updatedAt: data.updatedAt || iso(now), ...data });
const auth = admin.auth();

const TENANT = 'test-company';
const OTHER = 'other-company';
const now = new Date();
const iso = d => d.toISOString();
const dateOnly = d => d.toISOString().slice(0, 10);
const daysAgo = n => { const d = new Date(now); d.setDate(d.getDate() - n); return d; };

const USERS = [
  ['admin@test.local', 'Test123!', 'admin'],
  ['dispatcher@test.local', 'Test123!', 'dispatcher'],
  ['accountant@test.local', 'Test123!', 'accountant'],
  ['driver@test.local', 'Test123!', 'driver'],
  ['viewer@test.local', 'Test123!', 'viewer'],
  ['other-admin@test.local', 'Test123!', 'admin'],
];
const userIds = {};
for (const [email, password, role] of USERS) {
  try {
    const u = await auth.createUser({ email, password, displayName: role, emailVerified: true });
    userIds[email] = u.uid;
  } catch (e) {
    if (e.code !== 'auth/email-already-exists') throw e;
    userIds[email] = (await auth.getUserByEmail(email)).uid;
    await auth.updateUser(userIds[email], { emailVerified: true });
  }
  const isOtherAdmin = email === 'other-admin@test.local';
  const userTenant = isOtherAdmin ? OTHER : TENANT;
  await db.doc(`users/${userIds[email]}`).set({
    email, role: 'viewer', defaultTenantId: userTenant, updatedAt: iso(now), createdAt: iso(now),
  }, { merge: true });
  for (const tenant of [userTenant]) {
    await db.doc(`tenants/${tenant}/members/${userIds[email]}`).set({ email });

    await db.doc(`users/${userIds[email]}/memberships/${tenant}`).set({
      tenantId: tenant, tenantName: tenant === TENANT ? 'Test Company' : 'Other Test Company',
      role, active: true, joinedAt: iso(now),
    }, { merge: true });
  }
}

await db.doc(`tenants/${TENANT}`).set({ id: TENANT, name: 'Test Company', status: 'active', updatedAt: iso(now) }, { merge: true });
await db.doc(`tenants/${OTHER}`).set({ id: OTHER, name: 'Other Test Company', status: 'active', updatedAt: iso(now) }, { merge: true });
await db.doc(`tenants/${TENANT}/settings/companyProfile`).set({
  tenantId: TENANT, companyName: 'Test Company', address1: '1 Test St', city: 'Austin', state: 'TX', zip: '78701',
  factoringFeePercent: 2.5, isSetupComplete: true, updatedAt: iso(now), createdAt: iso(now),
  iftaRates: {
    quarter: `Q${Math.floor(now.getMonth() / 3) + 1}`, year: now.getFullYear(),
    source: 'TEST RATES', effectiveDate: dateOnly(now),
    rates: { TX: 20, OK: 18, NM: 21, AR: 22, LA: 20, CA: 45 },
  },
}, { merge: true });

// SEED_MODE=clean: logins and empty companies only, for a tester who enters
// all data by hand (L10 QA). Adds nothing else and deletes nothing.
if (process.env.SEED_MODE === 'clean') {
  await db.doc(`tenants/${TENANT}/settings/companyProfile`).update({ iftaRates: admin.firestore.FieldValue.delete() });
  console.log('Clean seed: logins and empty Test Company only. No drivers, loads or settlements added.');
  process.exit(0);
}

const drivers = [
  { id: 'drv-w2-1', currentTruckId: 'trk-3', firstName: 'Wendy', lastName: 'Two', type: 'Company', taxType: 'w2', payment: { type: 'per_mile', perMileRate: 0.62 } },
  { id: 'drv-w2-2', firstName: 'Walter', lastName: 'Wage', type: 'Company', taxType: 'w2', payment: { type: 'flat_rate', flatRate: 350 } },
  { id: 'drv-1099-1', firstName: 'Nina', lastName: 'Nine', type: 'Company', taxType: '1099', payment: { type: 'percentage', percentage: 30 } },
  { id: 'drv-oo-1', firstName: 'Oscar', lastName: 'Owner', type: 'OwnerOperator', payment: { type: 'percentage', percentage: 88, weeklyInsurance: 100 }, deductionPreferences: { fuel: false, insurance: true, maintenance: false, other: false }, currentTruckId: 'trk-lease' },
  { id: 'drv-oo-2', firstName: 'Olivia', lastName: 'Owner', type: 'OwnerOperator', payment: { type: 'percentage', percentage: 85 }, deductionPreferences: { fuel: true, insurance: false, maintenance: true, other: false }, currentTruckId: 'trk-2' },
];
const employees = [
  ...drivers.map((d, i) => ({ ...d, employeeType: 'driver', linkedUserId: userIds[d.id === 'drv-w2-1' ? 'driver@test.local' : ''] || (d.id === 'drv-w2-1' ? userIds['driver@test.local'] : undefined), employeeNumber: d.id, driverNumber: d.id, status: 'active', email: `${d.id}@test.local`, phone: `555-010${i}`, hiredAt: iso(daysAgo(200)), updatedAt: iso(now) })),
  { id: 'dispatcher-pct', firstName: 'Dana', lastName: 'Percent', linkedUserId: userIds['dispatcher@test.local'], employeeType: 'dispatcher', dispatcherCommissionType: 'percentage', dispatcherCommissionRate: 3, commissionBase: 'gross', status: 'active', updatedAt: iso(now) },
  { id: 'dispatcher-flat', firstName: 'Drew', lastName: 'Flat', employeeType: 'dispatcher', dispatcherCommissionType: 'flat_fee', dispatcherCommissionRate: 50, status: 'active', updatedAt: iso(now) },
  { id: 'dispatcher-mile', firstName: 'Dale', lastName: 'Mile', employeeType: 'dispatcher', dispatcherCommissionType: 'per_mile', dispatcherCommissionRate: 0.02, status: 'active', updatedAt: iso(now) },
  { id: 'office-1', firstName: 'Owen', lastName: 'Office', employeeType: 'office', status: 'active', updatedAt: iso(now) },
];
for (const e of employees) await db.doc(`tenants/${TENANT}/employees/${e.id}`).set(e, { merge: true });

const trucks = [
  { id: 'trk-lease', number: '101', truckNumber: '101', status: 'available', make: 'Freightliner', model: 'Cascadia', year: 2022, monthlyPayment: 1200, leaseStartDate: dateOnly(daysAgo(300)), monthlyInsuranceCost: 450, insurancePaidBy: 'company' },
  { id: 'trk-2', number: '102', truckNumber: '102', status: 'available', make: 'Kenworth', model: 'T680', year: 2021, monthlyPayment: 900, purchaseDate: dateOnly(daysAgo(500)) },
  { id: 'trk-3', number: '103', truckNumber: '103', status: 'in_transit', make: 'Volvo', model: 'VNL', year: 2020 },
  { id: 'trk-4', number: '104', truckNumber: '104', status: 'available', make: 'Peterbilt', model: '579', year: 2023 },
  { id: 'trk-5', number: '105', truckNumber: '105', status: 'maintenance', make: 'Mack', model: 'Anthem', year: 2019 },
  { id: 'trk-6', number: '106', truckNumber: '106', status: 'inactive', make: 'International', model: 'LT', year: 2018 },
];
for (const t of trucks) await db.doc(`tenants/${TENANT}/trucks/${t.id}`).set({ ...t, updatedAt: iso(now) }, { merge: true });
for (let i = 1; i <= 4; i++) await db.doc(`tenants/${TENANT}/trailers/trl-${i}`).set({ id: `trl-${i}`, trailerNumber: `T${i}0${i}`, status: 'available', updatedAt: iso(now) }, { merge: true });

const customers = Array.from({ length: 8 }, (_, i) => ({
  id: `cust-${i + 1}`, name: ['Acme Logistics', 'Blue Ridge Freight', 'Cactus Carriers', 'Delta Supply', 'Eagle Transport', 'Falcon Foods', 'Gulf Distributors', 'Harbor Goods'][i],
  mcNumber: `MC-100${i}`, isActive: i !== 7, updatedAt: iso(now), createdAt: iso(now),
}));
for (const c of customers) await db.doc(`tenants/${TENANT}/customers/${c.id}`).set(c, { merge: true });
for (const f of [{ id: 'fc-1', name: 'Test Factor A', feePercentage: 2.5 }, { id: 'fc-2', name: 'Test Factor B', feePercentage: 3 }]) {
  await db.doc(`tenants/${TENANT}/factoringCompanies/${f.id}`).set({ ...f, updatedAt: iso(now) }, { merge: true });
}

const statuses = ['available', 'dispatched', 'in_transit', 'delivered', 'invoiced', 'paid', 'completed', 'cancelled', 'tonu'];
const dispatchers = ['dispatcher-pct', 'dispatcher-flat', 'dispatcher-mile'];
const loads = [];
for (let i = 1; i <= 30; i++) {
  const status = statuses[i % statuses.length];
  const pickup = daysAgo(42 - i * 1.2);
  const delivery = new Date(pickup); delivery.setDate(delivery.getDate() + 2 + (i % 3));
  const driver = drivers[i % drivers.length];
  const truck = trucks[i % trucks.length];
  const dispatcher = dispatchers[i % dispatchers.length];
  const detention = i % 6 === 0 ? 250 : 0;
  const lumper = i % 5 === 0 ? 200 : 0;
  const lumperPaidBy = i % 10 === 0 ? 'driver' : (i % 15 === 0 ? 'broker' : 'company');
  const rate = 1200 + i * 75;
  const load = {
    id: `load-${i}`, loadNumber: `T${1000 + i}`, status, customerId: customers[i % 8].id,
    customerName: customers[i % 8].name, brokerName: customers[i % 8].name,
    driverId: driver.id, driverName: `${driver.firstName} ${driver.lastName}`,
    dispatcherId: dispatcher, dispatcherName: employees.find(e => e.id === dispatcher).firstName,
    truckId: truck.id, truckNumber: truck.number, trailerId: `trl-${(i % 4) + 1}`,
    originCity: 'Austin', originState: 'TX', destCity: i % 2 ? 'Oklahoma City' : 'Tulsa', destState: 'OK',
    pickupDate: dateOnly(pickup), deliveryDate: dateOnly(delivery),
    rate, fscAmount: 100, detentionAmount: detention, layoverAmount: i % 9 === 0 ? 150 : 0,
    lumperFee: lumper, lumperAmount: lumper, lumperPaidBy, otherAccessorials: 0,
    grandTotal: rate + 100 + detention + (i % 9 === 0 ? 150 : 0) + lumper,
    miles: 380 + (i % 5) * 40, stateMiles: [{ state: 'TX', miles: 200 }, { state: 'OK', miles: 180 + (i % 5) * 40 }],
    isFactored: i % 3 !== 0, factoringCompanyId: i % 3 !== 0 ? 'fc-1' : undefined,
    factoringFeePercent: i % 3 !== 0 ? 2.5 : undefined,
    dispatcherCommissionType: dispatcher === 'dispatcher-flat' ? 'flat_fee' : dispatcher === 'dispatcher-mile' ? 'per_mile' : 'percentage',
    dispatcherCommissionRate: dispatcher === 'dispatcher-flat' ? 50 : dispatcher === 'dispatcher-mile' ? 0.02 : 3,
    dispatcherCommissionAmount: dispatcher === 'dispatcher-flat' ? 50 : dispatcher === 'dispatcher-mile' ? (380 + (i % 5) * 40) * 0.02 : (rate + 100) * 0.03,
    createdAt: iso(pickup), updatedAt: iso(now),
  };
  if (status === 'tonu') { load.rate = 0; load.grandTotal = 100; }
  loads.push(load);
  await db.doc(`tenants/${TENANT}/loads/${load.id}`).set(load, { merge: true });
}

for (const [idx, driverId] of ['drv-oo-1', 'drv-oo-2'].entries()) {
  await db.doc(`tenants/${TENANT}/expenses/fuel-oo-${idx}`).set({
    id: `fuel-oo-${idx}`, date: dateOnly(daysAgo(5 + idx)), type: 'fuel', category: 'fuel',
    description: 'TEST company-paid fuel', amount: 450 + idx * 50, gallons: 100 + idx * 10,
    state: 'TX', driverId, truckId: drivers.find(d => d.id === driverId).currentTruckId,
    paidBy: 'company', status: 'approved', updatedAt: iso(now),
  }, { merge: true });
  await db.doc(`tenants/${TENANT}/expenses/repair-oo-${idx}`).set({
    id: `repair-oo-${idx}`, date: dateOnly(daysAgo(6 + idx)), type: 'maintenance', category: 'maintenance',
    description: 'TEST repair', amount: 300 + idx * 100, driverId, paidBy: 'company', status: 'approved', updatedAt: iso(now),
  }, { merge: true });
}

// Browser smoke tests must generate their own settlements through the UI.
if (process.env.R2_BROWSER_SMOKE !== '1') {
  const settlementLoads = loads.slice(0, 3);
  const settlementDates = settlementLoads.map(l => l.deliveryDate).sort();
  const settlementBase = {
    type: 'driver', payType: 'percentage', grossPay: 2500, totalDeductions: 500, netPay: 2000,
    periodStart: settlementDates[0], periodEnd: settlementDates[settlementDates.length - 1],
    loadIds: settlementLoads.map(l => l.id),
    createdAt: iso(now), updatedAt: iso(now),
  };
  await db.doc(`tenants/${TENANT}/settlements/set-paid`).set({ ...settlementBase, id: 'set-paid', settlementNumber: 'SET-TEST-PAID', driverId: 'drv-oo-1', driverName: 'Oscar Owner', status: 'paid', paidAt: iso(daysAgo(7)) }, { merge: true });
  await db.doc(`tenants/${TENANT}/settlements/set-pending`).set({ ...settlementBase, id: 'set-pending', settlementNumber: 'SET-TEST-PENDING', driverId: 'drv-w2-1', driverName: 'Wendy Two', userId: userIds['driver@test.local'], taxType: 'w2', status: 'pending' }, { merge: true });
  await db.doc(`tenants/${TENANT}/settlements/set-dispatcher`).set({ ...settlementBase, id: 'set-dispatcher', settlementNumber: 'SET-TEST-DISPATCHER', type: 'dispatcher', dispatcherId: 'dispatcher-pct', driverId: undefined, driverName: undefined, userId: userIds['dispatcher@test.local'], status: 'pending' }, { merge: true });
}

await db.doc(`tenants/${OTHER}/loads/other-load`).set({ id: 'other-load', loadNumber: 'OTHER-1', status: 'delivered', rate: 999, customerName: 'Other Customer', createdAt: iso(now), updatedAt: iso(now) }, { merge: true });
for (const coll of ['employees','trucks','trailers','customers','factoringCompanies','loads','expenses','settlements']) {
  const snap = await db.collection(`tenants/${TENANT}/${coll}`).get();
  for (const doc of snap.docs) {
    const data = doc.data();
    if (!data.createdAt || !data.updatedAt) {
      await doc.ref.set({ createdAt: data.createdAt || data.updatedAt || iso(now), updatedAt: data.updatedAt || iso(now) }, { merge: true });
    }
  }
}
for (const coll of ['users']) {
  const snap = await db.collection(coll).get();
  for (const doc of snap.docs) {
    const data = doc.data();
    if (!data.createdAt || !data.updatedAt) await doc.ref.set({ createdAt: data.createdAt || iso(now), updatedAt: data.updatedAt || iso(now) }, { merge: true });
  }
}

console.log('Seeded TEST COMPANY: 30 loads, 9 employees, 6 trucks, 4 trailers, 8 customers, 2 factors.');
console.log('Also seeded OTHER COMPANY with 1 load.');
