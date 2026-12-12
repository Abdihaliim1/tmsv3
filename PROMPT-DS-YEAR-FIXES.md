# Prompt for DeepSeek: fixes from the 2026 year test

Copy everything below the line and send it to DeepSeek.

---

You are fixing 5 bugs in tmsv3 (React, TypeScript, Vite, Firebase) found by a full-year test (report: `QA-L10-YEAR-2026.md` on branch `qa/l10`; evidence in `QA-EVIDENCE/L10-year/`).

## Rules (never break)

- Work on a new branch `rules/year-fixes`, made from `origin/rules/t6t`. Push only that branch. No merge to main, no pull request merge, no deploy, no `firebase deploy`. Never touch the real Firebase project `somtms-fec81`; use the local emulators only.
- **One commit per fix.** Every fix needs a test that fails without the fix and passes with it. Run that undo check and write the result in the commit message.
- Do not change an old test's expected value. Do not delete or simplify existing features.
- Processed and paid settlements never change after they are saved (owner rule). Settlements are made only by the Generate Settlement button.
- Do not change Firestore rules unless a rules test proves it is needed; if you do, say so loudly in the commit and the report.
- No em dashes anywhere.
- At the end, all of these must pass: `npx vitest run`, `npx tsc --noEmit` (0 errors), `npm run build`, `npm run test:rules`.

## Fix A: owner operator expenses missed by "Custom date range" settlements (money: $50,599 not taken back)

**What happened:** O2 and O4 have company-card fuel taken back in their settlements. $50,599.37 of their fuel was never deducted (O2 $25,620.78, O4 $24,978.59).

**Cause:** in `src/pages/Settlements.tsx` (around line 1000) the take-back calls `getRecoverableOOExpenses(expenses, selectedDriver, weekStart, weekEnd)`. `weekStart` and `weekEnd` come from `resolveSettlementPeriod` in `src/services/settlementPeriodResolver.ts`, which in **custom** mode returns the first and last **load** dates, not the range the user chose. Fuel bought on any other day falls outside and is never picked up by a later settlement either. The same window logic exists in `src/services/settlementRulesT2.ts` (around line 250, `recoveryStart` and `recoveryEnd`).

**Fix:** an owner operator settlement takes back every company-paid expense for that driver or truck that has not been taken back yet (`expense.settlementId` empty), dated **on or before the settlement's period end**, with no lower date limit, so missed expenses are caught up. Keep all other filters in `getRecoverableOOExpenses` (company paid, approved or pending, not insurance, type switched on in the driver's deduction preferences). The Generate dialog preview must show exactly the same expenses and amounts that are saved. Expenses taken back must get `settlementId` (already done at around line 1137), so nothing is taken twice.

**Test:** an O/O with loads on Wed and Thu, fuel on Mon and Fri of the same week and fuel from 3 weeks earlier not yet taken back: a custom-range settlement takes back all three; a second settlement takes back none of them again.

## Fix B: Unit Operating Income does not match the P&L (report: $48,707.15 lower for Jan to Nov)

**Cause:** the company P&L subtracts "Less O/O insurance recovered in settlements" (`src/pages/ReportsCombined.tsx`, `ooInsuranceRecovered`). The per-truck report (`src/services/unitOperating.ts`, `buildUnitOperatingRows`) charges each truck its insurance but never subtracts the insurance taken back from the owner operator in settlements.

**Fix:** in Unit Operating Income, give each owner operator truck the insurance recovered from its driver's settlements in the same period, using the same period allocation as the P&L, shown as its own line ("O/O insurance recovered"). The sum of all units, including Unassigned, must equal the company P&L net for the same period, to the cent.

**Test:** one month with an O/O truck insured at $1,200 and 4 settlements taking back $276.92 each: the truck's expense is $1,200 minus $1,107.68, and units total equals P&L net.

## Fix C: TONU with no fee keeps the old load total (O4-01-09 bills $2,000)

**What happened:** `O4-01-09` was set to TONU from Dispatched with no TONU fee entered. It kept its $2,000 total and $2,000 sits in January revenue. Owner rule: a TONU load bills only the TONU fee plus detention plus layover, and TONU is allowed only from Dispatched.

**Fix:** setting a load to TONU (Edit Load status, status change, any other path, and in `src/context/TMSContext.tsx` `updateLoad` / `updateLoadStatus`) requires a TONU fee greater than $0, with a plain message ("Enter the TONU fee first"). A TONU load's total is never the old linehaul total: a missing fee counts as $0, so the total is fee + detention + layover.

**Test:** Dispatched to TONU with no fee is refused with the message; with a $250 fee the total is $250 plus detention and layover; an existing TONU load with no fee shows a total without the old $2,000 linehaul.

## Fix D: truck payments counted as $0 (about $10,500 a month missing from costs)

**Cause:** `calculateTruckPaymentsForPeriod` in `src/services/businessLogic.ts` (around line 1170) starts a truck's monthly payment at its lease, loan or purchase start date, and otherwise at the date the truck was added. The Fleet form lets you enter a monthly payment with no start date, so T101 to T104 (financed $2,850 and leased $2,400) count $0 for Jan to Nov.

**Fix:** in the Fleet truck form, when ownership is leased or financed and a monthly payment is entered, the matching start date (lease start or loan start) is required, with a clear field error. In the P&L and the truck reports, show a note listing trucks that have a monthly payment but no start date ("counted from the date the truck was added"). Do not change the math for trucks that already have a start date.

**Test:** saving a leased truck with $2,400 a month and no lease start is refused; with lease start 2026-01-01, January to November counts 11 x $2,400 = $26,400.

## Fix E: owner operator negative settlement carries to the next week (owner decision)

**What happened:** a week with only a TONU ($0 pay) and weekly insurance $276.92 makes a negative settlement, and the app refuses it, so the week cannot be settled.

**Owner decision:** insurance is **never skipped**. A negative balance is **carried to the next settlement** of the same owner operator.

**Fix:**
1. When an owner operator settlement's net would be below $0, Generate asks: "Net is -$276.92. Save this settlement with $0.00 paid and carry $276.92 to the next settlement?" OK saves it with net pay $0.00 and a new field with the carried amount (for example `carryForwardAmount: 276.92`). Company drivers keep today's refusal.
2. The next settlement generated for that driver adds a deduction line "Balance carried from ST-2026-xxxx: $276.92". If that one is negative again, it carries again.
3. Do **not** change the earlier settlement after it is saved, processed or paid. Record the link on the **new** settlement (for example `carriedFromSettlementIds: ['...']`). A carried amount is "open" while no later settlement lists it.
4. Show the carried amount in the settlement detail, the settlement PDF, the settlements list and the Drivers report (Net paid so far must not count it as paid). Update `validateSettlementPay` in `src/services/settlementMath.ts` so these settlements pass and the net formula still checks.

**Test:** week 1: TONU only, $0 gross, $276.92 insurance, so saved with $0 net and $276.92 carried. Week 2: $2,000 gross, insurance $276.92, carried $276.92, net $1,446.16. Week 1 is unchanged after week 2. A company driver with a negative net is still refused.

## Report back

Push `rules/year-fixes` and write `YEAR-FIXES-REPORT.md` there: one row per fix with the commit, the test file, the undo check result, and the before and after numbers above. Then the four check counts (vitest, tsc, build, rules).
