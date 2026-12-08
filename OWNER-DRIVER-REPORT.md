# Owner driver report

Branch: rules/owner-driver
Base: rules/t6t at 3b3f93a

## What changed

Part 1: Owner driver setting
- Added payment.ownerDriver and payment.deductDispatchFee to the driver payment type.
- Normalization keeps both flags for percentage, per mile and flat pay.
- Drivers page Payment Configuration now has "Owner driver (company owner who drives)" and, when it is on, "Take off the dispatch fee from my pay".
- Owner driver stays type Company. Driver save no longer requires a tax type for an owner driver.
- calculateSettlementTaxes ignores W-2 tax for an owner driver, so tax lines are zero.
- The Generate Settlement tax-type check is skipped for an owner driver.

Part 2: Dispatch fee deduction
- buildSettlementTotals adds a per-load "Dispatch fee" deduction when the driver is an owner driver and the box is on.
- The amount uses getLoadDispatcherCommissionAmount for each load in the settlement. TONU loads give 0 by the existing TONU rule.
- The deduction is stored as deductions.ownerDispatchFee and is included in totalDeductions and netPay.
- sumStoredDeductions includes ownerDispatchFee, so the settlements list Deductions column includes it.
- The Generate Settlement preview shows a "Dispatch fee:" line when the amount is above 0.
- The settlement PDF non-OO deductions matrix has a DISPATCH FEE column.
- The dispatcher settlement is unchanged and still pays the dispatcher commission.

## Commits and undo checks

Commit 1: owner driver profile setting
- Files: src/types/employee.ts, src/services/driverPaymentNormalize.ts, src/pages/Drivers.tsx
- Undo: removing the normalize flag copy makes the normalization test fail (1 failed).

Commit 2: owner tax, dispatch fee, tests, report, evidence
- Files: settlementRulesT2.ts, settlementMath.ts, types/settlement.ts, Settlements.tsx, settlementPDF.ts, ownerDriver.test.ts, QA-EVIDENCE/OwnerDriver, this report.
- Undo tax: removing the owner check from calculateSettlementTaxes made 2 tests fail.
- Undo dispatch fee: setting ownerDispatchFee to 0 made 1 test fail.
- Undo normalize: removing the flags made 1 test fail.

## Tests

ownerDriver.test.ts covers:
- Owner driver W-2 setting ignored, gross 2075 and net 2075 with 75 detention.
- 100 percent owner pay: 2000 load plus 75 detention pays 2075.
- Dispatch fee: 200 taken from owner pay; dispatcher settlement still 200.
- TONU load: 0 dispatch fee taken.
- Box off: no ownerDispatchFee.
- Owner loads still count in P&L revenue and company IFTA miles.
- Normalization keeps ownerDriver and deductDispatchFee.
- sumStoredDeductions includes ownerDispatchFee.
- Processed settlement keeps its saved net.

## Live check

Emulators and seed used only from the /tmp clone. Screenshots:
- 01-login.png
- 02-dashboard.png
- 03-settings-more.png
- 04-drivers-list.png
- 05-owner-checkbox-before.png
- 06-owner-and-dispatch-checked.png
- 08-owner-saved.png (reopened Nina Nine, both boxes still checked)
- 09-settlements.png
- 10-generate-open.png
- 11-nina-selected.png
- 12-dispatch-fee-preview.png (Gross 1735.00, Dispatch fee 116.00, Net 1619.00)

The Generate preview screenshot uses Nina Nine with the owner driver and dispatch fee boxes on. The selected loads were in one custom range; the two-load preview in the screenshot covers the dispatch fee line. A second attempt with loads across two weeks was correctly refused by the one-week rule and is not included.

## Fresh clone counts

At cc25f7f plus the report commit, fresh clone of rules/owner-driver:
- npx vitest run: 530 passed, 2 old failures (alertsService getAlertCounts, logger scoped async)
- npx tsc --noEmit: 16 errors, same as the t6t baseline
- npm run build: passed
- npm run test:rules: 13 of 13 passed

## Open items

- "Take off expenses" for the owner driver was not built, per scope.
- Owner operator deduction behavior was not changed.
- The owner driver setting is shown in the payment section for any driver type. It has effect only for Company drivers, because tax and dispatch fee checks use it there. A follow up could hide it for OwnerOperator if the owner wants that.
- No Firestore rule changed.
