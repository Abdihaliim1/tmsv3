/**
 * Membership migration for the company-role rules (R2b-1).
 *
 *   Dry run (default, writes nothing), against the emulator:
 *     FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node scripts/migrate-memberships.mjs --project demo-tms-test
 *   Apply on the emulator:      ... --write [--platform-claims]
 *   A real project needs both:  --project <id> --production <id>   (same id twice), and
 *                               Application Default Credentials of a trusted operator.
 * Run the dry run first, read every "review" line, then run with --write.
 */
import admin from 'firebase-admin';
import { applyMembershipMigration, planMembershipMigration } from './lib/membershipMigration.mjs';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const project = opt('--project');
const write = args.includes('--write');
const platformClaims = args.includes('--platform-claims');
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
if (!write) { console.log('Dry run: nothing was written. Add --write to apply.'); process.exit(0); }
const done = await applyMembershipMigration(db, admin.auth(), plan, { applyPlatformClaims: platformClaims });
console.log(`Wrote ${done.written} document(s); set ${done.claims} platform claim(s).`);
