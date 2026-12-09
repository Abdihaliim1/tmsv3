# L10 QA Hunt Report

**Scope:** Emulator-only testing on the current T6t build. No code, tests, or Firestore rules were changed. I did not create or edit loads, trips, invoices, payments, expenses, or settlements. Forms were cancelled without saving. No data was deleted.

**Build and fixture:** `origin/rules/t6t` is `81648c8`; `qa/l10` HEAD is merge commit `33391c8` with `81648c8` as a parent. The app displayed `TEST MODE - Firebase Emulators` and used the `demo-tms-test` emulator. The preserved fixture displayed 1,200 loads and 10 drivers. Q4 2026 is populated, so its empty-state precondition is unavailable; Q4 2027 was used to verify the empty state instead.

## Summary by hunt

| Hunt | Result | Seriousness |
|---|---|---|
| A. Labels and data | No confirmed status-label bug in sampled items. Past-due Available loads showed `Late: not delivered`. | No new confirmed defect |
| B. Same number across screens | Two cross-screen inconsistencies: trip revenue and invoice factoring classification. | Money/reporting accuracy |
| C. Pickers and filters | Exercised date, period, quarter, month, week, and custom-range controls moved and updated results. Q4 2026 empty state is blocked by fixture contents. | No picker defect found in exercised controls |
| D. Buttons and roles | Dispatcher can open an enabled invoice-creation form. Accountant can open load-edit and planned-load creation forms despite role requirements. | High, unauthorized business actions |
| E. Lifecycle | Blocked to preserve the existing fixture. No lifecycle steps were performed. | Not tested |
| F. Latest code | Latest T6t commit matched the merge parent and the emulator banner was present. Q4 2026 empty-state check was unavailable because the fixture contains data. | Latest-code check passed, one data precondition blocked |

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
| D | Admin settlement form listed all 10 drivers; mouse selection worked. Accountant settlement form listed all 10 drivers; selecting OD QA persisted in the unsaved form. The Generate button remained disabled until a driver was selected. | Both forms were cancelled; no settlement generated. Dispatcher could view the Settlement Management report, but no Generate Settlement button appeared there. |
| D | Add Trip selection controls and admin Edit Load choices were previously exercised; selections stuck. Admin Edit Load listed 10 drivers, 2 dispatchers, 10 trucks, 10 trailers, and 10 trip options. Delivered-load status options omitted CANCELLED. | Forms were cancelled without saving. |
| D | Accountant could open Expense Tracking and Add Expense. The unsaved expense form listed active drivers and linked loads; after cancelling, December remained `$3,000` / 6. | No expense saved. |
| F | Latest T6t commit `81648c8` was present as `qa/l10` merge parent `33391c8`; runtime banner identified Firebase Emulators. The past trip `OD-01-09-TRIP` displayed `late: not delivered`. | The required Q4 2026 empty-state assertion could not be run because Q4 2026 contains 239 loads. |

## Limitations and fixture safety

- Hunt E full lifecycle was not run. Taking 10 loads through booking, dispatch, delivery, invoice, payment, and settlement would change the preserved fixture. No new lifecycle data was created.
- Q4 2026 is not empty in the existing fixture. Q4 2027 was used only to verify empty-state behavior.
- Two earlier route failures after the emulator connection stopped did not reproduce after restarting from the existing emulator export. Expenses loaded normally and Add Planned Load opened its form. They are excluded from confirmed bugs.
- `INV-2026-1007` had a possible payment-method discrepancy that was not confirmed and is not reported as a bug.
- Full row-by-row validation for all 1,200 loads, all trips, all invoices, and every report was not completed. Sample counts and values are stated above rather than presented as exhaustive passes.
