/**
 * Rehearse trusted account provisioning with demo data only.
 * See setup-first-user-manual.md. Never accepts a password or a project override.
 */
import admin from 'firebase-admin';

const roles = ['admin', 'accountant', 'dispatcher', 'driver', 'viewer'];
const validId = (value?: string) => !!value && /^[A-Za-z0-9_-]{1,128}$/.test(value);

async function provision() {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
      process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8085') {
    throw new Error('The local Auth and Firestore emulators are required.');
  }
  const [uid, email, company, role, employeeId] = process.argv.slice(2);
  if (!validId(uid) || !email || !validId(company) || !roles.includes(role) ||
      (employeeId !== undefined && !validId(employeeId))) {
    throw new Error('Expected UID, verified email, company ID, role and optional employee ID.');
  }
  const app = admin.initializeApp({ projectId: 'demo-tms-test' });
  try {
    const user = await app.auth().getUser(uid);
    if (user.disabled || !user.emailVerified || user.email?.toLowerCase() !== email.toLowerCase()) {
      throw new Error('Verify the active Auth account UID and email before provisioning.');
    }
    const db = app.firestore();
    const companyRef = db.doc(`tenants/${company}`);
    const membership = db.doc(`users/${uid}/memberships/${company}`);
    const employee = employeeId ? companyRef.collection('employees').doc(employeeId) : null;
    await db.runTransaction(async tx => {
      const tenant = await tx.get(companyRef);
      if (!tenant.exists || tenant.get('status') !== 'active') throw new Error('An active company is required.');
      const old = await tx.get(membership);
      if (employee) {
        const row = await tx.get(employee);
        if (!row.exists || (row.get('linkedUserId') && row.get('linkedUserId') !== uid)) {
          throw new Error('Choose an existing employee without another login.');
        }
        tx.update(employee, { linkedUserId: uid });
      }
      const now = new Date().toISOString();
      tx.set(membership, {
        tenantId: company, tenantName: tenant.get('name') || company,
        role, active: true, joinedAt: old.get('joinedAt') || now, updatedAt: now,
      }, { merge: true });
      tx.set(companyRef.collection('members').doc(uid), { email: email.toLowerCase() });
    });
    console.log('Demo account provisioned. Sign in again and check Company access.');
  } finally {
    await app.delete();
  }
}

provision().catch(error => {
  console.error(error instanceof Error ? error.message : 'Account provisioning failed.');
  process.exitCode = 1;
});
