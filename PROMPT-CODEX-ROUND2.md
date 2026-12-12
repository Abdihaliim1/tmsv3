# Prompt for Codex: Round 2, database security (after Round 1)

Copy everything below the line and send it to Codex.

---

After Round 1, do **Round 2: database security**, findings **01, 02, 04 and 20** from your `CODEX-AUDIT.md`.

## Rules (never break)

- Work on branch **`fix/codex-r1-r2`**, made from `origin/rules/t6t` (the same branch as your Round 1 fixes). Push only that branch. Never push to `rules/t6t` or `main`, never merge, never deploy, no `firebase deploy`, never touch the real project `somtms-fec81`. Emulators only.
- **One commit per finding.** Each needs a test that fails without the fix and passes with it; run that undo check and write the result in the commit message.
- Do not change an old test's expected value unless the old value encodes the hole you are closing; if you must, list it loudly in the commit and the report.
- Every rules change must keep the app working: after each change, run the app on the emulators as admin, dispatcher, accountant, driver and viewer and confirm their normal work still saves (load lifecycle, invoice, payment, settlement Generate and Mark Paid, driver fuel report, month close and reopen).
- Do not do finding 03 (role-scoped data): DeepSeek does it in Round 3 after your rules are merged. Do not change `src/services/settlementMath.ts`, `settlementCarry.ts`, `unitOperating.ts` or the P&L calculation beyond what a finding needs: DeepSeek works there.
- No em dashes.

## The work

**01, identity and tenant boundaries.** A tenant admin must manage only users who are members of their own company. Users may create their own profile only with harmless fields (no platform-admin flag, no role above viewer, no tenant list). Platform admin and role assignment come only from a trusted path (an existing platform admin, or a provisioning step you document). Email index entries must be bound to the signed-in user's verified email. Role sync must not trust an unverified mapping. Tests: new profile cannot set platform admin; tenant admin of company A cannot read, change or remove a user of company B; inactive membership gets nothing; email index for another email is refused.

**02, files (Storage).** Every Storage read, create, update and delete requires active membership of that tenant (and a suitable role for deletes). Remove the overlapping grant so receipts keep their type and size limits on create **and** replace. Add the **Storage emulator** to `npm run test:rules` and to `.github/workflows/checks.yml`, with tests: member of A can upload and read A's receipt; member of B cannot read, replace or delete it; a 30 MB file or an `.exe` is refused; a signed-in user with no membership gets nothing. If cross-service rules (`firestore.get` from Storage rules) are needed, use them and test them in the emulator.

**04, final records cannot change.** In the database rules: a settlement in `processed` may only move to `paid` with payment fields (status, paid date, reference, updatedAt); once `paid`, nothing changes. Money fields, load links, recovered expense links, `carryForwardAmount` and `carriedFromSettlementIds` are frozen once processed. A paid invoice cannot change amounts or load links. An expense linked to a settlement (`settlementId` set) cannot change amount, date, type, truck, driver or paidBy, and cannot be deleted; expense delete is refused in a closed month. Tests for each refusal and for the allowed processed to paid step.

**20, permissions match the screens.** Mirror the app's legal status transitions (`src/services/loadLifecycle.ts`) in the load rules for every role, including TONU only from Dispatched with a fee greater than 0. Close the gaps listed in your finding (close-predicate starting state, accountant invoice-link and factoring fields, truck and trailer delete for non-admins). Driver fuel reports: field allowlist, gallons 0 to 400, amount 0 to 3,000, a real date, the driver's own truck. On screen, hide the Dispatch Board money, status, upload and invoice controls and the Expenses edit and delete controls for roles the rules refuse. Tests for each.

## Report back

Add a "Round 2" section to `FIXES-CODEX.md` on `fix/codex-r1-r2` (one row per finding: commit, tests, undo check result, what changed in the rules, roles you checked in the browser) and the four checks (vitest, tsc, build, test:rules with Storage). Push the branch. The owner will pass it to Claude for review and merge.
