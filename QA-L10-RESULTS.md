# QA L10 Results

**Status: INCOMPLETE checkpoint, not final.** This report records the January 2026 work and confirmed checks completed so far. It does not certify the full-year test.

- Branch: `qa/l10`
- Base commit: `14ad6e0`
- Test environment: local L10 Firebase emulators and Vite app only, project `demo-tms-test`
- App mode confirmed by the red `TEST MODE - Firebase Emulators` banner
- No application code, Firestore rules, or scripts were changed.
- January checkpoint export completed to `emulator-data/` after the recovered emulator was restarted from the existing export. The latest export includes C1-01-03 corrections, document uploads, invoice INV-2026-1007, and its funded status.
- The local L10 app and emulator processes later stopped. Two invoice attempts returned `Connection failed` while the servers were down. After restarting `npm run emulators:l10` from `emulator-data/` and `npm run dev:l10` without running the cleanup seed, the invoice was created successfully. The connection errors are not counted as an app bug.

## January checkpoint

The Loads page showed **100 total records** after clearing the retained global search. The dashboard showed 40 Available, 10 Dispatched, and 50 Delivered at the observed checkpoint. The 100 records consist of 60 correctly formatted driver/month/sequence IDs (six per driver: 02-05, 09, and 10) plus 40 generic `LD-2026-n` IDs (four per driver, all AVAILABLE). Their BOL fields contain the intended 01, 06, 07, and 08 identifiers and their load fields show the corresponding normal, detention, layover, and lumper cases. The load-number field is editable in the dialog, but saving a change on `LD-2026-1` failed with `Firestore transactions require all reads to be executed before all writes`; the load remained unchanged, and no data was deleted. This blocks correcting the remaining 39 generic IDs through Edit unless the app fix is supplied. January status progression, invoicing/payment, settlements, expenses, and month-end workflow checks are also incomplete.

The initial zero-row Loads view was caused by the retained global search `C1-01-02`; clearing the search and selecting All loads displayed 100 rows. This is not counted as a confirmed Loads-page defect.

**Evidence note:** Field-level load calculations and the partial-stage invoice-list overcount were confirmed from app snapshots. A PNG of the exact partial-summary screen was not saved, so that screenshot criterion remains incomplete.

## January P&L recheck

The earlier zero-income/zero-expense P&L snapshot was produced while the local app/emulators were stopped and is not a confirmed product bug. After restarting from the preserved `emulator-data/` export, the January report populated. I independently recalculated the 50 delivered/paid loads from the app-generated full-backup fields and the test-plan pay rules:

- Revenue: $102,685.00 primary fees + $10,203.75 FSC = $112,888.75. This equals the sum of the 48 delivered and 2 paid load totals.
- Estimated driver expense: $58,911.79, matching the driver profile pay settings applied to those 50 load records. Percentage pay used the profile's FSC checkbox; detention and layover pay used their respective load fields.
- Dispatcher commission: $6,799.19, matching 10% for D1 and $50 per qualifying D2 load.
- Factoring: $92.41 actual on INV-2026-1001 and INV-2026-1007, plus $2,729.84 accrued on $109,192.50 unfactored revenue at 2.5%, matching the report's stated per-load accrual method.
- P&L total expenses $68,533.23 and profit $44,355.52 reconcile arithmetically. This is a partial January check only: no weekly fuel, insurance, maintenance, toll, office, or owner-operator reimbursement expenses have been entered, and quarter/year reconciliation remains untested.

The old `2026-01-profit-loss-zero.png` and `2026-01-profit-loss.csv` are retained as environment-down history only. Current evidence is `2026-01-profit-loss-rechecked.png`, `2026-01-profit-loss-rechecked.csv`, and the app-generated source exports in `QA-EVIDENCE/L10/`.

## January import idempotency check

Re-imported `qa-import-files/2026-01-normal-loads.csv` through the app with **Skip duplicates** and **Validate data** checked. The Loads page remained at 100 total records, so no duplicates were created. The downloaded skipped-rows CSV lists all 50 source rows, but the import page reports `Failed` with 49 duplicate-number errors and 1 warning (only one row is explicitly labeled skipped). Record as partial: data integrity passed, but skip-duplicate result classification is inconsistent with the enabled option. Evidence: `2026-01-duplicate-import-skipped.csv` and `2026-01-after-reimport-count.png`.

## Sector summary

| Sector | Status | Checks completed | Notes |
|---|---|---:|---|
| Load totals | INCOMPLETE | 4 numeric checks on 2 loads, plus January ID audit | C1-01-02 and C1-01-03 imports initially omitted FSC from the visible total. Both were corrected through Edit; saved totals are $1,811 and $1,885.25. There are 100 records, but only 60 have the required driver/month/sequence ID; 40 `LD-2026-n` rows remain because Edit failed with a Firestore transaction-ordering error on the first rename. No data was deleted. |
| Driver pay | PASS for samples | 2 | C1-01-02: 572 miles x $0.60 = $343.20; C1-01-03: 633 x $0.60 = $379.80. App showed both expected values. Other drivers/months not checked. |
| W-2 tax | INCOMPLETE | 5 | For one C1 settlement, federal $54.23, state $14.46, Social Security $44.83, Medicare $10.48, and total withholding $124.00 matched 17.15% aggregate tax on $723 gross. Other W-2 drivers and months remain unchecked. |
| Dispatcher commission | FAIL before correction, PASS after correction for samples | 4 | C1-01-02 preview was $166.80 before FSC was restored, versus $181.10 expected. C1-01-03 preview was $172.70 before FSC was restored, versus $188.53 expected. Both corrected previews matched expected. |
| Settlements | INCOMPLETE | 8 numeric checks | Generated ST-2026-1001 only through Generate Settlement for C1 in 2026-W02, then marked it processed and paid. Gross pay $723.00, W-2 taxes $124.00, net $599.00 matched the settlement preview and PDF. One-page settlement PDF visually inspected. Other drivers/weeks, dispatcher settlements, deductions, immutable processed settlements, and number sequencing remain untested. |
| Invoices and A/R | FAIL, partial | 14 | INV-2026-1001 ($1,811) and INV-2026-1007 ($1,885.25) were created. C1-01-03 was marked funded and PAID. The January sample's $40/$60 partial-payment sequence persisted, but the invoice-list summary overcounted Total during partial payments and the partial-payment PDF omitted payment history and balance due. After funding, invoice rows totaled $3,696.25 gross while the invoice-list Total KPI showed $3,649.12, short by the $47.13 factoring fee. A/R aging was $0 across buckets after both invoices were paid; overdue and part-paid aging remain untested. |
| Factoring | INCOMPLETE | 3 numeric checks | C1-01-02 showed the expected $45.28 and C1-01-03 the expected $47.13 at 2.5%. C1-01-03 changed to funded and invoice status PAID as expected. Batch funding and partial funding remain untested. |
| P&L | INCOMPLETE | 10 January source-field and arithmetic checks | After restarting the stopped local app/emulators from the existing export, January revenue $112,888.75, estimated driver pay $58,911.79, dispatcher commission $6,799.19, actual plus accrued factoring $2,822.25, total expenses $68,533.23, and profit $44,355.52 matched independent calculations. No operating expenses were entered; monthly expense behavior, owner-operator reimbursements, quarterly totals, and full-year roll-up remain untested. The earlier zero report was an environment-down false alarm, not a confirmed bug. |
| IFTA | FAIL, partial | 7 numeric checks | Q1 through Q4 2026 tables were present with effective dates Jan 1, Apr 1, Jul 1, and Oct 1. TX synthetic rates were 20, 21, 22, and 23 cents per gallon. Q1 IFTA CSV showed 24,169 company IFTA miles, matching 40,815 total miles less 16,646 owner-operator miles. The state-detail rows summed to 40,818, 3 miles above the 40,815 headline. Taxable gallons and tax due were zero because fuel transactions were not entered, so the tax calculation itself is not meaningfully tested. |
| IRP state miles | FAIL, partial | 1 reconciliation check | January IRP report showed 50 of 50 loads with stored stateMiles and 40,815 headline miles. The visible state rows sum to 40,818, a 3-mile discrepancy. Empty moves, multi-stop allocation, and pickup-date versus delivery-date rules remain untested. |
| Dashboard | INCOMPLETE | 1 snapshot | 100 total, 40 Available, 10 Dispatched, 50 Delivered at the observed checkpoint. Monthly revenue chart not checked against P&L. |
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
- `emulator-data/` contains the latest in-progress January checkpoint export.

## Not tested or incomplete

- February through December 2026 and the full 1,200-load year.
- January completion for all loads, including required delivery/invoice/payment states. There are 40 generic `LD-2026-n` load numbers whose BOL fields contain the intended 01/06/07/08 identifiers; Edit failed on the first attempted correction with a Firestore transaction-ordering error, so the remaining 39 were not retried.
- Special-load math across all drivers, including detention, layover, both lumper payment types, multi-stop, TONU, cancellations, driver changes, and empty moves.
- W-2 tax behavior for other drivers and months, 1099 no-tax behavior, owner-operator deductions, and owner-driver post-merge behavior.
- Remaining settlement work: all drivers/weeks, dispatcher settlements, duplicate-week add-to-existing behavior (no additional delivered loads appeared for the selected C1 week), processed-settlement immutability, owner-operator deductions, and settlement-number sequencing.
- A/R aging with outstanding balances, overdue and part-paid overdue states, partial factoring funding, and paid-invoice deletion protection beyond the action-menu check. One funded factored invoice changed to PAID as expected.
- P&L January revenue, estimated driver/dispatcher costs, factoring accrual, total expenses, and profit arithmetic were rechecked from source exports. Still untested: actual weekly/monthly expense entry, owner-operator reimbursement treatment, quarter/year roll-up, and other months; IFTA fuel-tax calculation; IRP pickup/delivery date basis and empty-move allocation; dashboard chart reconciliation; and exports beyond the January P&L and Q1 IFTA CSVs.
- Role/security checks for dispatcher, accountant, driver, viewer, and other-admin.
- Invoice, P&L, and remaining PDF print layout checks; only the C1 settlement PDF was visually checked. Phone-width entry, empty-form validation, formula-safe exports, and full 1,200-load page performance are also untested. The January duplicate re-import check is complete with no duplicates created, but its 49-error/1-warning outcome is documented above.
- Monthly commits/pushes and final clean emulator shutdown/export. The current January checkpoint is locally exported; push remains blocked because the saved GitHub password cannot authenticate Git over HTTPS, no GitHub API token is saved, and SSH public-key auth is unavailable. The January branch commit is local.
