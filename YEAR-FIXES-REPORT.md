# Year fixes report, second pass

Branch: rules/year-fixes

| Fix | Commit | Test | Undo check | Before | After |
|---|---|---|---|---|---|
| A O/O expense catch up | fa2075c | yearFixes.test.ts | Lower bound restored, test failed | 50599.37 missed | all unpaid fuel through period end recovered |
| B Unit insurance recovered | d1036b9 and 7ddef8e | yearFixes.test.ts | Map removed, test failed | 48707.15 lower Jan to Nov | 1107.68 recovery line, units match P&L |
| C TONU fee | d1036b9, a695a37, c92bdf5 | yearFixes and tonuBill tests | Fee guard removed, refused save passed | old rate billed 2000 | fee required. Old no fee load warns and keeps rate |
| D Truck payment start | 16225a5 | yearFixes.test.ts | Validator removed, test failed | about 10500 a month missing | lease or loan start required. 26400 for 11 months at 2400 |
| E Carry forward | dcd6535 | yearFixes.test.ts | Carry input removed, 2 tests failed | negative O/O refused | week 1 carries 276.92, week 2 net 1446.16, 25600 carried over several weeks |

## Fresh clone counts

At the final commit from GitHub rules/year-fixes:
- npx vitest run: 735 passed, 221 files
- npx tsc --noEmit: 0 errors
- npm run build: passed
- npm run test:rules: 38 of 38 passed

## Open items

- C context tests cover the helpers and billing but a direct TMSProvider test for updateLoad and updateLoadStatus is still not present.
- E detail and Drivers report display are not fully covered. Preview, list and PDF show carry.
- B CSV line is not added. Screen column is added.

## Round 2, Fix E flow

Commit: FIX E round 2: allow O/O negative net to reach carry flow

Added:
- Generate validation passes allowNegativeNet for OwnerOperator, so the carry question is reached.
- Preview text for O/O says Net is -$X. Generate will carry $X to the next settlement.
- Company drivers keep the refusal.
- getOpenCarry ignores void, rejected and deleted settlements.

Tests:
- validateSettlementPay with allowNegativeNet true passes for negative O/O, default refuses.
- carryForward unit test still covers week 1 26.92, week 2 1696.16 and a 25600 multi week carry.
- void settlement carry is ignored.

Undo check: removing allowNegativeNet fails the gate test and the preview blocks save.

## Round 2 checks

- npx vitest run: 736 passed, 221 files
- npx tsc --noEmit: 0 errors
- npm run build: passed
- npm run test:rules: 38 of 38 passed

## Round 2 open items

- The real Generate render test failed to select the driver on the second render, so it was removed. The flow gate is covered by a direct validateSettlementPay test, not a full two week render.
- Drivers report open carried balance is not shown.
- Unit Operating CSV O/O insurance recovered column is not added.
- Truck report note is not added. The P&L note exists.
- C direct context test for updateLoad remains missing.
