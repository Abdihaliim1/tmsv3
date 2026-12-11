# Prompt for Codex: pre-deployment audit of tmsv3

Copy everything below the line and send it to Codex.

---

You are auditing **tmsv3** (trucking TMS: React, TypeScript, Vite, Firebase Firestore, Auth and Storage) before it goes live. Branch under review: **`rules/t6t`** (pull request #1 into `main`). Read `READY-REPORT.md` first: it lists every fix with its commit and test.

## Rules (never break)

- **Read and test only.** Do not change code, tests or Firestore rules on `rules/t6t`. If you want to show a fix, put it on your own branch `audit/codex` (from `rules/t6t`), one commit per fix, each with a test that fails without it and passes with it.
- **Emulators only.** Never connect to, log in to or deploy to the real Firebase project `somtms-fec81`. No `firebase deploy`. No merge to main, no pull request merge.
- Never delete data. Settlements are made only with the Generate Settlement button.
- No em dashes in your report.

## What was improved (summary)

**Money and business rules**
- Revenue counts from **Delivered**, not In transit. IRP, unit miles and MPG still count In transit miles by pickup date.
- TONU: only from Dispatched; needs a fee (Edit Load has a TONU Fee field); bills fee + detention + layover; dispatcher gets $0; who gets the fee follows the driver setting. Old TONU loads with no fee keep billing the rate and show a warning.
- Detention and layover 100% to the driver; layover not commissionable; lumper pass-through.
- W-2 tax exactly 17.15% of gross, rounded once (Medicare takes the leftover cent).
- Owner driver option (no tax, 100% pay, optional dispatch fee).
- Factoring 2.5%; "We factor every load" setting; new loads follow it; funding asks for the real funding date (no more "today").
- Owner operator settlements: company-paid expenses (fuel, repairs) are taken back up to the period end, catching up missed ones; insurance charged every week; a negative net is saved as $0 paid and **carried to the next settlement**.
- Truck lease and loan payments need a start date and show in the P&L.
- One pending settlement per payee per week; processed and paid settlements never change.
- Month close locks the numbers (app and database rules); reopen and close-without-note now save correctly.

**Reports**
- P&L redesign; every report agrees with the P&L (math audit test). Unit Operating Income adds up to the P&L to the cent, with an O/O Insurance Recovered column and CSV export.
- Drivers report: Earned, Pay %, Loads settled N of N, Settled so far, Not settled yet, Net paid so far, Carried to next.
- IFTA per quarter with rate tables; empty quarter says "No miles"; driver fuel reports count once approved; rejected fuel never counts.
- Dashboard: status lines open filtered Loads; late-load alerts.

**Operations and screens**
- Trips: status follows the loads (Late: not delivered, Completed only when delivered); booked vs earned revenue; profit with commission and factoring; Company truck / Owner operator truck / Brokered out.
- Warnings when dispatching a load whose delivery date has passed.
- Drivers report fuel stops from their phone (pending until approved).
- Fuel card CSV import (EFS, Comdata, WEX, TCS) with preview, skipped lines and no duplicates; expense import reads Truck, Status, Paid by, Vendor.
- Browser Back, remembered filters, unsaved-changes guard, one plain message per failed save.

**Roles and security (Firestore rules changed, not yet deployed)**
- Only admin cancels a Delivered load.
- Closed months are locked in the database.
- Accountant status and payment writes follow billing steps only.
- Dispatchers can see driver pay (admin switch).
- Drivers can create only their own pending fuel reports.
- Buttons per role match the rules (dispatcher cannot invoice; accountant cannot edit loads or plan loads).

## What to audit (code review)

1. **Firestore rules** (`firestore.rules`, `storage.rules`): any role reading or writing what it should not; tenant isolation (`other-company`); closed-month bypasses; settlement and expense immutability once processed or paid; the new carry-forward fields; the driver fuel report rule. Also check whether storage rules are too open (any signed-in user can read or write any tenant's files).
2. **Money math**: settlement totals (`src/services/settlementMath.ts`, `settlementRulesT2.ts`, `settlementCarry.ts`), P&L (`calculatePeriodFinancials` in `src/services/businessLogic.ts`), unit report (`src/services/unitOperating.ts`), factoring (`src/services/factoringFunding.ts`), IFTA (`src/services/iftaService.ts`, `src/components/IFTAReportPanel.tsx`). Look for rounding drift, double counting, and dates shifting across time zones (date-only strings).
3. **Data safety**: lost updates (two people editing the same load), partial saves (a load saved but its invoice or settlement not), silent failures (errors only in the console), and anything that can write `undefined` to Firestore.
4. **Deployment readiness**: environment files (`.env*`, real keys must not be committed), `firebase.json` hosting and headers, build output, the manual deploy workflow `.github/workflows/deploy-gcp.yml`, and the go-live steps at the end of `READY-REPORT.md`. Say exactly what is missing to deploy safely.
5. **Security basics**: secrets in the repo or the bundle, `dangerouslySetInnerHTML`, CSV and PDF injection, file upload limits, error messages that leak internals.

## What to test

Setup: `npm ci`, then `firebase emulators:start --project demo-tms-test`, `npm run seed:test`, `npm run dev:test` (app on port 4441). Logins: admin, dispatcher, accountant, driver, viewer, other-admin `@test.local`, password `Test123!` (emulator only).

1. **Checks:** `npx vitest run`, `npx tsc --noEmit`, `npm run build`, `npm run test:rules`. Expected: 745 tests pass, 0 type errors, build passes, 38 rules tests pass.
2. **A full load lifecycle per role in a real browser:** book, dispatch, in transit, delivered with BOL and POD, invoice, factor (funding date), paid, driver and dispatcher settlement, processed, paid. Check every screen after each step (Loads, Trips, Dispatch Board, Invoices, A/R, Settlements, Dashboard, P&L).
3. **Owner operator week with insurance larger than pay:** Generate must offer to carry the balance; the next week must deduct it; earlier settlements never change.
4. **TONU:** only from Dispatched; refused with no fee; fee field in Edit Load; billing and driver pay correct.
5. **Month close:** close (with and without a note), reload, try to change a closed-month load as admin (one plain refusal), reopen, reload.
6. **Roles:** for each role, try every button and also try direct writes against the emulator rules (the rules must refuse what the screens hide).
7. **Imports:** fuel card CSV (`QA-DATA/2026/fuel-card/*.csv`) and expenses CSV (`QA-DATA/2026/expenses-2026.csv`); re-import adds nothing.
8. **Reports agree:** for one month, P&L net equals the Unit Operating total and the Analytics Dashboard net; IFTA quarter totals match the loads and fuel.
9. **Phone width** (390 px) on the driver screens: Dashboard, Report a fuel stop, Loads, Trips.

## Report back

Write `CODEX-AUDIT.md` on your branch `audit/codex` and push it. Put the findings first, each with:

| # | Severity (blocker for deploy, high, medium, low) | Area | File and line, or screen and steps | What is wrong | Proof (test, command output, screenshot) | Suggested fix |

Then the checks you ran with their results, and a final line: **"Ready to deploy: yes / no"**, with the blockers listed if no. Do not fix anything on `rules/t6t`. The owner will pass your report back to Claude, who will fix the findings.
