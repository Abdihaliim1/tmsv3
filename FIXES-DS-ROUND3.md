# Round 3 report, limited scope

Branch: fix/ds-r3
Base: rules/t6t at 80e8628

| Finding | Commit | Test | Undo check | Status |
|---|---|---|---|---|
| 03 role reads | none | none | none | NOT DONE |
| 05 month snapshot | none | none | none | NOT DONE |
| 06 all or nothing settlement | none | none | none | NOT DONE |
| 08 atomic payments and funding | none | none | none | NOT DONE |
| 17 unit and P&L lines | 1703e7f | round3.test.ts | Removing the insurance cap made no policy expense unit net disagree with P&L | PARTIAL |
| 18 shared line calculation | a896d2b | round3.test.ts | Removing status filter let a rejected lumper suppress the charge | PARTIAL |
| 30 full record IDs | 704e6ef | round3.test.ts | Returning a short record ID failed the UUID test | DONE for creation IDs, create-only write not done |

## Checks

- npx vitest run: 749 passed, 229 files
- npx tsc --noEmit: 0 errors
- npm run build: passed
- npm run test:rules: see command output

## Finding 17

Changed:
- Unit recovered insurance is capped to the P&L total.
- Recovery for a truck with no row goes to Unassigned.
- Unit factoring receives the company default estimate.

Still open:
- No single per load breakdown shared by every report.
- Truck history uses load truck for load revenue but settlement recovery still uses driver current truck.

## Finding 18

Changed:
- A lumper expense suppresses the load lumper only when it is company paid and not rejected, deleted or void.

Still open:
- P&L, Analytics, Unit and CSV still do not share one per load breakdown.
- Other line mismatches listed in the audit remain.

## Finding 30

Changed:
- New primary IDs use full UUID through generateRecordId.
- Display numbers keep the short value.

Still open:
- New documents are still saved with merge true, not create only.

## Migration for 03

Not started. Suggested direction only:
- Add private pay and billing subdocuments per load, invoice and employee.
- Move existing pay, rate, commission, SSN and bank values by a re-runnable script keyed by document id.
- Add role queries in TMSContext and firestoreService.
- Add rules tests after Round 2 merges.

## Browser checks

No live role checks were completed.

## Waiting on Round 2

App side is not complete. The rules part of 03 cannot start until Round 2 is merged into rules/t6t.
