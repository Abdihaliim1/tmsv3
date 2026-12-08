# Big features report

Branch: rules/big-features
Base: rules/t6t at 96a26bf

## Feature 1: Month close

Commit 25245c8

Added:
- closedMonths on CompanyProfile, keyed YYYY-MM with closedAt, closedBy and note.
- monthClose service with local date month keys, display name and the message "January 2026 is closed. An admin must reopen it first."
- Context guards for add and update load, update load status, delete load, add/update/delete expense, add/update/delete invoice, add/update/delete settlement.
- SettingsMore admin section Closed months with month and note, Close month, and Reopen with a required reason. Close uses auditCreate and Reopen uses auditUpdate.
- CompanyContext exposes useOptionalCompany so TMSProvider tests still work without CompanyProvider.

Undo check: making isMonthClosed always false failed 1 month close test.

Open for Feature 1:
- Reports and IFTA do not show the Closed badge yet.
- Customer payments are still allowed through recordInvoicePayment, which is intended.
- Notes and documents are not blocked by the guard.
- A matching Firestore rule would need to read the company profile closedMonths map and reject write timestamps or business dates in closed months, while allowing invoice payments and audit entries. Example intent: allow write only if the target month is not in closedMonths, unless the update only adds notes/documents or is a payment, and allow reopen only for admin.

## Feature 2: Profit per load and per mile

Commit f67cbbd

Added:
- calculateLoadProfit in loadProfit.ts with revenue, driver pay via driverLoadPay, dispatcher commission, actual factoring fee, company lumper, optional fuel estimate, loaded plus empty miles, profit, rate per mile and profit per mile.
- TONU revenue uses TONU fee plus detention and layover.
- O/O profit excludes company lumper as the company share.
- Loads table Profit and RPM columns, hidden for driver and viewer.
- Test proves P&L net equals sum of load profits minus non-load operating expenses on a two load fixture.

Undo check: replacing profit with revenue failed 3 load profit tests.

Open for Feature 2:
- Dashboard Best and worst card for top and bottom lanes, brokers and drivers is not built.
- Fuel estimate uses miles, fleet MPG and that month's fuel expense price when provided. The Loads table does not pass fuel expenses or fleet MPG yet, so the column shows profit without fuel.
- Empty move share is supported by context but the Loads page does not pass it yet.

## Feature 3: Search everywhere

Commit d67a9c5

Added:
- searchEverything service for load number, PO, BOL, invoice number, settlement number, employee names, truck and trailer numbers, brokers and customers. Case and spaces are ignored. Results cap at 20.
- Role filter for driver and viewer.
- GlobalSearch palette with Cmd+K and Ctrl+K, Escape, Arrow keys and Enter, grouped labels and linked input label.
- Header search icon.
- Choosing a Load stores openLoadId and the Loads page opens its View modal.

Undo check: capping results at 5 failed the search cap test.

Open for Feature 3:
- Result grouping is by a Type label in each row, not separate section headings.
- Browser history integration uses page navigation but does not push a record level history entry. Back returns to the previous page, not directly to the pre search view.
- Header icon coverage exists, but no screenshot was captured.

## Fresh clone counts

At d67a9c5 from GitHub rules/big-features:
- npx vitest run: 562 passed, 2 old failures
- npx tsc --noEmit: 16 errors
- npm run build: passed
- npm run test:rules: 13 of 13 passed

## Live check and screenshots

Not completed. No screenshots were captured in QA-EVIDENCE/BigFeatures. The work above is covered by unit tests and a fresh clone run. A browser pass is still required.

## Suggested database rules

- closedMonths: only admin may add or remove a month. Writes to loads, invoices, expenses and settlements must check the business date month against closedMonths.
- Payments: allow create on invoice payments even when the invoice month is closed.
- Audit entries: allow create for month close and reopen by admin only.
- No rules were changed in this branch.

## Open items

- Missing Closed badges on Reports and P&L and IFTA.
- Missing Dashboard best and worst card.
- Missing live screenshots for all three features.
- Search result grouping and record level history are partial.
