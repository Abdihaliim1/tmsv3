# Codex: Round 2 redo (findings 01, 02, 04, 20)

Round 1 was reviewed and merged into `rules/t6t` (fast forward to 311d882). Thank you.

Round 2 (commits 04fc8c0, 5fd0a20, b048c5b, 6f54871 and the browser harness fe1b9b9 on
`fix/codex-r1-r2`) is NOT merged. Redo it on a new branch `fix/codex-r2b` made from the
current `rules/t6t`. You may cherry pick your own commits as a start.

## Same rules as before
- Emulators only. Never connect to or deploy to the real project somtms-fec81.
- No merge to main, no pull request merge. Push only your own branch.
- One commit per fix. Every fix needs a test that fails when you undo the fix; run that undo
  check and write the result in the commit message. "Undo replay pending" is not accepted.
- Do not delete, rename or simplify existing features. Do not change an old test's expected
  value. If you believe one must change, stop and ask the owner first.
- Write `FIXES-CODEX.md` (it was asked for and is missing): per fix, what changed, the test,
  the undo result.
- No em dashes anywhere, including UI text (Loads.tsx added the long dash character as an empty placeholder; use a plain hyphen or leave it blank).

## What must change before this can merge

1. Existing users must not be locked out after deploy (blocker).
   The rules now need `active == true` and a membership `role` in the five-role list, and
   platform admin only from the `isPlatformAdmin` claim. Production memberships may have no
   `active` field and no role (the role lived in `users/{uid}.role`).
   - Provide an Admin SDK migration script (dry run by default, prints what it would change,
     writes only with an explicit flag) that backfills `active`, membership `role` from
     `users/{uid}.role`, the `tenants/{id}/members/{uid}` directory, and the platform admin
     claim for users flagged today. It must run against the emulator in a test.
   - Until migrated, a missing `active` must not deny a member who has no `suspended` flag,
     OR the deploy notes must make the migration a hard first step. Prefer the first.
   - Add a rules test: a membership shaped like today's production docs
     (`{tenantId, tenantName, joinedAt}` plus `users/{uid}.role`) keeps its access.

2. Admins must still manage users from the app (feature removed).
   The App Role selector in Drivers, `updateUserRole`, `syncEmployeeAppRoleToUser`, linking a
   driver login (`linkedUserId`) and admin writes of memberships were removed. Keep the
   security goal (a user cannot raise their own role, only an admin of that company can set
   roles inside that company) but give the admin back: add a user to the company, set or
   change their role, link a driver, suspend and reactivate. If that needs a trusted server
   path, build it (callable function or rules that allow a company admin to write member
   docs of their own company only) and test it.

3. Storage.
   - Old driver receipts without `ownerUid` metadata must stay readable by that driver
     (match by the expense's driver, or migrate the metadata in the same script).
   - Drivers must still open the BOL and rate confirmation of loads assigned to them.
     Viewers keep read access they had.
   - Put the IAM grant and bucket CORS steps in the deploy notes as required steps, and keep
     a fallback so previews do not break if CORS is missing.

4. Behaviour the owner did not ask to remove. Restore each, or ask the owner first:
   - Dispatchers could move Delivered to Invoiced (old test cancelDelivered.t6t changed).
   - Accountant could move Invoiced or Paid back to Delivered (t6tAccountant rules test changed).
   - Admin could delete a paid invoice with a confirmation.
   - A driver without an assigned truck could report fuel.
   Each changed old test must go back to its original expected value.

5. Legacy settlements must not get stuck. A processed settlement saved before this work with
   a negative or non-number `netPay` must still be able to go to paid (or be corrected by an
   admin with a reason). Add a rules test with such a legacy doc.

6. Default for `dispatchersSeeDriverPay` must be OFF when the field is missing (owner rule:
   dispatchers see driver pay only when the admin turns it on). One commit, one test.

## Owner decisions that still hold
Revenue counts from Delivered. TONU only from Dispatched, with a fee. Delivered loads stay
editable by admin and dispatcher with a reason. Do not lock driver or truck on trip-linked
loads. A negative owner-operator balance carries to the next settlement; insurance never stops.
Settlements are created only by the Generate button.

## Report back
Branch name, commit list, `npm run test:rules` and `npx vitest run` counts, the migration
dry-run output on the emulator seed, and every undo result.
