/**
 * Membership migration for the company-role rules (R2b-1).
 *
 *   Dry run (default, writes nothing), against the emulator:
 *     FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node scripts/migrate-memberships.mjs --project demo-tms-test
 *   Apply on the emulator:      ... --write [--platform-claims]
 *   Old driver receipts:        add --receipts --bucket <bucket> to tag each receipt with
 *                               the login of the expense's driver (needs the Storage emulator
 *                               host FIREBASE_STORAGE_EMULATOR_HOST, or a real bucket).
 *   A real project needs both:  --project <id> --production <id>   (same id twice), and
 *                               Application Default Credentials of a trusted operator.
 * Run the dry run first, read every "review" line, then run with --write.
 */
import admin from 'firebase-admin';
import { applyMembershipMigration, planMembershipMigration } from './lib/membershipMigration.mjs';
import { applyReceiptOwners, planReceiptOwners } from './lib/receiptOwners.mjs';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const project = opt('--project');
const write = args.includes('--write');
const platformClaims = args.includes('--platform-claims');
const receipts = args.includes('--receipts');
const bucketName = opt('--bucket');
if (receipts && !bucketName) { console.error('Give --bucket <name> with --receipts.'); process.exit(1); }
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
if (!project) { console.error('Give --project <id>.'); process.exit(1); }
if (!emulator && opt('--production') !== project) {
  console.error('No emulator host set. To run against a real project pass --production with the same id as --project.');
  process.exit(1);
}
if (emulator && !/^(127\.0\.0\.1|localhost)/.test(emulator)) { console.error('Emulator host must be local.'); process.exit(1); }

admin.initializeApp({ projectId: project });
const db = admin.firestore();
const plan = await planMembershipMigration(db);
console.log(`Project ${project}${emulator ? ' (emulator)' : ''}: ${plan.changes.length} change(s), ${plan.review.length} to review, ${plan.platform.length} platform admin flag(s).`);
for (const c of plan.changes) console.log(`change  ${c.path}  ${JSON.stringify(c.patch)}`);
for (const r of plan.review) console.log(`review  users/${r.uid}/memberships/${r.tenantId}  ${r.reason}`);
for (const p of plan.platform) console.log(`platform  ${p.uid} ${p.email}${platformClaims ? '' : '  (claim not set without --platform-claims)'}`);
let receiptPlan = null;
const bucket = receipts ? admin.storage().bucket(bucketName) : null;
if (receipts) {
  receiptPlan = await planReceiptOwners(db, bucket);
  console.log(`Receipts: ${receiptPlan.tag.length} to tag, ${receiptPlan.review.length} to review.`);
  for (const t of receiptPlan.tag) console.log(`receipt  ${t.path}  owner ${t.ownerUid}`);
  for (const r of receiptPlan.review) console.log(`review  tenants/${r.tenantId}/expenses/${r.expenseId}  ${r.reason}`);
}
if (!write) { console.log('Dry run: nothing was written. Add --write to apply.'); process.exit(0); }
const done = await applyMembershipMigration(db, admin.auth(), plan, { applyPlatformClaims: platformClaims });
console.log(`Wrote ${done.written} document(s); set ${done.claims} platform claim(s).`);
if (receiptPlan) console.log(`Tagged ${(await applyReceiptOwners(bucket, receiptPlan)).tagged} receipt(s).`);
