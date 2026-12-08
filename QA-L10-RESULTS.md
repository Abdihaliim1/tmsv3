# QA L10 Results

**Status: INCOMPLETE checkpoint, not final.** This report records the January 2026 work and confirmed checks completed so far. It does not certify the full-year test.

- Branch: `qa/l10`
- Base commit: `14ad6e0`
- Test environment: local L10 Firebase emulators and Vite app only, project `demo-tms-test`
- App mode confirmed by the red `TEST MODE - Firebase Emulators` banner
- No application code, Firestore rules, or scripts were changed.
- January checkpoint export completed to `emulator-data/` after the recovered emulator was restarted from the existing export.

## January checkpoint

The Loads page showed **100 total loads** after clearing the retained global search. The dashboard showed 40 Available, 10 Dispatched, and 50 Delivered at the observed checkpoint. The January status target is not complete: loads still need status progression, invoicing/payment, settlements, expenses, and month-end math checks.

The initial zero-row Loads view was caused by the retained global search `C1-01-02`; clearing the search and selecting All loads displayed 100 rows. This is not counted as a confirmed Loads-page defect.

**Evidence note:** Field-level load calculations and the partial-stage invoice-list overcount were confirmed from app snapshots. A PNG of the exact partial-summary screen was not saved, so that screenshot criterion remains incomplete.

## Sector summary

| Sector | Status | Checks completed | Notes |
|---|---|---:|---|
| Load totals | INCOMPLETE | 2 numeric checks on 1 load | C1-01-02 import initially omitted the $143 FSC from the visible total. Corrected through Edit; saved total is $1,811. January count is 100/100. |
| Driver pay | PASS for sample | 1 | C1-01-02: 572 miles x $0.60 = $343.20; app showed $343.20. Other drivers/months not checked. |
| W-2 tax | NOT TESTED | 0 | No settlement or tax calculation was reviewed. |
| Dispatcher commission | FAIL before correction, PASS after correction for sample | 2 | D1 preview was $166.80 before FSC was restored, versus $181.10 expected. After Edit, saved preview was $181.10. |
| Settlements | NOT TESTED | 0 | No settlement was generated. |
| Invoices and A/R | FAIL, partial | 8 | One $1,811 invoice was created. $40 and $60 partial payments persisted, then the remaining $1,711 was recorded. Invoice ended PAID. Invoice-list summary overcounted Total during partial payment. Partial-payment PDF omitted payment history and balance due. |
| Factoring | INCOMPLETE | 1 fee calculation | The corrected invoice showed the expected $45.28 fee at 2.5%. Funding is still `submitted`; funded status and batch funding are not tested. |
| P&L | FAIL | 1 January report | For 2026-01-01 through 2026-01-31, the report and exported CSV showed $0 revenue and $0 expenses despite 100 January loads and a known $1,811 January delivery. Full-month expected revenue was not calculated. |
| IFTA | NOT TESTED | 0 | No quarterly report or rate-table check. |
| IRP state miles | NOT TESTED | 0 | No report check. |
| Dashboard | INCOMPLETE | 1 snapshot | 100 total, 40 Available, 10 Dispatched, 50 Delivered at the observed checkpoint. Monthly revenue chart not checked against P&L. |
| Roles and security | NOT TESTED | 0 | No non-admin role checks. |
| PDF and export checks | FAIL, partial | 2 artifacts reviewed | The partial invoice PDF was readable but did not show Payments Received or Balance Due. January P&L CSV was exported and showed zero amounts. Other PDF types and spreadsheet-safety checks remain untested. |

## Checked January driver math

| Driver | Load | Expected | Actual | Difference | Result |
|---|---|---:|---:|---:|---|
| C1, company W-2, $0.60 per mile | C1-01-02 | 572 x $0.60 = $343.20 driver pay | $343.20 | $0.00 | PASS |

No W-2 tax amount was checked. The user requires the owner-driver to remain Company, 1099, 100% pay until `rules/owner-driver` is merged; OD must be retested after that merge.

## Confirmed bug log

| # | Date | Login | Page | Load / invoice / settlement no. | Steps | Expected | Actual | Screenshot / evidence |
|---:|---|---|---|---|---|---|---|---|
| 1 | 2026-12-08 | admin@test.local | Import / Edit Load | C1-01-02 | Import the January normal-load CSV, then open the delivered row in Edit before correction. | Imported row retains CSV FSC $143, Broker B1, and factoring selection; total is $1,811 and D1 commission is $181.10. | Edit showed FSC unchecked, total $1,668, no broker, and factoring unchecked. D1 preview was $166.80. Corrected through Edit with reason; saved form showed FSC $143, total $1,811, Broker B1, factoring selected, D1 $181.10, and factor fee $45.28. | Saved invoice evidence: `2026-01-C1-01-02-invoice-list.png`; field-level values were verified in the app's saved-state Edit snapshot. Synthetic PDFs are retained. |
| 2 | 2026-12-08 | admin@test.local | Invoices, Invoice List | INV-2026-1001 | Record $40 and $60 partial payments. | Total invoices remains $1,811; paid is $40 then $100, with balances $1,771 then $1,711. | Payment history and balances were correct in the Record Payment dialog. Invoice List Total showed $1,851 after $40 and $1,911 after $100, adding receipts to the invoice total. After full payment, Total returned to $1,811. The partial-stage values were captured in accessibility snapshots but no separate screenshot was saved at that moment. | Partial-stage screenshot not saved; invoice PDF and final invoice-list screenshot are retained. |
| 3 | 2026-12-08 | admin@test.local | Invoice PDF | INV-2026-1001 | Download the PDF after $40 and $60 payments. | PDF shows Payments Received $100 and Balance Due $1,711. | PDF showed Amount Due $1,811 and Total Due $1,811, with no payment received or remaining-balance line. | `2026-01-INV-2026-1001-partial.pdf` |
| 4 | 2026-12-08 | admin@test.local | Reports, Profit & Loss | January 2026 | Generate 2026-01-01 through 2026-01-31 and export spreadsheet. | January revenue includes delivered loads dated in January, including C1-01-02 at $1,811. | Report and CSV both showed $0 income, $0 expenses, and $0 profit. The CSV showed Factoring Coverage % as 100 despite zero revenue. | `2026-01-profit-loss-zero.png`; `2026-01-profit-loss.csv` |

## Artifacts present

- `qa-import-files/2026-01-normal-loads.csv`
- `QA-EVIDENCE/L10/L10-Synthetic-BOL.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-POD.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-Rate-Confirmation-C1-01-09.pdf`
- `QA-EVIDENCE/L10/L10-Synthetic-Rate-Confirmation-Generic.pdf`
- `QA-EVIDENCE/L10/2026-01-C1-01-02-invoice-list.png`
- `QA-EVIDENCE/L10/2026-01-C1-01-02-invoice-paid.png`
- `QA-EVIDENCE/L10/2026-01-all-loads-100-count.png`
- `QA-EVIDENCE/L10/2026-01-INV-2026-1001-partial.pdf`
- `QA-EVIDENCE/L10/2026-01-profit-loss-zero.png`
- `QA-EVIDENCE/L10/2026-01-profit-loss.csv`
- `emulator-data/` contains the latest in-progress January checkpoint export.

## Not tested or incomplete

- February through December 2026 and the full 1,200-load year.
- January completion for all loads, including required delivery/invoice/payment states.
- Special-load math across all drivers, including detention, layover, both lumper payment types, multi-stop, TONU, cancellations, driver changes, and empty moves.
- W-2 taxes, 1099 no-tax behavior, owner-operator deductions, and owner-driver post-merge behavior.
- Generate Settlement flows, duplicate-week behavior, processed-settlement immutability, settlement PDF, and dispatcher settlements.
- A/R aging, overdue and part-paid overdue states, factoring funding and partial funding, funded-as-paid behavior, and paid-invoice deletion protection beyond the action-menu check.
- Monthly/quarterly P&L reconciliation, IFTA rates and calculations, IRP state miles, dashboard chart reconciliation, and exports beyond the January P&L CSV.
- Role/security checks for dispatcher, accountant, driver, viewer, and other-admin.
- Invoice, settlement, and other PDF print layout checks; phone-width entry; empty-form validation; import re-import duplicate handling; formula-safe exports; full 1,200-load page performance.
- Monthly commits/pushes and final clean emulator shutdown/export.
