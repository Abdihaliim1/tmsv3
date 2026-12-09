# QA L10 Results

**January status: IN PROGRESS (checkpoint, not final).** This report records the January 2026 work and confirmed checks completed so far. It does not certify the full-year test.

- Branch: `qa/l10`
- Base commit: `14ad6e0`
- Test environment: local L10 Firebase emulators and Vite app only, project `demo-tms-test`
- App mode confirmed by the red `TEST MODE - Firebase Emulators` banner
- No application code, Firestore rules, or scripts were changed directly as part of these QA entries. Per the user’s instruction, the latest `origin/rules/t6t` changes were fetched and merged into `qa/l10`; the merged app code has not been UI-retested yet.
- A fresh `firebase emulators:export ./emulator-data --config firebase.l10.json --project demo-tms-test --force` completed twice on Dec. 8 while the local emulators remained running, including after the post-rehydrate duplicate-import retest. Java 21 was supplied through `JAVA_HOME`/`PATH`; the app and data were not reset. The export contains the 10 January invoices through INV-2026-1015. Storage regenerated 39 object IDs, but the old and new sets of 39 blob content hashes and normalized metadata rows match exactly.
- The local L10 app and emulator processes later stopped. Two invoice attempts returned `Connection failed` while the servers were down. After restarting `npm run emulators:l10` from `emulator-data/` and `npm run dev:l10` without running the cleanup seed, the invoice was created successfully. The connection errors are not counted as an app bug.

## January checkpoint

The Loads page showed **100 total records** after clearing the retained global search. The latest dashboard snapshot showed 36 Available, 9 Dispatched, 45 Delivered, and 10 Completed. All 40 generic `LD-2026-n` IDs were subsequently renamed through Edit; after restarting the app and emulator, searching for `LD-2026-` returned zero and the Loads page still showed 100 total. January status progression is ongoing. The invoice list contains 10 paid invoices totaling $21,544.50; 71 synthetic weekly expense entries totaling $21,750 are present through the app; 32 driver and 9 dispatcher settlements are paid. D1 W01 had no eligible delivered loads; all other dispatcher/week groups found in W01-W05 were settled.

The initial zero-row Loads view was caused by the retained global search `C1-01-02`; clearing the search and selecting All loads displayed 100 rows. This is not counted as a confirmed Loads-page defect.

**Evidence note:** Field-level load calculations and the partial-stage invoice-list overcount were confirmed from app snapshots. A PNG of the exact partial-summary screen was not saved, so that screenshot criterion remains incomplete.

## January operating expenses and settlements

- **Synthetic operating expenses:** 71 entries totaling **$21,750** were entered through the app: fuel $17,500; insurance $3,000; maintenance $375; tolls $250; utilities $625. These are intentionally synthetic QA amounts, not actual business expenses; Utilities is represented by the app's Other category. The current January P&L includes these entries and shows total income $124,338.75, total expenses $93,664.48, and profit $30,674.27. See the Dec. 9 checkpoint and exported CSV for current output and formatting notes.
- **Driver settlements:** 32 were generated, processed, and paid through the app; the settlement list showed 0 pending. Owner-operator deduction checks were recorded. January driver/week coverage, immutable processed-settlement behavior, and settlement-number sequencing remain incomplete.
- **Dispatcher settlements:** Nine eligible groups across W01-W05 were generated via the app's Generate Settlement workflow, processed, and marked Paid: `DSP-2026-1001` D2 W01 ($100.00, 2 loads), `DSP-2026-1002` D2 W02 ($450.00, 9), `DSP-2026-1003` D1 W02 ($1,498.22, 7), `DSP-2026-1004` D2 W03 ($150.00, 3), `DSP-2026-1005` D1 W03 ($3,235.70, 15), `DSP-2026-1006` D2 W04 ($350.00, 7), `DSP-2026-1007` D1 W04 ($1,420.26, 6), `DSP-2026-1008` D2 W05 ($200.00, 4), and `DSP-2026-1009` D1 W05 ($510.01, 2). Total gross is $7,914.19; the live list showed 9 settlements and 0 Pending. D1 W01 had no eligible loads. Evidence: `QA-EVIDENCE/L10/2026-01-dispatcher-settlements-9-paid.png`.
- **Remaining settlement scope:** The live generator produced 31 additional driver settlement records from eligible W01-W05 selections in addition to existing `ST-2026-1001`; all 32 total driver settlement records are now Paid. A second Chris One W02 settlement (`ST-2026-1013`) was generated for a separately eligible load after the existing W02 record; add-to-existing behavior remains untested. Duplicate-week behavior beyond this observed separate record, processed-settlement immutability, full owner-operator deductions, and settlement-number sequencing remain untested. Evidence: `QA-EVIDENCE/L10/2026-01-driver-settlements-32-paid.png`.

## January P&L recheck

The earlier zero-income/zero-expense P&L snapshot was produced while the local app/emulators were stopped and is not a confirmed product bug. After restarting from the preserved `emulator-data/` export, the January report populated. I independently recalculated the 50 delivered/paid loads from the app-generated full-backup fields and the test-plan pay rules:

- Revenue: $102,685.00 primary fees + $10,203.75 FSC = $112,888.75. This equals the sum of the 48 delivered and 2 paid load totals.
- Estimated driver expense: $58,911.79, matching the driver profile pay settings applied to those 50 load records. Percentage pay used the profile's FSC checkbox; detention and layover pay used their respective load fields.
- Dispatcher commission: $6,799.19, matching 10% for D1 and $50 per qualifying D2 load.
- Factoring: $92.41 actual on INV-2026-1001 and INV-2026-1007, plus $2,729.84 accrued on $109,192.50 unfactored revenue at 2.5%, matching the report's stated per-load accrual method.
- The earlier pre-operating-expense P&L snapshot of $68,533.23 expenses and $44,355.52 profit is historical. On Dec. 9, the live January report after the 71 synthetic expense entries showed $124,338.75 income, $93,664.48 expenses, and $30,674.27 profit. Report categories summed arithmetically to the displayed totals. Owner-operator reimbursement treatment, independent source reconciliation of the updated report, and quarter/year reconciliation remain untested. The exported CSV exposes binary floating-point artifacts for Tolls ($249.99999999999994), Maintenance ($375.00000000000006), and Fuel ($17499.999999999993), although the UI displays rounded currency values.

The old `2026-01-profit-loss-zero.png` and `2026-01-profit-loss.csv` are retained as environment-down history only. Current evidence is `2026-01-profit-loss-rechecked.png`, `2026-01-profit-loss-rechecked.csv`, and the app-generated source exports in `QA-EVIDENCE/L10/`.

## January import idempotency check

Post-fix re-import of `qa-import-files/2026-01-normal-loads.csv` through the app with **Skip duplicates** and **Validate data** checked: Complete, 50 total, 0 successful creates, 50 warnings/skipped, and 0 errors. The Loads page remained at 100; no duplicates were created. Evidence: `2026-01-duplicate-import-after-fix.png`. This supersedes the earlier pre-fix classification inconsistency.

## Sector summary

| Sector | Status | Checks completed | Notes |
|---|---|---:|---|
| Load totals | INCOMPLETE | 4 numeric checks on 2 loads, plus January ID audit | C1-01-02 and C1-01-03 imports initially omitted FSC from the visible total. Both were corrected through Edit; saved totals are $1,811 and $1,885.25. All 100 records now have the required driver/month/sequence ID; the 40 renamed rows remained after restart. Further per-load FSC verification is pending. |
| Driver pay | PASS for samples | 2 | C1-01-02: 572 miles x $0.60 = $343.20; C1-01-03: 633 x $0.60 = $379.80. App showed both expected values. Other drivers/months not checked. |
| W-2 tax | INCOMPLETE | 5 | For one C1 settlement, federal $54.23, state $14.46, Social Security $44.83, Medicare $10.48, and total withholding $124.00 matched 17.15% aggregate tax on $723 gross. Other W-2 drivers and months remain unchecked. |
| Dispatcher commission | FAIL before correction, PASS after correction for samples | 4 | C1-01-02 preview was $166.80 before FSC was restored, versus $181.10 expected. C1-01-03 preview was $172.70 before FSC was restored, versus $188.53 expected. Both corrected previews matched expected. |
| Settlements | INCOMPLETE | Prior 8 numeric checks; 32 driver and 9 dispatcher settlements paid | The C1 W02 sample ST-2026-1001 matched preview/PDF and its one-page PDF was visually inspected. All 31 additional driver settlement records from eligible W01-W05 selections and all 9 eligible dispatcher/week groups were generated, processed, and marked Paid through the app; D1 W01 had no eligible loads. The live lists showed 32 driver and 9 dispatcher settlements, with zero pending driver settlements. Settlement-number sequencing, duplicate-week/add-to-existing behavior, processed-settlement immutability, and full owner-operator deductions remain untested. Evidence: `2026-01-driver-settlements-32-paid.png`; `2026-01-dispatcher-settlements-9-paid.png`. |
| Invoices and A/R | FAIL, partial | 14 | INV-2026-1001 ($1,811) and INV-2026-1007 ($1,885.25) were created. C1-01-03 was marked funded and PAID. The January sample's $40/$60 partial-payment sequence persisted, but the invoice-list summary overcounted Total during partial payments and the partial-payment PDF omitted payment history and balance due. After funding, invoice rows totaled $3,696.25 gross while the invoice-list Total KPI showed $3,649.12, short by the $47.13 factoring fee. A/R aging was $0 across buckets after both invoices were paid; overdue and part-paid aging remain untested. |
| Factoring | INCOMPLETE | 3 numeric checks | C1-01-02 showed the expected $45.28 and C1-01-03 the expected $47.13 at 2.5%. C1-01-03 changed to funded and invoice status PAID as expected. Batch funding and partial funding remain untested. |
| P&L | INCOMPLETE | 10 prior January source-field and arithmetic checks; updated after synthetic expenses | The current Dec. 9 app report shows primary fees $112,685.00, FSC $10,953.75, accessory fees $700.00, total income $124,338.75; driver expenses $61,391.79, dispatcher commission $7,914.19, factoring actual/accrued $324.91/$2,783.59, lumper $200.00, Other/utilities $625.00, tolls $250.00, maintenance $375.00, insurance $3,000.00, fuel $17,500.00, O/O insurance recovery -$700.00; total expenses $93,664.48 and profit $30,674.27. The $21,750 expense set is synthetic QA data. The CSV exported raw floating-point artifacts for Tolls, Maintenance, and Fuel (Bug 10). Owner-operator reimbursement treatment, independent source reconciliation, quarterly totals, and full-year roll-up remain untested. The earlier zero report was an environment-down false alarm, not a confirmed bug. |
| IFTA | FAIL, partial | 7 numeric checks | Q1 through Q4 2026 tables were present with effective dates Jan 1, Apr 1, Jul 1, and Oct 1. TX synthetic rates were 20, 21, 22, and 23 cents per gallon. Q1 IFTA CSV showed 24,169 company IFTA miles, matching 40,815 total miles less 16,646 owner-operator miles. The state-detail rows summed to 40,818, 3 miles above the 40,815 headline. Taxable gallons and tax due were zero because fuel transactions were not entered, so the tax calculation itself is not meaningfully tested. |
| IRP state miles | FAIL, partial | 1 reconciliation check | January IRP report showed 50 of 50 loads with stored stateMiles and 40,815 headline miles. The visible state rows sum to 40,818, a 3-mile discrepancy. Empty moves, multi-stop allocation, and pickup-date versus delivery-date rules remain untested. |
| Dashboard | INCOMPLETE | 1 snapshot | Latest observed: 100 total, 36 Available, 9 Dispatched, 45 Delivered, 10 Completed. Monthly revenue chart not checked against P&L. |
| Import duplicate handling | INCOMPLETE | 1 re-import of 50 rows | No duplicate loads were created and all 50 rows were listed in the downloaded skipped-rows file, but the import record was labeled Failed with 49 duplicate errors and 1 warning while Skip duplicates was checked. |
| Roles and security | NOT TESTED | 0 | No non-admin role checks. |
| PDF and export checks | FAIL, partial | 6 artifacts reviewed | The partial invoice PDF was readable but did not show Payments Received or Balance Due. The January P&L CSV showed zero amounts. The one-page C1 settlement PDF was visually complete and matched the settlement detail. Three C1-01-03 synthetic PDFs uploaded and persisted. Other PDF types and spreadsheet-safety checks remain untested. |

## IFTA setup snapshot

| Quarter | Effective date | TX rate (cents per gallon) | Result |
|---|---|---:|---|
| Q1 2026 | 2026-01-01 | 20 | PASS for configured synthetic rate only |
| Q2 2026 | 2026-04-01 | 21 | PASS for configured synthetic rate only |
| Q3 2026 | 2026-07-01 | 22 | PASS for configured synthetic rate only |
| Q4 2026 | 2026-10-01 | 23 | PASS for configured synthetic rate only |

Other active synthetic rates were also visible for IL, IN, KS, MO, NM, OH, and OK. No rate was verified against official tax data.

### Q1 IFTA report snapshot

The Q1 report showed 50 of 50 loads with stored stateMiles and a 40,815-mile headline. The exported IFTA tax CSV totaled 24,169 company miles, which matches 40,815 minus 16,646 owner-operator miles. Its taxable gallons, tax-paid gallons, and tax due were all zero because the fuel expense dataset is not populated. The state breakdown in the upper report summed to 40,818, a 3-mile discrepancy from the headline total. No multi-stop or empty-move allocation was individually reconciled.

## Checked January driver math

| Driver | Load | Expected | Actual | Difference | Result |
|---|---|---:|---:|---:|---|
| C1, company W-2, $0.60 per mile | C1-01-02 | 572 x $0.60 = $343.20 driver pay | $343.20 | $0.00 | PASS |
| C1, company W-2, $0.60 per mile | C1-01-03 | 633 x $0.60 = $379.80 driver pay | $379.80 | $0.00 | PASS |

### Additional January load check: C1-01-03

The imported row had a $1,727 linehaul, FSC $158.25, 633 miles, D1 at 10%, Broker B1, and factoring expected. Before correction, Edit showed FSC unchecked, no broker, factoring unchecked, total $1,727, and D1 commission $172.70. The values were restored through Edit. After saving and reopening, the form showed total $1,885.25, driver pay $379.80, D1 commission $188.53, factoring fee $47.13, and Broker B1. Three synthetic documents (BOL, POD, rate confirmation) persisted after upload. See `QA-EVIDENCE/L10/2026-01-C1-01-03-corrected-financials.png` and the matching load-record screenshots.

C1's W-2 tax was checked for settlement ST-2026-1001. Other drivers' tax behavior remains untested. The user requires the owner-driver to remain Company, 1099, 100% pay until `rules/owner-driver` is merged; OD must be retested after that merge.

## Confirmed bug log

| # | Date | Login | Page | Load / invoice / settlement no. | Steps | Expected | Actual | Screenshot / evidence |
|---:|---|---|---|---|---|---|---|---|
| 1 | 2026-12-08 | admin@test.local | Import / Edit Load | C1-01-02 | Import the January normal-load CSV, then open the delivered row in Edit before correction. | Imported row retains CSV FSC $143, Broker B1, and factoring selection; total is $1,811 and D1 commission is $181.10. | Edit showed FSC unchecked, total $1,668, no broker, and factoring unchecked. D1 preview was $166.80. Corrected through Edit with reason; saved form showed FSC $143, total $1,811, Broker B1, factoring selected, D1 $181.10, and factor fee $45.28. | Saved invoice evidence: `2026-01-C1-01-02-invoice-list.png`; field-level values were verified in the app's saved-state Edit snapshot. Synthetic PDFs are retained. |
| 2 | 2026-12-08 | admin@test.local | Invoices, Invoice List | INV-2026-1001 | Record $40 and $60 partial payments. | Total invoices remains $1,811; paid is $40 then $100, with balances $1,771 then $1,711. | Payment history and balances were correct in the Record Payment dialog. Invoice List Total showed $1,851 after $40 and $1,911 after $100, adding receipts to the invoice total. After full payment, Total returned to $1,811. The partial-stage values were captured in accessibility snapshots but no separate screenshot was saved at that moment. | Partial-stage screenshot not saved; invoice PDF and final invoice-list screenshot are retained. |
| 3 | 2026-12-08 | admin@test.local | Invoice PDF | INV-2026-1001 | Download the PDF after $40 and $60 payments. | PDF shows Payments Received $100 and Balance Due $1,711. | PDF showed Amount Due $1,811 and Total Due $1,811, with no payment received or remaining-balance line. | `2026-01-INV-2026-1001-partial.pdf` |
| 4 | NOT A BUG | admin@test.local | Reports, Profit & Loss | January 2026 | Initial report generated while the local app/emulators were stopped; after restarting from the preserved export, regenerate the same January date range. | Active emulator report should compute from January records. | Initial $0 report is not reproducible as an app result. Recheck showed $112,888.75 revenue, $68,533.23 expenses, and $44,355.52 profit, all reconciled to exported load/profile source fields. | Historical `2026-01-profit-loss-zero.png` and `2026-01-profit-loss.csv`; current `2026-01-profit-loss-rechecked.png` and `2026-01-profit-loss-rechecked.csv`. Excluded from confirmed bug count. |
| 5 | 2026-12-08 | admin@test.local | Dispatch Board, Edit Load documents | C1-01-02 and C1-01-03 | Open delivered load in Edit, enter changes, upload documents, wait for upload completion. | Edit form remains available with unsaved field edits intact, or the app clearly preserves/reconciles them before navigating away. | Upload completion returned the app to Dashboard and closed Edit Load. On C1-01-02, unsaved field edits were lost while uploaded documents persisted, so the corrections had to be re-entered. C1-01-03 reproduced the Dashboard return; its fields were then corrected and saved. | `2026-01-C1-01-03-corrected-financials.png`; C1-01-02 saved-state screenshot and C1-01-03 document record verified in app |
| 6 | 2026-12-08 | admin@test.local | Invoices, Invoice List | INV-2026-1007 | Mark the factored January invoice funded and compare the invoice rows with the list Total and Paid KPIs. | Invoice totals remain the sum of gross load totals: $1,811 + $1,885.25 = $3,696.25. Funding changes the status, not the invoice total. | Both invoice rows show gross amounts totaling $3,696.25, but the invoice-list Total KPI shows $3,649.12, lower by the $47.13 factor fee. The A/R Paid This Month figure also reflects $3,649.12, consistent with net funds received. | `2026-01-invoice-list-funded-c103.png`; `2026-01-ar-funded-invoice.png` |
| 7 | 2026-12-08 | admin@test.local | Reports, Quarterly IFTA | Q1 2026 | Compare the Q1 state-allocation total with the sum of the displayed state rows. | State detail miles sum to the displayed 40,815-mile total. | State rows sum to 40,818 miles (TX 9,869 + MO 8,369 + NM 4,500 + OH 4,085 + OK 3,830 + IN 3,710 + IL 3,375 + KS 3,080), 3 above the displayed 40,815-mile total. | `2026-Q1-ifta-report.png`; `2026-Q1-ifta-report.csv` |
| 8 | 2026-12-08 | admin@test.local | Loads, Edit Load | LD-2026-1 | Change Load Number to C1-01-01 and save through Edit. | The existing generic ID changes to the planned identifier; all other load data remains. | Save failed with `Firestore transactions require all reads to be executed before all writes`. The load list still showed LD-2026-1, confirming no rename persisted. The other 39 generic IDs have not been edited. | `2026-01-load-id-edit-transaction-error.png` |
| 9 | 2026-12-08 | admin@test.local | Settings & More, Import | 2026-01-normal-loads.csv | Re-import the same 50-row CSV with Skip duplicates and Validate data checked. | 100 loads remain; all duplicate rows are skipped/listed without creating duplicates. | No new loads were created and the count remained 100. The skipped-rows CSV lists all 50 rows, but the import summary is Failed with 49 errors saying the load number already exists and only one warning explicitly says skipped. | `2026-01-duplicate-import-skipped.csv`; `2026-01-after-reimport-count.png` |
| 10 | 2026-12-09 | admin@test.local | Reports, Profit & Loss, Export Spreadsheet | January 2026 P&L CSV | Regenerate the January report with 71 synthetic expenses, then export the spreadsheet and inspect currency rows. | Monetary categories should export as currency values rounded to two decimals. | The UI displayed Tolls $250.00, Maintenance $375.00, and Fuel $17,500.00, but the CSV exported `249.99999999999994`, `375.00000000000006`, and `17499.999999999993`. The displayed total expense/profit remained $93,664.48/$30,674.27. | `QA-EVIDENCE/L10/2026-01-profit-loss-with-synthetic-expenses.csv`; `QA-EVIDENCE/L10/2026-01-profit-loss-with-synthetic-expenses.png` |

## Artifacts present

- `qa-import-files/2026-01-normal-loads.csv`
- `QA-EVIDENCE/L10/L10-Synthetic-BOL.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-POD.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-Rate-Confirmation-C1-01-09.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-Rate-Confirmation-Generic.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-BOL-C1-01-03.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-POD-C1-01-03.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-Rate-Confirmation-C1-01-03.pdf`
- `QA-EVIDENCE/L10/2026-01-C1-01-03-corrected.png`
- `QA-EVIDENCE/L10/2026-01-C1-01-03-corrected-financials.png`
- `QA-EVIDENCE/L10/2026-01-C1-01-03-corrected-totals.png`
- `QA-EVIDENCE/L10/2026-01-invoice-list-funded-c103.png`
- `QA-EVIDENCE/L10/2026-01-ar-funded-invoice.png`
- `QA-EVIDENCE/L10/2026-Q1-ifta-rates.png`
- `QA-EVIDENCE/L10/2026-Q4-ifta-rates.png`
- `QA-EVIDENCE/L10/2026-Q1-ifta-report.png`
- `QA-EVIDENCE/L10/2026-Q1-ifta-report.csv`
- `QA-EVIDENCE/L10/2026-01-irp-state-miles.png`
- `QA-EVIDENCE/L10/2026-W02-C1-settlement-preview.png`
- `QA-EVIDENCE/L10/2026-W02-C1-settlement-tax.png`
- `QA-EVIDENCE/L10/2026-W02-C1-settlement-paid.png`
- `QA-EVIDENCE/L10/2026-W02-ST-2026-1001-C1-settlement.pdf`
- `QA-EVIDENCE/L10/2026-W02-D1-dispatcher-settlement-paid.png`
- `QA-EVIDENCE/L10/2026-W02-D2-dispatcher-settlement-paid.png`
- `QA-EVIDENCE/L10/2026-W03-D1-dispatcher-settlement-paid.png`
- `QA-EVIDENCE/L10/2026-01-invoice-list-after-create-failure.png` (local server was stopped; successful retry followed restart, not an app bug)
- `QA-EVIDENCE/L10/2026-01-C1-01-02-invoice-list.png`
- `QA-EVIDENCE/L10/2026-01-C1-01-02-invoice-paid.png`
- `QA-EVIDENCE/L10/2026-01-all-loads-100-count.png`
- `QA-EVIDENCE/L10/2026-01-INV-2026-1001-partial.pdf`
- `QA-EVIDENCE/L10/2026-01-profit-loss-zero.png` (historical environment-down output, not a confirmed bug)
- `QA-EVIDENCE/L10/2026-01-profit-loss.csv` (historical environment-down output, not a confirmed bug)
- `QA-EVIDENCE/L10/2026-01-profit-loss-rechecked.png`
- `QA-EVIDENCE/L10/2026-01-profit-loss-rechecked.csv`
- `QA-EVIDENCE/L10/2026-01-app-loads-export.csv`
- `QA-EVIDENCE/L10/2026-01-app-drivers-export.csv`
- `QA-EVIDENCE/L10/2026-01-app-full-backup-export.json`
- `QA-EVIDENCE/L10/2026-01-load-id-edit-transaction-error.png`
- `QA-EVIDENCE/L10/2026-01-duplicate-import-skipped.csv`
- `QA-EVIDENCE/L10/2026-01-after-reimport-count.png`
- `emulator-data/` is the last successful export, from before the latest expense/settlement activity; the latest export attempt could not find the configured Firebase Hub at 127.0.0.1:4410. The Firestore process still listened on 127.0.0.1:8185, and no emulator was stopped or restarted.

## Not tested or incomplete

- February through December 2026 and the full 1,200-load year.
- January completion for all loads and all driver/dispatcher settlement weeks. The latest dashboard snapshot showed 100 loads (36 Available, 9 Dispatched, 45 Delivered, 10 Completed); all 40 generic `LD-2026-n` IDs had been renamed through Edit and the zero-generic-ID result survived restart. Ten invoices are PAID; synthetic weekly expenses and 35 settlements have been recorded, but settlement coverage and January workflow completion remain incomplete.
- Special-load math across all drivers, including detention, layover, both lumper payment types, multi-stop, TONU, cancellations, driver changes, and empty moves.
- W-2 tax behavior for other drivers and months, 1099 no-tax behavior, owner-operator deductions, and owner-driver post-merge behavior.
- Settlement work completed for the app-eligible January groups found in W01-W05: 32 driver settlements and 9 dispatcher settlements are paid. D1 W01 had no eligible delivered loads. Still untested: duplicate-week/add-to-existing behavior, processed-settlement immutability, full owner-operator deductions, and settlement-number sequencing.
- A/R aging with outstanding balances, overdue and part-paid overdue states, partial factoring funding, and paid-invoice deletion protection beyond the action-menu check. One funded factored invoice changed to PAID as expected.
- The current January P&L was regenerated after the $21,750 synthetic expense entry and showed $124,338.75 income, $93,664.48 total expenses, and $30,674.27 profit. Updated source-level reconciliation, owner-operator reimbursement treatment, quarter/year roll-up, and other months remain untested; so do IFTA fuel-tax calculation, IRP pickup/delivery date basis and empty-move allocation, dashboard chart reconciliation, and exports beyond the January P&L and Q1 IFTA CSVs. The current P&L CSV has raw floating-point values for three currency rows; see Bug 10.
- Role/security checks for dispatcher, accountant, driver, viewer, and other-admin.
- Invoice, P&L, and remaining PDF print layout checks; only the C1 settlement PDF was visually checked. Phone-width entry, empty-form validation, formula-safe exports, and full 1,200-load page performance are also untested. The post-fix January duplicate re-import created no loads and reported 50 skipped duplicates as warnings with 0 errors; see the post-merge manual retest update below.
- This checkpoint was published to `qa/l10` as remote commit `e99422a0396909686cde53b239bb795ef77356b0` (tree `c6880323db3a1c0807f07935654e9c1d9749540b`), with January marked IN PROGRESS. A fresh emulator export is blocked because the configured Firebase Hub is not listening; do not restart or stop the emulator process. The committed `emulator-data/` therefore remains an earlier snapshot and does not include the new expense/settlement activity.


## Post-merge test status

- 2026-12-08: fetched `origin/rules/t6t` at `b8fe3fd` and merged it locally as `2ecb590`, then published the equivalent merge as `3706966` on remote `qa/l10`. The merge changed application and test files only; it did not change `emulator-data/`. The latest merge is not yet covered by new UI retests because the reloaded app returned “No Access” and saved-password autofill is blocked on this HTTP-only local origin.
- Focused automated regression run: 8 test files passed, 12 tests passed, covering imported FSC, document upload flow, state-mile rounding, duplicate imports, import field retention, invoice totals, partial-payment PDF data, and load-number rename.
- The local L10 emulators and Vite app were restarted from the existing export at `http://localhost:4442/`. Bug 1 was initially unverified because the separate Loads-page Edit dialog is not the AddLoadModal Edit path. The correct Dispatch Board Edit path now confirms imported FSC is checked and included in the grand total. The current post-rehydrate retest evidence is recorded below.


## Post-merge manual retest update (2026-12-08)

These results supersede the earlier “manual UI retests pending” status for the listed bugs. No application code, Firestore rules, or emulator data files were edited directly, and no records were deleted.

| Bug | Retest result | UI evidence / notes |
|---:|---|---|
| 1 | **FIXED** | On the post-rehydrate Dispatch Board Edit Load path, imported January load C2-01-02 showed Fuel Surcharge (FSC) checked, FSC Amount `$163.75`, and Grand Total `$1,968.75` for base rate `$1,805.00`. This is the AddLoadModal Edit path covered by the regression test; the separate Loads-page Edit Load dialog does not expose accessorial fields and is not the correct path for this test. No values were changed or saved. |
| 2 | **FIXED** | On INV-2026-1008, recorded $40 then $60. Invoice List Total remained `$5,730.00`; after $40, Pending `$1,993.75` / Paid `$3,736.25`; after $100, Pending `$1,933.75` / Paid `$3,796.25`. The gross invoice total did not increase by receipts. Evidence: `2026-01-INV-2026-1008-partial-total-after-40-retest.png` and the saved after-$100 PDF below. |
| 3 | **FIXED** | INV-2026-1008 PDF after the two partial payments showed `Payments Received: -$100.00` and `BALANCE DUE: $1,933.75`. Text was extracted from the downloaded one-page PDF. Evidence: `2026-01-INV-2026-1008-partial-after-100-retest.pdf`. |
| 5 | **FIXED** | In Edit Load for C1-01-05, entered an unsaved BOL Number and uploaded synthetic POD, BOL, and rate confirmation files. The Edit Load dialog stayed open and the entered BOL Number remained visible through all uploads. The documents persisted (checklist advanced to 7/8). A save attempt surfaced an unrelated Broker-field change requiring a reason; that change was canceled, so no unrelated broker edit was saved. Evidence: `2026-01-C1-01-05-document-upload-retest.png`. |
| 6 | **FIXED** | The two factored January invoice rows remain `$1,811.00` and `$1,885.25`, gross `$3,696.25`; the post-fix total KPI matched their gross amounts. After adding INV-2026-1008 for January workflow testing, the full list showed three invoices totaling `$5,730.00` (including the new `$2,033.75` invoice). Evidence: `2026-01-invoice-list-gross-total-after-fix.png`. |
| 7 | **FIXED** | Q1 2026 IFTA headline was 40,815 miles. After the fix, state rows were TX 9,869; MO 8,369; NM 4,500; OH 4,085; OK 3,830; IN 3,709; IL 3,374; KS 3,079. These sum to 40,815. Evidence: `2026-01-Q1-ifta-retest-after-fix.png`. |
| 8 | **FIXED** | All 40 generic IDs were renamed through Edit in the app. After the emulator/app restart, filtering for `LD-2026-` returned zero loads while the Loads page still showed 100 total. |
| 9 | **FIXED** | Re-imported `2026-01-normal-loads.csv` in the app with Skip duplicates and Validate data checked. Result: Complete, 50 total, 0 successful creates, 50 warnings, 0 errors; duplicate load numbers were labeled skipped. The Loads page remained at 100. Evidence: `2026-01-duplicate-import-after-fix.png`. |

### January workflow checkpoint (2026-12-08, latest observed)

- The dashboard showed **100 total loads**: 36 Available, 9 Dispatched, 45 Delivered, and 10 Completed. These are point-in-time counts from the emulator UI.
- The live Invoice List after rehydration showed **10 invoices totaling `$21,544.50`; all 10 were PAID, with `$0.00` Pending and `$21,544.50` Paid**. The live A/R screen showed Current, 1–30, 31–60, 61–90, and Over 90 all `$0.00`; this is verified in `QA-EVIDENCE/L10/2026-01-ar-zero-after-10-paid.png`. The invoice rows are listed in `QA-L10-EXPECTED.csv`. This includes the earlier four-invoice checkpoint, later invoices INV-2026-1010 and INV-2026-1011, and the following app-generated invoices:
  - INV-2026-1012: C1-01-08, `$2,350.00`, factoring status funded, invoice PAID.
  - INV-2026-1013: C1-01-04, `$1,959.50`, invoice PAID.
  - INV-2026-1014: C1-01-10, `$2,405.00`, invoice PAID.
  - INV-2026-1015: C1-01-09, `$2,150.00`, invoice PAID.
- For C1-01-08, synthetic Rate Con, BOL, and POD files were uploaded through the app, the load was advanced through status controls to Delivered, and the invoice was generated and marked funded/PAID. INV-2026-1012 through INV-2026-1015 also display Dec. 8, 2026 invoice dates and Jan. 7, 2027 due dates for January 2026 loads; include these app-current-date artifacts in date reconciliation.
- For C1-01-04 and C1-01-10, the app showed missing Rate Con/BOL/POD; synthetic documents were uploaded through the app and invoices were created and paid. For C1-01-09, BOL and POD were uploaded, the load was advanced from Dispatched through In Transit to Delivered, and its invoice was created and paid. No direct database writes or deletes were made.
- INV-2026-1008 was created from C1-01-05 after the document-flow retest. Its invoice date is Dec. 8, 2026 (the app's current date) and due date Jan. 7, 2027; the load itself is a January 2026 delivery. This remains a test invoice to account for in later month/date reconciliation.
- The local Firestore emulator stopped responding during an attempted second partial-payment submission. Existing `emulator-data/` was backed up to `emulator-data-backup-2026-12-08-pre-restart/`, then the emulator and Vite app were restarted from the existing export. The first `$40` payment and INV-2026-1008 were present after restart; the `$60` payment then succeeded. The remaining `$1,933.75` was recorded to leave this invoice paid. No direct database edits were made.
- January remains **IN PROGRESS**. The current app shows 71 synthetic expense entries totaling $21,750, 32 driver settlements paid, and 9 dispatcher settlements paid. The current January P&L is $124,338.75 income, $93,664.48 expenses, and $30,674.27 profit. The final emulator export and clean shutdown completed in the Dec. 9 checkpoint below; branch publication is recorded separately at closeout. February has not been started.


## Post-rehydrate live retest update (2026-12-08)

The following checks were run after restoring the saved local emulator dataset and before the latest fetch/merge of `origin/rules/t6t`. No application source, Firestore rules, or direct database writes were used. These remain the last verified bug statuses; they are not a new post-latest-merge retest.

| Bug | Latest status | Post-rehydrate evidence |
|---:|---|---|
| 1 | **FIXED** | Dispatch Board → card Edit opened the AddLoadModal path for imported January load C2-01-02. FSC was checked; FSC Amount was `$163.75`; Grand Total was `$1,968.75` on `$1,805.00` base rate. No values were changed or saved. Evidence: `2026-01-C2-01-02-fsc-edit-retest.png`. The separate Loads-page Edit dialog is a different component and does not expose accessorial controls. |
| 2 | **FIXED** | Retained the recorded post-merge UI retest on INV-2026-1008: partial payments of `$40` and `$60` did not increase the gross invoice-list total. Not replayed after rehydration because all 10 invoices are now fully paid; replay would require creating another invoice or altering the paid-invoice dataset. |
| 3 | **FIXED** | Retained the recorded post-merge partial-payment PDF retest on INV-2026-1008, which showed Payments Received and Balance Due. Not replayed after rehydration because no part-paid invoice remains. |
| 5 | **FIXED** | Retained the recorded post-merge document-upload retest on C1-01-05: the Edit Load dialog stayed open and the unsaved BOL value remained visible across uploads. Not repeated because the test documents are already present and another upload would alter the saved evidence set. |
| 6 | **FIXED** | Live Invoice List showed 10 invoice rows with gross total `$21,544.50`, Pending `$0.00`, and Paid `$21,544.50`; the factoring fee did not reduce the gross total KPI. |
| 7 | **FIXED** | After clearing the retained global search, Q1 IFTA showed 55 loads and 44,115 total state miles. State detail rows summed to 44,115. The earlier filtered one-load view was not used as the full-period result. Evidence: `2026-01-Q1-ifta-full-retest-55-loads.png`. |
| 8 | **FIXED** | After rehydration, filtering Loads for `LD-2026-` returned zero rows. Clearing the filter and selecting All loads showed 100 total. |
| 9 | **FIXED** | Re-imported the 50-row January CSV with Skip duplicates and Validate data checked. Result: Complete, 50 total, 0 successful creates, 50 warnings/skipped, 0 errors. After clearing the global search, the Loads page still showed 100. |

A/R was also reopened after rehydration: all aging buckets (Current, 1–30, 31–60, 61–90, Over 90) showed `$0.00`, with 10 invoices and 0 pending. Evidence: `2026-01-ar-zero-after-10-paid.png`. The 10 invoice amounts and `$21,544.50` total are recorded in `QA-L10-EXPECTED.csv`.


## January checkpoint (2026-12-09, emulator-only)

- Confirmed the local app at `http://localhost:4442/` is in TEST MODE and signed in as the admin user. The `npm run emulators:l10` and `npm run dev:l10` processes are running locally; no `somtms-fec81` or deployed environment was used.
- The app shows 71 synthetic January expenses totaling $21,750: Fuel $17,500, Insurance $3,000, Maintenance $375, Tolls $250, and Utilities $625 (the app categorizes Utilities as Other). These are synthetic QA data, not real expenses.
- The current January P&L shows primary fees $112,685.00, FSC $10,953.75, accessory fees $700.00, total income $124,338.75; driver expenses $61,391.79, dispatcher commission $7,914.19, factoring actual/accrued $324.91/$2,783.59, lumper $200.00, Other/utilities $625.00, tolls $250.00, maintenance $375.00, insurance $3,000.00, fuel $17,500.00, and O/O insurance recovery -$700.00; total expenses $93,664.48 and profit $30,674.27. The CSV exports raw floating-point artifacts for Tolls, Maintenance, and Fuel; see Bug 10 and the current expected-results rows.
- The app settlement lists show 32 driver settlements and 9 dispatcher settlements, all Paid, with no pending driver settlements. The nine dispatcher settlements total $7,914.19. D1 W01 had no eligible delivered loads. See the evidence images under `QA-EVIDENCE/L10/` and the matching expected-results rows.
- A live export completed while the emulator was running, and the configured Ctrl+C exit export then completed successfully (`✔ Export complete`) during a clean shutdown. The final `emulator-data/firebase-export-metadata.json` lists Firestore, Auth, and Storage; the Firestore export file is nonempty and contains the latest driver and dispatcher settlement IDs, Auth lists 6 test accounts, and Storage contains 39 blob/metadata pairs. The current 39 Storage blob contents have the same SHA-256 set as the committed pre-restart export, despite regenerated object IDs. Emulator services are stopped; Vite remains running at `http://localhost:4442/`. The separate `emulator-data-backup-2026-12-08-pre-restart/` remains present and will not be staged.
- January remains **IN PROGRESS**. This checkpoint does not certify the full January test plan; remaining items include source-level reconciliation of the updated P&L, settlement edge cases, IFTA tax calculation, other month/quarter/year rollups, and other untested sectors. February has not been started.
