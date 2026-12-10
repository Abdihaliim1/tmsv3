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
