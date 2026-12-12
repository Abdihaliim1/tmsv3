# Round 2 finished on fix/claude-r2b

Base: Codex's `fix/codex-r1-r2` (c087ece). Round 1 of that branch is already merged into
`rules/t6t`. This branch keeps Codex's Round 2 security work and fixes what blocked it.
Emulators only. Nothing deployed, nothing merged.

| Fix | What changed | Test | Undo result |
|---|---|---|---|
| R2b-1 No lockout | Membership with no `active` flag counts as active; membership with no role uses the role on the user's profile (users cannot change it). Same in database rules, file rules and the app. | `legacyMembership.r2b` (5), `activeMembership.r2b` (3) | 4 of 5 and 2 of 3 fail |
| R2b-1 Migration | `scripts/migrate-memberships.mjs`: dry run by default; fills only missing tenantId, active and role; directory entries; platform claim with `--platform-claims`; lists anything unclear for review | `membershipMigration.r2b` (2) | suite cannot run without it |
| R2b-2 Admins manage people | Company access panel: add by email with a role, change role, suspend, reactivate. App Role back on the employee form (admin only). Own company only, never their own access. | `adminMembers.r2b` (3), `grantAccessApp.r2b` (3) | 3 of 6 fail |
| R2b-3 Driver files | Every member opens operating documents (BOL, rate confirmation, POD, truck papers) of their company; invoices and settlements stay admin and accountant. `--receipts` tags old receipts with the driver's login. | `receiptOwners.r2b` (2), `storage.round2` viewer test | 2 of 13 fail |
| R2b-4 Restored behaviour | Dispatcher Delivered to Invoiced (status step only); accountant Invoiced or Paid back to Delivered; admin deletes a paid invoice after confirming; driver without a truck reports fuel. Old tests back to their original values. | `restored.r2b` (4), `cancelDelivered.t6t`, `t6tAccountant` | 5 of 11, 1 of 3, 1 of 24 fail |
| R2b-5 Old settlements | Processed to Paid skips the net check (no money changes), so old processed settlements can be paid. Money stays frozen; delete stays refused. | `legacySettlement.r2b` (2) | 1 of 2 fails |
| Test runner | Rules test files run one at a time (shared Storage emulator project). | full suite | |

Codex's new Round 2 tests that asserted the removed behaviour were changed to check the
restored behaviour; each change is marked `R2b` in the test and listed in the commit message.

## Results
- Rules and Storage emulator suite: 150 passed.
- Unit suite: 902 passed. TypeScript: 0 errors.
- Browser on the emulator: all five roles sign in; a dispatcher saved in today's production
  shape (no role or active flag on the membership) signs in as dispatcher; the migration
  dry run listed exactly that one change, `--write` applied it, a second run found nothing.
- Company access panel: role changed and changed back; adding an email that never signed in
  shows a clear message.

## Before release (owner)
1. Run `node scripts/migrate-memberships.mjs --project <id> --production <id>` (dry run) with
   a trusted operator's credentials. Read every "review" line. Then add `--write`, and
   `--receipts --bucket <bucket>` for old driver receipts, and `--platform-claims` if you use
   platform admins.
2. Storage needs the IAM grant and bucket CORS in `docs/PRIVATE-FILES.md`.
3. Change the old login that is still inside `tms-core-review.zip` and git history.
4. Open: the app shows a long dash as the empty placeholder in 33 places (from before);
   say if you want them replaced.
