You are working on tmsv3 (React, TypeScript, Vite, Firebase). Start from branch `rules/t6t` at its latest commit, which already includes your owner driver work. Make a new branch `rules/big-features` from it and push only that branch. Build the features below **one at a time, in this order, with one commit each** (more commits per feature are fine, but never mix two features in one commit).

## Feature 1: Month close (lock a month)

**Goal:** after the owner closes a month (P&L checked, IFTA filed), the money in that month cannot change by accident.

- Settings > new section **"Closed months"**: an admin picks a month (for example 2026-01) and clicks **Close month**, with a note. It is stored on the company profile, for example `closedMonths: { '2026-01': { closedAt, closedBy, note } }`. An admin can **Reopen**, which needs a reason, and both actions are written to the audit log.
- A load, invoice, expense or settlement belongs to the month of its **local business date**:
  - loads: `getLoadBusinessDate` in `src/services/businessLogic.ts`
  - invoices: invoice date
  - expenses: expense date
  - settlements: period end
- In a closed month:
  - money fields and dates cannot be changed and records cannot be deleted
  - **new records with a date in that month** are refused
  - the message names the month, for example "January 2026 is closed. An admin must reopen it first."
  - check this in `TMSContext` (addLoad, updateLoad, updateLoadStatus, add/update/delete expense, invoice create/update/payment, addSettlement and settlement changes), not only in the screens
- Allowed in a closed month: recording a **customer payment** on an invoice (a payment is dated on its own day), adding notes and documents, and admins reopening.
- Processed and paid settlements never change anyway; keep that rule.
- Reports, P&L and IFTA show a small "Closed" badge next to a closed month.

## Feature 2: Profit per load and per mile

**Goal:** the owner sees what each load really earns.

- A new function, for example `calculateLoadProfit(load, context)` in `src/services/businessLogic.ts`. It reuses the existing rules, with no new math. It returns:
  - **revenue**: `getLoadRevenue`; a TONU load bills only the TONU fee plus detention and layover
  - **driver pay**: `driverLoadPay` from `settlementRulesT2.ts`; it uses stored pay first and pays TONU once
  - **dispatcher commission**: `getLoadDispatcherCommissionAmount`; $0 on TONU
  - **factoring fee**: actual fee if factored, otherwise none
  - **company-paid lumper**: `getLumperCostForLoad`; broker-paid lumper is pass-through
  - **fuel estimate**, optional: miles / fleet MPG x average fuel price from that month's fuel expenses. Show it as an estimate and leave it out if there is no fuel data.
  - **profit**, **rate per mile** and **profit per mile**, using loaded miles plus the load's share of empty-move miles if available, otherwise loaded miles only
- **Loads page:** add columns Profit and RPM. Owner operator loads show the company's share, that is revenue minus O/O pay, dispatcher and factoring.
- **Dashboard:** a "Best and worst" card for the selected month: the top 5 and bottom 5 lanes (origin state to destination state), brokers and drivers by profit per mile.
- The P&L total profit must equal the sum of load profits for revenue loads minus the operating expenses that are not tied to loads. Write a test that proves it with a small dataset.

## Feature 3: Search everywhere (Cmd+K or Ctrl+K)

**Goal:** jump to any record from any screen.

- Cmd+K or Ctrl+K, or a search icon in the header, opens a search box.
- It searches load number, PO, BOL, invoice number, settlement number, driver, broker and customer names, and truck and trailer numbers. Ignore case and spaces, and show at most about 20 results grouped by type.
- Picking a result opens that record. For a load, open the Loads page with that load's View or Edit open. It must work with the browser history already in the app (`src/hooks/useHistoryNav.ts`), so Back returns to where you were.
- Respect roles: a driver or viewer only finds what they can already see.
- Escape closes the box. Arrow keys and Enter work. Labels are linked to their inputs.

## Not in scope
- "Owner driver: take off expenses" (part 3): not now.
- Firestore rule changes: none. The admin-only Delivered to Cancelled rule and the month close stay in the app for now; list in your report what a matching database rule would be.

## Rules (never break)
- Never connect to, log in to or deploy to the real Firebase project `somtms-fec81`. No `firebase deploy`. No merge to main, no pull request merge, no auto-merge.
- Never create settlements automatically. Settlements are made only by the Generate button.
- Processed and paid settlements never change.
- Do not delete, rename or simplify existing features. Do not change an old test's expected value. Do not change Firestore rules.
- Every fix or feature needs a test that fails when you undo it and passes with it. Actually run that undo check and write it in the commit message.
- Existing business rules stay:
  - Detention is 100% to the driver.
  - Lumper is pass-through.
  - Revenue dates are local date-only.
  - Factoring is 2.5% by default.
  - W-2 tax is 17.15%; none for owner operators or the owner driver.
  - The TONU fee is paid once and the dispatcher gets $0 on TONU.
  - A TONU load bills only the TONU fee plus detention and layover.
  - One pending settlement per payee per week.
  - O/O loads are not in company IFTA.
- No em dash characters in anything you write.

## Baseline you must keep
| Check | Must be |
|---|---|
| `npx vitest run` | only the 2 old failures (alertsService getAlertCounts, logger scoped async measure) |
| `npx tsc --noEmit` | at most 16 errors |
| `npm run build` | passes |
| `npm run test:rules` | 13/13 |

Test data: `npm run emulators`, then `npm run seed:test`, then `npm run dev:test` on port 4441. Logins are admin/dispatcher/accountant/driver/viewer@test.local, password `Test123!` (emulators only). If ports 4441, 8085, 9099 or 9199 are busy because the L10 tester or another copy is running, use the L10 set instead: `npm run emulators:l10`, `npm run seed:clean:l10`, `npm run dev:l10` on port 4442. Do not stop someone else's emulators, and never use the tester's `emulator-data` folder.

## When done
- Do a live check in the browser for each feature, with screenshots in `QA-EVIDENCE/BigFeatures/`.
- Write `BIG-FEATURES-REPORT.md` covering:
  - what changed, per feature
  - each commit with its undo check
  - fresh clone counts (vitest, tsc, build, test:rules)
  - open items, and the database rules you would suggest
- Push `rules/big-features` only.
