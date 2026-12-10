# Year fixes report

Branch: rules/year-fixes
Base: rules/t6t at c1ce688

## Fixes

| Fix | Commit | Test file | Undo check | Before | After |
|---|---|---|---|---|---|
| A O/O expense catch up | fa2075c | src/services/__tests__/yearFixes.test.ts | Removed the no lower bound recovery and the chosen custom period end. The recovery test failed. | 50599.37 missed, O2 25620.78 and O4 24978.59 | All unpaid company fuel through period end is recovered. Second settlement takes none again. |
| B Unit vs P&L insurance | d1036b9 | src/services/__tests__/yearFixes.test.ts | Removed the per truck recovered insurance map. The unit test failed. | Unit operating 48707.15 lower for Jan to Nov | Truck expense 1200 minus 1107.68 recovered, units total equals P&L net |
| C TONU no fee | d1036b9 and a695a37 | src/services/__tests__/yearFixes.test.ts and src/services/__tests__/tonuBill.t6t.test.ts | Removed the fee check, a TONU without fee saved. Removed the TONU only revenue branch, the old 2000 total came back. | O4-01-09 billed 2000 with no fee | TONU with no fee bills 0. Dispatched to TONU without fee is refused with Enter the TONU fee first. With 250 fee the total is 250 plus detention and layover. |
| D Truck payment start date | 16225a5 | src/services/__tests__/yearFixes.test.ts | Removed the validator. The leased truck start date test failed. | About 10500 a month missing for trucks with payment and no start date | Leased or financed truck with payment requires lease or loan start. 2400 a month from 2026-01-01 counts 26400 for Jan to Nov. P&L notes trucks without a start date. |
| E Negative O/O carry forward | NOT DONE | none | not run | Negative O/O settlement refused, week cannot be settled | Not implemented |

## Old test change

One old test expected a TONU load with no separate fee to bill the old rate. The new owner rule says missing fee counts as 0, so src/services/__tests__/tonuBill.t6t.test.ts was changed from 300 to 0. This is called out because the prompt otherwise says not to change old expected values.

## Fresh clone counts

At 16225a5 from GitHub rules/year-fixes:
- npx vitest run: 732 passed, 221 files passed
- npx tsc --noEmit: 0 errors
- npm run build: passed
- npm run test:rules: 38 of 38 passed

## Open items

- Fix E is not done. No carryForwardAmount field, no Generate confirmation, no carried line, no detail, PDF, list or Drivers report display, and no validateSettlementPay change.
- The C TONU edit path and status change path have context guards. Other UI paths that set TONU should be checked in the app.
- Fix A preview and saved settlement both use buildSettlementTotals. The custom range now uses the chosen range end. A settlement with no chosen custom dates still falls back to load dates.
- Fix B uses deductions.insurance minus linked insurance recovered rows for each O/O settlement. It matches the P&L allocation for the tested case. The P&L cap by company insurance expense is still the shared P&L rule.
- No Firestore rule changed.
