You are working on tmsv3 (React, TypeScript, Vite, Firebase). Start from branch `rules/t6t`. Make a new branch `rules/owner-driver` from it, and push only that branch.

## Goal: an "Owner driver" option (parts 1 and 2 only)

Sometimes the company owner drives a company truck. Add an option so the owner can be set up as a driver and choose how to pay himself.

### Part 1: Owner driver setting
- On the driver profile (Drivers page, Edit, Payment Configuration) add a checkbox **"Owner driver (company owner who drives)"**. Follow the pattern of the existing "Driver gets TONU fee" box (`#payment-tonuToDriver`).
- Store it on the driver, for example `payment.ownerDriver?: boolean` in `src/types/employee.ts`. Keep it when saving: see `src/services/driverPaymentNormalize.ts`, which already keeps `tonuToDriver`.
- An owner driver stays driver type **Company**. His loads count in company IFTA, IRP and the P&L, exactly like any company driver.
- **No W-2 tax** for an owner driver, and the tax type is not required for him. See `calculateSettlementTaxes` in `src/services/settlementRulesT2.ts` and the "Set the tax type (W-2 or 1099)" checks in `src/pages/Settlements.tsx` and `src/pages/Drivers.tsx`.
- He can use any pay type that exists now: percentage (up to 100%), per mile, or flat. Detention and layover stay 100% to him, and the TONU rules stay the same.

### Part 2: "Take off the dispatch fee"
- Add a second checkbox, shown only when Owner driver is on: **"Take off the dispatch fee from my pay"**. Store it as `payment.deductDispatchFee?: boolean`.
- When it is on, his settlement takes off the dispatcher commission of each load in the settlement. Use the existing per-load commission: `getLoadDispatcherCommissionAmount` and `resolveDispatcherCommission` in `src/services/businessLogic.ts`. A TONU load already gives $0 commission.
- The **dispatcher is still paid** as before. Only the owner's pay goes down.
- Show it as its own deduction line, "Dispatch fee", in:
  - the Generate Settlement preview (`src/pages/Settlements.tsx`)
  - the saved settlement and its totals (`buildSettlementTotals` in `src/services/settlementRulesT2.ts`)
  - the settlements list Deductions column
  - the settlement PDF (`src/services/settlementPDF.ts`)
- The net pay must equal gross minus all deductions, including this one.

### Out of scope (do not build)
"Take off expenses" for the owner driver comes later. Do not change how owner operator deductions work.

## Rules (never break)
- Never connect to, log in to or deploy to the real Firebase project `somtms-fec81`. No `firebase deploy`. No merge to main, no pull request merge, no auto-merge.
- Never create settlements automatically. Settlements are made only by the Generate button.
- Processed and paid settlements never change.
- Do not delete, rename or simplify existing features. Do not change an old test's expected value. Do not change Firestore rules unless a rules test proves a hole, and if you do, say so loudly in the report.
- One commit per fix. Every fix needs a test that fails when you undo the fix and passes with it. Actually run that undo check and record it in the commit message.
- Existing business rules stay:
  - Detention is 100% to the driver.
  - Lumper is pass-through.
  - Revenue dates are local date-only.
  - Factoring is 2.5% by default.
  - W-2 tax is 17.15%.
  - The TONU fee is paid once and the dispatcher gets $0 on TONU.
  - A TONU load bills only the TONU fee plus detention and layover.
  - One pending settlement per payee per week.
- No em dash characters in anything you write.

## Baseline you must keep
| Check | Must be |
|---|---|
| `npx vitest run` | only the 2 old failures (alertsService getAlertCounts, logger scoped async measure) |
| `npx tsc --noEmit` | at most 16 errors |
| `npm run build` | passes |
| `npm run test:rules` | 13/13 |

Test login data: `npm run emulators`, then `npm run seed:test`, then `npm run dev:test` on port 4441. Logins are admin/dispatcher/accountant/driver/viewer@test.local, password `Test123!` (emulators only).

## Tests to write (at least)
1. Owner driver W-2 setting is ignored: no tax lines, net = gross.
2. Owner driver at 100%: a $2,000 load with $75 detention pays $2,075.
3. Dispatch fee on: dispatcher D at 10% on a $2,000 load means $200 is taken off the owner's settlement. The dispatcher's own settlement still shows $200.
4. Dispatch fee on, TONU load: $0 taken off.
5. Owner driver loads still count in company IFTA and P&L.
6. Turning the box off: no dispatch fee line.
7. A processed settlement does not change when the box is turned on later.

## When done
- Do a live check in the browser on the emulators, with screenshots in `QA-EVIDENCE/OwnerDriver/`.
- Write a short report `OWNER-DRIVER-REPORT.md` covering:
  - what changed
  - each commit with its undo check
  - fresh clone counts (vitest, tsc, build, test:rules)
  - anything left open
- Push `rules/owner-driver` only.
