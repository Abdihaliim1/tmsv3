# Prompt for DeepSeek: Round 3, structural changes

Copy everything below the line and send it to DeepSeek.

---

You are doing **Round 3** of the pre-deployment fixes for tmsv3 (React, TypeScript, Vite, Firebase). The audit is `CODEX-AUDIT.md` on branch `audit/codex` of github.com/Abdihaliim1/tmsv3; read findings **03, 05, 06, 08, 17, 18 and 30** there first (they give the files, lines and replayed examples). The app will be used by **several trucking companies**, so data must never leak between companies or roles.

## Rules (never break)

- Work on branch **`fix/ds-r3`**, made from `origin/rules/t6t`. Push only that branch. No merge to main, no pull request merge, no deploy, no `firebase deploy`, never touch the real project `somtms-fec81`. Emulators only.
- **One commit per finding** (split a finding into several commits if large). Every commit needs a test that fails without it and passes with it; run that undo check and write the result in the commit message.
- Do not change an old test's expected value. Do not delete or simplify existing features. Processed and paid settlements never change. Settlements are created only by the Generate Settlement button.
- **Codex is changing `firestore.rules` and `storage.rules` at the same time (Round 2, branch `fix/codex-r1-r2`).** Do not edit those two files until Claude tells you Round 2 is merged into `rules/t6t`; then rebase `fix/ds-r3` on it and do the rules part of 03. Do the app-side work first.
- Every change must keep the app working for admin, dispatcher, accountant, driver and viewer on the emulators (`firebase emulators:start --project demo-tms-test`, `npm run seed:test`, `npm run dev:test`, logins `<role>@test.local` / `Test123!`). Test the real screens, not only helper functions: last time a helper test passed while the real Generate button was still blocked.
- No em dashes. At the end all must pass: `npx vitest run`, `npx tsc --noEmit`, `npm run build`, `npm run test:rules`.

## What each change means (plain terms) and what to build

### 03: each role downloads only what it may see

**Today:** a driver's or viewer's phone downloads every load (with rates, pay and commission), invoices, expenses and funding records; the screen just hides them. Anyone can read them from the browser's network tab.

**Build:** role-specific reads.
- **Driver:** only loads and trips assigned to them, without customer rate, revenue, commission, factoring or other drivers' pay; their own settlements and pay; their own fuel reports. No invoices, A/R, factoring or company expenses.
- **Viewer:** operational data without money (or a defined read-only money view if the owner later asks; default no money).
- **Dispatcher:** loads and trips; driver pay only when "Dispatchers can see driver pay" is on; no invoices or factoring money beyond what dispatch needs.
- Move private fields (pay, rates, commission, SSN, bank details) into separate documents or subcollections that only allowed roles can read, keep the rest in the shared document, and change the app queries (`src/context/TMSContext.tsx`, `src/services/firestoreService.ts`) so each role asks only for what it may read.
- **After Round 2 is merged:** enforce the same split in `firestore.rules`, with rules tests that a driver reading another driver's load, any invoice, or a pay document is refused.
- Include a one-time **migration** that moves existing data into the new shape, safe to run twice, tested on the emulator with the seed data.

### 05: month close freezes the real numbers

**Today:** closing January locks some fields, but January's P&L can still change later (a settlement made in March links a January expense and January's net moves from -$350 to $0).

**Build:** on close, save a **snapshot** of the month's totals (revenue, every expense line, driver pay, dispatcher pay, factoring, net, per truck and per driver) with who closed it and when. Reports for a closed month show the snapshot. Later activity that touches a closed month (recoveries, adjustments, late payments) is posted in the **open** month as an adjustment line ("Adjustment for January"). Close and its audit entry are saved together; if the save fails, the screen says so and January stays open. Reopen discards the snapshot (with the audit entry). Test: close January, link a January expense to a March settlement, January P&L is unchanged and March shows the adjustment.

### 06 and 08: settlements and payments are all-or-nothing

**Today:** two people clicking Generate at the same time for the same driver and week can create two settlements with the same loads; a failure in the middle can leave a settlement without its load links, or an invoice payment saved on the invoice but not on its loads. Two people recording payments on the same invoice can overwrite each other.

**Build:** use **Firestore transactions** (`runTransaction`) so each of these happens completely or not at all:
- **Generate Settlement** (and Add to pending settlement): inside one transaction, reserve company + payee + type + week, re-read every selected load, carry and expense claim, refuse any already claimed, write the settlement and all links. A retry with the same request must not create a second settlement.
- **Record payment / factor funding:** inside one transaction, re-read the invoice and every linked load, add the payment (no overwrite), update invoice, loads and factoring record together. Refuse if a linked load is missing.
- Success messages only after the transaction succeeds. Tests: two simultaneous Generate clicks give one settlement; two simultaneous payments of $40 and $60 give a $100 total; a simulated failure in the middle leaves nothing half-saved.

### 17 and 18: every report line from one calculation

**Today:** totals agree, but the lines inside can disagree (P&L lines imply $6,850 revenue while showing $5,050; Analytics driver cost $2,780 vs $3,030 in the unit report; unit report uses the driver's current truck instead of the truck on the load date).

**Build:** one per-load and per-expense **breakdown** function that every report uses (P&L, Unit Operating, Analytics, Company Overview, Drivers, CSV and print). Use the truck on the load or expense date, not the driver's current truck. Use the same factoring estimate everywhere. Unassigned gets only real cent rounding. Test: for one month with TONU, lumper, an O/O and a truck change, every line in every report matches.

### 30: longer record IDs

**Today:** new records get 8-character IDs (about a 1 in 100 chance of a clash after 10,000 records in one company), and a clash would merge two records.

**Build:** new records use full-length IDs (Firestore auto IDs or full UUIDs) and are created with "create only" so they can never overwrite an existing record. Keep the short number only as a display number. Existing records keep their IDs.

## Report back

Write `FIXES-DS-ROUND3.md` on `fix/ds-r3`: one row per finding with commits, tests, undo check result, and what you checked in the browser per role; the migration steps for 03; the four check counts. Push the branch and say when the app-side part is done and you are waiting for Round 2 to start the rules part of 03.
