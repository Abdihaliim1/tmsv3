# L10 QA Hunt Report

**Scope:** Emulator-only testing on the current T6t build. No code, tests, or Firestore rules were changed. Hunt E changed the lifecycle statuses of 10 existing December 2026 loads through the app, created five invoices, recorded payments through Record Payment, and generated 10 settlements through Generate Settlement. No data was deleted, seeded, reset, or written directly to the database. Other exploratory forms noted below were cancelled without saving.

**Build and fixture:** Tested app commit `81648c8`, which was a parent of the `qa/l10` baseline merge commit `33391c8` before this Hunt E report commit. The app displayed `TEST MODE - Firebase Emulators` and used the `demo-tms-test` emulator. The preserved fixture displayed 1,200 loads and 10 drivers. Q4 2026 is populated, so its empty-state precondition is unavailable; Q4 2027 was used to verify the empty state instead.

## Summary by hunt

| Hunt | Result | Seriousness |
|---|---|---|
| A. Labels and data | No confirmed status-label bug in sampled items. Past-due Available loads showed `Late: not delivered`. | No new confirmed defect |
| B. Same number across screens | Two cross-screen inconsistencies: trip revenue and invoice factoring classification. | Money/reporting accuracy |
| C. Pickers and filters | Exercised date, period, quarter, month, week, and custom-range controls moved and updated results. Q4 2026 empty state is blocked by fixture contents. | No picker defect found in exercised controls |
| D. Buttons and roles | Dispatcher can open an enabled invoice-creation form. Accountant can open load-edit and planned-load creation forms despite role requirements. | High, unauthorized business actions |
| E. Lifecycle | Completed for 10 existing December loads through Dispatched, In transit, Delivered, BOL, Invoiced, Paid, and Generate Settlement. Invoice-before-delivery was unavailable in the UI while In transit; dispatcher cancellation was not offered for a Delivered load. | Lifecycle cross-screen and financial evidence recorded below; dispatcher cancellation action absent |
| F. Latest code | Latest T6t commit matched the merge parent and the emulator banner was present. Q4 2026 empty-state check was unavailable because the fixture contains data. | Latest-code check passed, one data precondition blocked |

## Hunt E: lifecycle and out-of-order actions

### Selected existing December 2026 loads

All ten were Available before testing, had pickup December 7 and delivery December 8, 2026, and were not linked to trips (Trip # `-`). Their combined rate total was `$23,292.25`. The documents were synthetic local QA-only Rate Confirmation, BOL, and POD PDFs, clearly labeled as not real transport documents.

| Load | Rate |
|---|---:|
| `OD-12-03` | `$2,841.00` |
| `O4-12-03` | `$2,843.00` |
| `O3-12-03` | `$2,644.75` |
| `O2-12-03` | `$2,446.50` |
| `O1-12-03` | `$2,248.25` |
| `C5-12-03` | `$2,050.00` |
| `C4-12-03` | `$1,851.75` |
| `C3-12-03` | `$1,653.50` |
| `C2-12-03` | `$1,455.25` |
| `C1-12-03` | `$3,258.25` |
| **Total** | **`$23,292.25`** |

### Lifecycle checkpoints

| Checkpoint | Trip badge / Loads | Dispatch Board | Invoice and settlement | Dashboard counts | December P&L |
|---|---|---|---|---|---|
| Before lifecycle | All 10 Available, Trip # `-`. Baseline dashboard counts: 1,200 total, 99 Available, 9 Dispatched, 1,082 Delivered, 10 Completed. | Selected loads were available. | No Hunt E invoice or settlement existed yet. | 1,200 total; 99 Available; 9 Dispatched; 1,082 Delivered; 10 Completed. | Baseline December Analytics Dashboard was revenue `$93,460`, net `$31,628.84`, 31,944 miles, 40 completed loads. |
| Dispatched | All 10 advanced in the app; Trip # remained `-`. | Status advanced via Dispatch Board. | No Hunt E invoice or settlement yet. | No separate numeric dashboard snapshot retained for this intermediate step. | No separate P&L snapshot retained for this intermediate step. |
| In transit | All 10 remained unlinked to trips; Trip # `-`. | 10 In transit; later, after payment, these no longer appeared in active Dispatch Board columns. | Invoice queue before delivery: 0 ready, 1,082 missing paperwork, 1,082 uninvoiced total. No settlement yet. | 1,200 total; 89 Available; 9 Dispatched; 10 In transit; 1,082 Delivered; 10 Completed. | Revenue `$116,752.25`; costs `$76,993.38`; net `$39,758.87`; margin 34.1%. |
| Delivered with BOL/POD | All 10 Delivered, BOL and POD uploaded, Trip # `-`. | Delivered through the board. | Invoice queue: 10 ready, 1,082 missing paperwork, 1,092 uninvoiced total. No settlement yet. | 1,200 total; 89 Available; 9 Dispatched; 1,092 Delivered; 10 Completed. | Revenue `$116,752.25`; costs `$76,993.38`; net `$39,758.87`; margin 34.1%. |
| Invoiced | All 10 remained unlinked to trips. | Invoicing followed delivery. | Five non-factored invoices were created, two loads per broker. Queue then showed 0 ready, 1,082 missing paperwork, 1,082 uninvoiced total. No settlement yet. | No separate numeric dashboard snapshot retained for this intermediate step. | No separate P&L snapshot retained for this intermediate step. |
| Paid | Loads tab showed all ten Paid with Trip # `-`. | Dispatch Board showed 0 in active statuses because Paid loads were not displayed in those columns. | Five invoices were Paid via Record Payment; invoice list: 15 total, `$44,836.75` total, `$0` pending, `$44,836.75` paid, `$0` overdue. | 1,200 total; 89 Available; 9 Dispatched; 1,082 Delivered; 20 Completed. | Revenue `$116,752.25`; net profit `$39,758.87`. |
| Settlement generated | Load trip badges remained `-`; no trip was created or linked. | Paid loads remained absent from active Dispatch Board columns. | Ten settlements generated with Generate Settlement for week `2026-W50`; all remained Pending. Settlement dashboard: 42 total, 10 pending, average `$1,710.05`, this-week net `$12,756.95`. | Dashboard net profit changed to `$39,958.87`; status counts remained at the post-Paid values above. | Revenue `$116,752.25`; costs `$76,793.38`; net profit `$39,958.87`; margin 34.2%. The page showed `$200` “Less O/O insurance recovered in settlements,” matching two `$100` insurance deductions. |

The retained summary contains exact dashboard/P&L snapshots at In transit, Delivered, Paid, and after settlements. It does not contain separate numeric snapshots for the brief Dispatched-only and Invoiced-before-payment checkpoints, nor per-load Dispatch Board counts at every intermediate step; those cells are marked rather than inferred.

### New paid invoices

| Invoice | Broker | Amount |
|---|---|---:|
| `INV-2026-1017` | Broker B1 | `$5,506.50` |
| `INV-2026-1019` | Broker B2 | `$3,901.75` |
| `INV-2026-1021` | Broker B3 | `$4,298.25` |
| `INV-2026-1023` | Broker B4 | `$4,694.75` |
| `INV-2026-1025` | Broker B5 | `$4,891.00` |
| **Total** |  | **`$23,292.25`** |

Factoring was unchecked before invoice creation; no factoring company was selected.

### New pending settlements

| Settlement | Driver / Load | Gross | Deductions | Net |
|---|---|---:|---:|---:|
| `ST-2026-1033` | OD QA / `OD-12-03` |  |  | `$2,729.00` |
| `ST-2026-1034` | O4 QA / `O4-12-03` | `$2,249.28` | `$100.00` insurance | `$2,149.28` |
| `ST-2026-1035` | O3 QA / `O3-12-03` |  |  | `$2,144.70` |
| `ST-2026-1036` | O2 QA / `O2-12-03` |  |  | `$1,878.50` |
| `ST-2026-1037` | O1 QA / `O1-12-03` | `$1,792.56` | `$100.00` insurance | `$1,692.56` |
| `ST-2026-1038` | C5 QA / `C5-12-03` | `$521.92` | `$89.51` withholding | `$432.41` |
| `ST-2026-1039` | C4 QA / `C4-12-03` |  |  | `$417.95` |
| `ST-2026-1040` | C3 QA / `C3-12-03` |  |  | `$455.40` |
| `ST-2026-1041` | C2 QA / `C2-12-03` | `$350.00` | `$60.03` withholding | `$289.97` |
| `ST-2026-1042` | Chris One / `C1-12-03` | `$684.60` | `$117.42` withholding | `$567.18` |

Blank gross/deduction cells above were not separately retained in the lifecycle notes; the listed net values and the explicit deductions shown were recorded. All ten settlements were Pending, not paid.

### Out-of-order tests

| Attempt | Result |
|---|---|
| Invoice before Delivered | Tried `OD-12-03` while In transit. Dispatch Board exposed no Create Invoice action (button count 0), so no invoice was created. |
| Dispatcher cancel after Delivered | Signed in as dispatcher and opened Edit Load for existing Delivered load `OD-11-10`. The status choices were DELIVERED, DELIVERED WITH BOL, INVOICED, and COMPLETED; no Cancelled option was offered. Dispatch Board only listed active Available loads and had no action for the Delivered load. Closed the form without saving; `OD-11-10` remained Delivered. Evidence: `QA-EVIDENCE/L10-hunt/hunt-e-dispatcher-cancel-options.jpg`. |

## Bugs found

| # | Hunt | Role | Page | Steps to repeat | Expected | Actual | Load/driver numbers | Screenshot |
|---|---|---|---|---|---|---|---|---|
| 1 | B | Admin | Trips and linked Load | Open Trips > All. Note the 10 trip rows at `$2,000` each and the summary Revenue `$20,000`. Open `OD-01-09-TRIP`, then inspect its linked load. | Trip summary and trip detail should use the same revenue basis as the linked load. | `OD-01-09-TRIP` detail and linked load each show `$2,150` revenue, while the Trips row shows `$2,000`. This is a confirmed `$150` mismatch for the checked trip. The other nine trip details were not opened, so no all-trips extrapolation is claimed. | `OD-01-09-TRIP`; linked load `OD-01-09` | `QA-EVIDENCE/L10-hunt/hunt-b-trip-summary-od-01-09.png`; `QA-EVIDENCE/L10-hunt/hunt-b-trip-detail-od-01-09.png` |
| 2 | B | Admin | Account Receivables, Invoice List, Factored Loads | Find `INV-2026-1008` in A/R, then compare the Factored-only invoice filter and Factored Loads search. | An invoice marked paid by factoring should appear consistently in factoring views and its payment method should agree across screens. | A/R shows `$2,033.75`, paid by factoring via QA Factor. The Factored-only invoice view omits it, All invoices finds it as Paid, and Factored Loads reports no matching load. | `INV-2026-1008`, `$2,033.75` | `QA-EVIDENCE/L10-hunt/hunt-a-ar-paid-summary.png`; `QA-EVIDENCE/L10-hunt/hunt-a-invoice-1008-missing-from-factored-ledger.png` |
| 3 | D | Dispatcher | Invoices & Factoring | Sign in as dispatcher. Open Invoices > a Missing Paperwork broker group > Invoice / Resolve. Do not submit. | Per the role matrix in the test plan, dispatcher may read reports but may not make invoices. The action should be hidden or denied. | A populated New Invoice form opened with 32 loads selected and an enabled Create Invoice button. The form was cancelled without saving. | Broker B1; 32 selected loads; gross `$70,824.25` | `QA-EVIDENCE/L10-hunt/hunt-d-dispatcher-create-invoice-visible.png` |
| 4 | D | Accountant | Loads and Load Planner | Sign in as accountant. Open Loads > View on `OD-12-10` > Edit Load. Separately open Load Planner > Add Planned Load. Do not save. | Per the role matrix in the test plan, accountant may handle invoices, payments, settlements, and expenses, but may not add or edit loads or trips. The actions should be hidden or denied. | Edit Load exposed editable status, driver, dispatcher, equipment, trip, route, schedule, and rate fields with Save Changes. Add Planned Load opened a populated form with an enabled Save button. Neither form was saved. | `OD-12-10`; 1,200 loads remain displayed | `QA-EVIDENCE/L10-hunt/hunt-d-accountant-edit-load-visible.png`; `QA-EVIDENCE/L10-hunt/hunt-d-accountant-add-load-visible.png` |

## Checks that passed

| Hunt | Check and observed value | Coverage / evidence |
|---|---|---|
| A | Dashboard: 1,200 total = 99 Available + 9 Dispatched + 1,082 Delivered + 10 Completed; Active Loads 108 and Active Drivers 10. | Dashboard tiles did not navigate when clicked. The Active Loads count equals 99 + 9. |
| A | Trips: 10 total, 9 In Progress, 0 Future, 0 Cancelled, 1 Past/Completed. The 9 in-progress trips showed `late: not delivered`; the sampled trip load was Dispatched. | Sampled five All/In Progress trips and the completed trip; full per-trip load-status audit not completed. |
| A | Loads delivered in the past: 1,130 rows. The first 25 shown were Available and each displayed `Late: not delivered`. | `QA-EVIDENCE/L10-hunt/hunt-a-past-loads-late-labels.png`; status sample, not a full 1,130-row audit. |
| A | Invoices/A/R: 10 invoices, `$21,544.50` total, all Paid; Pending, Partial, Overdue, and A/R aging totals were `$0`. | Factoring classification exception is recorded as bug 2. |
| B | January 2026 P&L and Tax Report agree: revenue `$124,338.75`, net profit `$30,674.27`. Analytics Dashboard January 2026 agrees: revenue `$124,338.75`, net `$30,674.27`, 44,115 miles, 55 loads. | January 2027 P&L totals `$0.00`. |
| B | December 2026 Analytics Dashboard: revenue `$93,460`, net `$31,628.84`, 31,944 miles, 40 completed loads. | Matched dashboard month selection. |
| C | IFTA selectors updated all 2026 quarters and 2027 quarters. 2026 Q1: 207,295 mi / 255 loads; Q2: 242,190 / 299; Q3: 239,700 / 299; Q4: 189,586 / 239. Q1-Q4 2027 each showed `No miles in Qx 2027`. | Q4 2026 was populated, not empty. Evidence: `step0-ifta-q4-populated.png`, `step0-ifta-q4-empty-2027.png`. |
| C | IRP: Jan 2026 44,115 mi / 55 loads; Jan 2027 0; Last month Nov 2026 78,449 / 99; This month Dec 2026 31,944 / 40. | Date controls changed the displayed period and values. |
| C | P&L, Tax, Analytics Dashboard, and Expenses period selectors, month arrows, and custom date range changed their period/results in the exercised options. | Not every control on every report was exhaustively enumerated. |
| C | Expenses report: Jan 2026 `$21,750` / 71 expenses; Dec 2026 `$3,000` / 6; Jan 2027 `$0` with `No expenses this period`. After emulator restart, the Expenses page loaded with December `$3,000` / 6. | Earlier Expenses route errors were not reproducible after restart and are not reported as confirmed bugs. |
| D | Admin settlement form listed all 10 drivers; mouse selection worked. Accountant settlement form listed all 10 drivers; selecting OD QA persisted in the unsaved form. The Generate button remained disabled until a driver was selected. | For Hunt D, both role-test forms were cancelled; no Hunt D settlement was generated. Separately, Hunt E generated 10 settlements through Generate Settlement, detailed above. Dispatcher could open Settlement Management but had no Generate Settlement button; after clearing its filters, the dispatcher view showed 0 settlements, a persistence/visibility discrepancy still needing an admin recheck. |
| D | Add Trip selection controls and admin Edit Load choices were previously exercised; selections stuck. Admin Edit Load listed 10 drivers, 2 dispatchers, 10 trucks, 10 trailers, and 10 trip options. Delivered-load status options omitted CANCELLED. | Forms were cancelled without saving. |
| D | Accountant could open Expense Tracking and Add Expense. The unsaved expense form listed active drivers and linked loads; after cancelling, December remained `$3,000` / 6. | No expense saved. |
| F | Latest T6t commit `81648c8` was present as `qa/l10` merge parent `33391c8`; runtime banner identified Firebase Emulators. The past trip `OD-01-09-TRIP` displayed `late: not delivered`. | The required Q4 2026 empty-state assertion could not be run because Q4 2026 contains 239 loads. |

## Limitations and fixture safety

- Hunt E changed existing load statuses and added synthetic local QA documents, five invoices, five recorded payments, and ten pending settlements through the app. No loads or trips were created, linked, deleted, seeded, reset, or written directly to the database. The ten lifecycle records now remain Paid, and the generated settlements remain Pending. In a later read-only dispatcher view, Driver Settlements and Settlement Management showed 0 records and `No driver settlements found`, even with filters cleared. This conflicts with the earlier post-generation dashboard snapshot of 42 total / 10 pending; no admin recheck was completed after switching roles, so the current role/view persistence discrepancy is unresolved and is not classified as a confirmed defect.
- Q4 2026 is not empty in the existing fixture. Q4 2027 was used only to verify empty-state behavior.
- Two earlier route failures after the emulator connection stopped did not reproduce after restarting from the existing emulator export. Expenses loaded normally and Add Planned Load opened its form. They are excluded from confirmed bugs.
- `INV-2026-1007` had a possible payment-method discrepancy that was not confirmed and is not reported as a bug.
- Full row-by-row validation for all 1,200 loads, all trips, all invoices, and every report was not completed. Sample counts and values are stated above rather than presented as exhaustive passes.
