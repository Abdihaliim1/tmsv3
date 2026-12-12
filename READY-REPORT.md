# READY REPORT: branch rules/t6t

Base: origin/rules/t6s at f6c96e5. 114 fixes and features, one commit each, plus a CI workflow. The owner driver branch (rules/owner-driver) and the big features branch (rules/big-features: month close, profit per load, search) are merged in. Nothing deployed, nothing merged, no pull request. The real project somtms-fec81 was never touched. All testing used the local emulators (demo-tms-test, demo-tmsv3-rules).

**FIRESTORE RULES CHANGED (T6t-83 d322a2f, T6t-86 5e2f0e8, T6t-100 067fdfd). Rules tests proved three holes, and the owner asked for one new permission:**
1. A dispatcher could move a Delivered load to Cancelled by writing to the database directly (the app blocked it, the database did not).
2. A closed month was locked only in the app; direct writes could still create, change or delete loads and expenses in it.
3. An accountant could write any status (Available straight to Paid, In transit to Delivered, Dispatched to Cancelled) and payment fields on a load never delivered.

T6t-100 (owner request, not a hole): dispatchers may read driver settlements, read only, unless an admin turns off Settings > "Dispatchers can see driver pay" (on by default). tests/rules/t6tDispatcherPay.rules.test.ts, 4 tests, 2 fail on the older rules.

The new rules close all three holes. tests/rules/t6t.rules.test.ts (11 tests, 6 fail on the old rules) and tests/rules/t6tAccountant.rules.test.ts (7 tests, 3 fail on the old rules). The accountant may now only: invoice (Delivered, BOL, Completed, TONU to Invoiced), record payment (Invoiced, Completed to Paid), undo an invoice (Invoiced or Paid back to Delivered), and close a delivered load (BOL, Completed). If your accountant also marks loads delivered or dispatched, tell me and I will add those moves. These rules reach the real system only when you deploy them yourself (step 4 below).

## Counts now (rules/t6t at 8340514)

| Check | Result | At the start |
|---|---|---|
| npx vitest run | 745 pass, 0 fail | 419 pass, 2 fail |
| npx tsc --noEmit | 0 errors | 20 errors |
| npm run build | passes | passes |
| npm run test:rules | 38/38 pass | 13/13 |

The 2 old failures are fixed in the code (T6t-79, T6t-80), not by changing their expected values. The same four checks now run on GitHub for every pull request (.github/workflows/checks.yml; emulators only, no secrets, no deploy).

## Results per area

| # | Area | Result | Fixes |
|---|---|---|---|
| 0 | T6s re-checks | PASS | |
| 1 | Mark All Pending Funded, mixed set | PASS | |
| 2 | Invoice totals, remit-to, partial payments, AR aging | PASS after fixes | 5, 6, 8, 26 |
| 3 | Roles, viewer blocked from Reports by URL, other-admin isolation | PASS after fix | 7 |
| 4 | Dispatch | PASS after fixes | 2, 3, 12, 13, 29 |
| 5 | Mileage: trip vs load vs IRP vs IFTA | PASS after fixes | 15, 16, 18, 20 |
| 6 | Settlements, all driver types, PDF | PASS after fixes | 9, 22 |
| 7 | P&L, month end and quarter | PASS after fixes | 4, 10, 11, 24 |
| 8 | IFTA | PASS after fixes | 17, 19, 20, 21 |
| 9 | Security: CSV injection, SSN mask, concurrent edits, delete guard, cross company | PASS | |
| 10 | Import and export | PASS after fixes | 25, 26, 27 |
| 11 | Phone width, keyboard, field errors | PASS after fixes | 28, 29, 50 |
| 12 | 500+ loads, failed save, console errors | PASS after fix | 23 |

Notes:
- Area 11: phone width and keyboard pass. Field errors and linked labels in the main dialogs are now done (T6t-50).
- Area 12: 600 loads gave about 330 ms per page. No console errors on the main pages.

**In-progress trip miles not in IRP (area 5): this is by design, not a bug.** A trip creates its loads as Dispatched. IRP counts only revenue statuses (In Transit, Delivered and later). The miles show up once the load is In Transit. Empty moves count right away.

## Fixes and undo checks

Every fix has a new test. For each, I reverted the source change, saw the new test fail, restored the change and saw it pass.

| Fix | Commit | What | Undo check |
|---|---|---|---|
| T6t-1 | bb5f3c8 | Test time zone pinned in vitest config | Under TZ=UTC: 8 failures without it, 2 (old) with it |
| T6t-2 | 791c499 | Trip View with planned loads crashed (missing icon import) | Trips.t6t test fails with ReferenceError |
| T6t-3 | 17d5904 | Trip quick-add driver saves licenseExpiry | Trips.t6t test fails |
| T6t-4 | 15f9d2b | P&L header prints company street address | ProfitLoss.t6t fails |
| T6t-5 | a7a305c | Second AR payment erased the first | $40 then $60 test: only [60] without fix |
| T6t-6 | da8949b | AR invoice PDF shows factor remit-to | AccountReceivables.t6t fails |
| T6t-7 | 30a0c04 | Invoice Hold, Record Payment, Delete follow role | Invoices.t6t: viewer sees buttons without fix |
| T6t-8 | 97b306c | Partly funded factored invoice balance | services t6t test fails |
| T6t-9 | 85f11ff | Per-mile TONU preview and settle (was $600, now $300, no 0-mile alert) | Settlements.t6t fails |
| T6t-10 | 773ef56 | P&L accrues detention and layover on unsettled per-mile and flat loads | services t6t test fails |
| T6t-11 | 9847742 | P&L shows broker-paid lumper line | ProfitLossLumper.t6t fails |
| T6t-12 | c7d2141 | Loads date tabs use local dates | Old UTC parse in helper: test fails |
| T6t-13 | db070fc | Driver assignment pickup date local | DriverAssignmentModal.t6t fails |
| T6t-14 | 9ba623b | AR factoring trend month local | AccountReceivablesTrend.t6t fails |
| T6t-15 | 2d19ce2 | Cancelled empty moves leave state miles | services t6t test fails |
| T6t-16 | 6151d2a | Editing load miles or route updates state miles | loadStateMiles.t6t fails |
| T6t-17 | 440a897 | IFTA rate CSV import threw | IFTARatesSettings.t6t fails |
| T6t-18 | 7e986b3 | Empty move needs From and To states | Trips.t6t fails |
| T6t-19 | 6b45ddc | IFTA panel updates when trips change | IFTAReportPanel.t6t fails |
| T6t-20 | 849b693 | IFTA shows real miles of loads with no state split | IFTAReportPanel.t6t fails |
| T6t-21 | 9f90699 | Printing hides sidebar and header | PrintLayout.t6t fails |
| T6t-22 | 603d799 | Settlement PDF headers fit, summary adds to net | settlementPdf.t6t fails |
| T6t-23 | c4ca262 | Failed saves show a message | notify.t6t fails |
| T6t-24 | 3e68eef | P&L spreadsheet exports a loss as a number | ProfitLossCsv.t6t fails |
| T6t-25 | b416d90 | Import result with skipped rows stays open, CSV has all rows | services t6t test fails |
| T6t-26 | d193c9c | AR Export button works | AccountReceivablesExport.t6t fails |
| T6t-27 | 1a7a821 | Load import reads FSC and sets the total | FSC alias removed: round-trip test fails |
| T6t-28 | 1667771 | Load, Expense, Generate Settlement dialogs: Escape, Tab trap, focus | Hook emptied: DialogKeys.t6t fails 2/2 |
| T6t-29 | 4686159 | Untouched new load no longer asks "Discard unsaved changes?" | AddLoadModalClean.t6t fails 1/2 |
| T6t-30 | 9c36d77 | Every saved load carries a grand total (new load without one, or a money edit without one) | TMSContext change removed: loadGrandTotal fails 2/2 |
| T6t-31 | d7cbcff | TONU fee paid once, also with stored pay; a load that becomes TONU re-stores pay as the fee; invoiced TONU stays TONU | tonuOnce fails 4/5, tonuStatus fails |
| T6t-32 | 929c736 | "Driver gets TONU fee" per driver, plus company default for new drivers | tonuOption fails 3/3 |
| T6t-33 | e3e0a2d | TONU loads count in P&L and dashboard revenue (not in miles reports) | tonuPnl and ProfitLossTonu fail 4/4 |
| T6t-34 | 602289a | Invoice PDF shows Payments Received and Balance Due after partial payments | invoicePdfBalance fails |
| T6t-35 | 056b3f5 | O/O loads and O/O fuel stay out of company IFTA, in any truck | iftaOO and IFTAReportPanel.t6t fail |
| T6t-36 | 0a63e66 | O/O insurance taken in settlements lowers the P&L insurance cost | ooInsurancePnl fails |
| T6t-37 | 71eb835 | Part-paid past-due invoice shows "OVERDUE, PART PAID"; badges and filter use the real status | invoiceStatusPartial fails |
| T6t-38 | c0f24ea | "Paid by factor" uses the same funded test as the balance | paidByFactor fails |
| T6t-39 | 8a6c9ef | Settlement numbers are never reused after a delete | settlementNumber fails |
| T6t-40 | ef311e1 | Settlements list Deductions shows W-2 tax withheld and lumper added | SettlementsList fails |
| T6t-41 | 9d9805d | Changing a load's driver brings that driver's truck and pay | driverChange fails |
| T6t-42 | efaef93 | Invoice Delete hidden on paid invoices and for roles that cannot delete | InvoiceDeleteMenu fails |
| T6t-43 | 787add6 | Trips Add, Edit and Delete follow role; a failed trip delete is caught | TripsRoles fails |
| T6t-44 | 5e03330 | A failed save shows one message, not a toast and an alert | OneMessage fails 2/3 and 1/3 |
| T6t-45 | db5e523 | TONU load bills only TONU fee + detention + layover; Edit Load keeps the saved TONU fee | tonuBill fails 6/6, AddLoadModalTonu fails 1/2 |
| T6t-46 | 5414c39 | Only an admin can move Delivered to Cancelled | cancelDelivered fails 1/2 and 1/3 |
| T6t-47 | 702c67a | Multi-stop loads give miles to every stop state | multiStopTrip fails 1/1, multiStopMiles fails 2/3 |
| T6t-48 | 6435741 | IRP files In Transit loads by pickup date | IrpInTransit fails 1/1 |
| T6t-49 | 45e0f87 | Separate IFTA rate table for each quarter | IFTAQuarterRates fails 1/2 (panel) and 1/2 (settings) |
| T6t-50 | d333e11 | Load, Expense and Generate Settlement dialogs: field errors in the dialog, labels linked to inputs | DialogFieldErrors fails 2/2, GenerateSettlementError fails 1/1 |
| T6t-51 | 4000faf | Renaming a load number no longer fails (L10 tester) | uniqueKeyRename fails with the tester's Firestore error |
| T6t-52 | a6422f3 | Re-importing the same loads reports skipped duplicates, not Failed (L10 tester) | importDuplicates fails 2/3 |
| T6t-53 | 08c4faf | Imported load keeps its FSC in Edit, and links its broker (L10 tester) | AddLoadModalImportedFsc 1/1, importLoadFields 2/2 |
| T6t-54 | 6fd7a7f | Factored invoice payments lower the balance and PDF; invoice list Total stays the invoice sum (L10 tester) | invoiceListTotal 2/2 with the tester's numbers, invoicePdfFactoredPartial 1/1 |
| T6t-55 | 7007920 | Uploading a document in Edit Load keeps the dialog and unsaved edits (L10 tester) | AddLoadModalUpload 1/1 |
| T6t-56 | 1775196 | IRP and IFTA state rows add up to the total shown (L10 tester) | StateMilesRounding 1/1 |
| T6t-57 | 4abfad3 | Browser Back works between pages and reports; Back to Reports bar stays on screen | ReportsBack 1/2 |
| merge | (merge) | rules/owner-driver merged (owner driver: no W-2 tax, optional dispatch fee) | its own tests |
| T6t-58 | 7ad80d8 | Owner driver option only for company drivers | ownerDriver.t6t 1/1 |
| T6t-59 | 2018bfa | Customer invoice no longer shows the factoring fee | invoicePdfNoFee 1/1 |
| T6t-60 | 0331b45 | Warn before saving a load with a PO / broker reference already used for the same broker | AddLoadModalDuplicateRef 1/2 |
| T6t-61 | b8fe3fd | Leaving a page with an unsaved load asks first (menu, Back, reload) | UnsavedGuard 2/2 |
| T6t-62 | d819fa2 | Page filters remembered per browser tab | RememberFilters 1/1 |
| merge | (merge) | rules/big-features merged (month close, profit per load, search everywhere) | its own tests |
| T6t-63 | 3f527a6 | Month close locks only the month's numbers; funding, billing, payments and settlement links still work; one message | monthCloseScope 1/1 |
| T6t-64 | a12a097 | Loads RPM is rate per mile (was profit per mile); profit includes a fuel estimate for company loads only | LoadsProfitColumns, loadProfitFix 2/4 |
| T6t-65 | 2aff28c | Dashboard card: best and worst lanes, brokers and drivers by profit per mile | BestWorstCard 1/1 |
| T6t-66 | 1e660ee | Search: headings per type, brokers and customers found, role limits fixed (drivers found none of their loads) | GlobalSearchGroups 2/2 |
| T6t-67 | 15eab4e, 5b3e1af | Closed badge on monthly, quarterly and P&L reports (first version broke 12 report tests; fixed in the next commit) | ClosedBadge 1/2 |
| T6t-68 | 371cef1 | Cancelled loads show no profit; their miles leave fleet MPG (found live) | LoadsProfitColumns 2/2 |
| T6t-69 | e3705c2 | P&L redesigned: quick periods, comparison with previous period, cost chart; Print button works | ProfitLossPremium 1/2 |
| T6t-70 | e621fed | All reports: quick periods and Print, settlement totals, IFTA filing status, find and pin reports | ReportsPremium 3/3, IFTAStatus 3/3 |
| T6t-71 | 1102711 | Math audit: dispatcher commission now follows load edits (rate change kept the old commission) | mathAudit + commissionEdit 8/51 |
| T6t-72 | 7afcb6e | Reports agree with P&L: Company Overview averages, Unit Revenue, Customer, Unit Operating Income | ReportsAgree, ReportsAgreeTonu 3/6, unitOperatingTonu 1/1 |
| T6t-73 | 9925f20 | Unit Miles and MPG use the IRP date rule; Dispatcher Management and Fleet use P&L revenue | ReportsAgreeMiles 2/2, FleetRevenue 1/1 |
| T6t-74 | bb604ee | Layover is not commissionable, like detention (owner decision) | mathAudit 1/51 |
| T6t-75 | 933f130 | "We factor every load" setting (on by default) for the estimated factoring fee (owner decision) | mathAudit 1/53, FactorAllLoadsSetting 1/2 |
| T6t-76 | 3bbb1ea | P&L spreadsheet amounts are whole cents (L10 bug 10) | ProfitLossCsvCents 1/1 |
| T6t-77 | 298e5bc | Stored driver pay and commission follow the load (driver set, money edits, TONU by status); lifecycle integration test | steps 2, 3, 8 of loadLifecycle.integration |
| T6t-78 | 60aaae0 | Profit per load agrees with the P&L (lumper paid back to an O/O, estimated factoring); O/O lifecycle integration test | step 7 of loadLifecycleOO.integration |
| T6t-79 | 2da825b | Alert total counts every open alert; badges use the new actionable count (old failing test) | alertsService old test now passes |
| T6t-80 | 68aa33b | Scoped logger timing messages keep their [Scope] tag (old failing test) | logger old test now passes |
| T6t-81 | 6aa80d1 | Zero TypeScript errors (was 16) | TypeFixes.t6t |
| T6t-82 | 0f61194 | A failed save shows one message with the real reason | saveFailOneMessage.t6t |
| T6t-83 | d322a2f | RULES CHANGED: admin-only Delivered to Cancelled and closed month lock in the database | t6t.rules.test.ts, 6 of 11 fail on old rules |
| T6t-84 | 18e0b5c | A save refused by the database shows a plain sentence, not raw rules text (found in the browser) | saveFailPermission.t6t |
| T6t-85 | 72f8ef3 | Delivered load change log skips blank fields (found in the browser) | adjustmentLogBlanks.t6t |
| T6t-86 | 5e2f0e8 | RULES CHANGED: accountant status and payment writes follow the billing steps (review finding) | t6tAccountant.rules, 3 of 7 fail on old rules |
| T6t-87 | 012ee55 | Accountant status list shows only billing moves, same as the rules | accountantStatus.t6t |
| T6t-88 | 454987d | A new load is factored only when "We factor every load" is on (review finding) | AddLoadModalFactorDefault.t6t |
| T6t-89 | b10ada1 | Settlement check uses the same net formula as the calculation: taxes, lumper, owner dispatch fee (review finding) | settlementValidateFull.t6t |
| T6t-90 | 1e06fb7 | Build no longer puts GEMINI_API_KEY into browser code (review finding) | viteConfigNoSecrets.t6t |
| T6t-91 | a0c220d | Seed script refuses a non-local Auth host (review finding) | seedLocalOnly.t6t |
| T6t-92 | 5d71ed7 | firebase-tools is a dev dependency, so test:rules works after npm ci (Java still needed) | rulesToolingInstalled.t6t |
| T6t-93 | 749bb13 | A trip is Completed only when its loads are delivered; otherwise Late: not delivered (owner found) | TripsStatusFromLoads.t6t |
| T6t-94 | b03ea86 | Loads list tags past-dated undelivered loads Late: not delivered | LoadsLateTag.t6t |
| T6t-95 | 54ffc36 | IFTA: an empty quarter says No miles, not Ready to file | IFTAEmptyQuarter.t6t |
| T6t-96 | 2406669 | Trip list revenue matches its loads (L10 hunt bug 1) | TripsRevenueFromLoads.t6t |
| T6t-97 | 2dbcb6c | Dispatcher no longer sees invoice create buttons (L10 hunt bug 3; database already refused) | InvoicesCreateRole.t6t |
| T6t-98 | 04afaf6 | Load and planner buttons follow the database rules per role (L10 hunt bug 4; database already refused) | LoadsRoleButtons.t6t |
| T6t-99 | 8c84fcd | OWNER RULE CHANGED: revenue counts from Delivered, not In transit (IRP, unit miles and MPG still count In transit miles). 3 old tests changed to the new rule: ownerRulesT1, t5p, ReportsAgreeMiles | revenueFromDelivered.t6t + the 3 changed tests |
| T6t-100 | 067fdfd | RULES CHANGED (owner request): dispatchers can see driver pay; admin switch in Settings | t6tDispatcherPay.rules, dispatcherSettlements.t6t |
| T6t-101 | a743c5c | W-2 tax total is exactly 17.15% of gross, rounded once (ST-2026-1042 now 117.41) | w2TaxExact.t6t |
| T6t-102 | 989103b | Dashboard: "Invoiced / Paid / Completed" label; each status line opens Loads filtered to it | DashboardStatusLinks.t6t |
| T6t-103 | 7092db4 | Load Planner: Show dispatched switch; empty list explains dispatched loads | LoadPlannerShowDispatched.t6t |
| T6t-104 | 8b762fe | OWNER RULE: TONU only from Dispatched. Old tests changed to the new rule: tonuBill, tonuStatus (start from Dispatched), accountantStatus | tonuOnlyDispatched.t6t |
| T6t-105 | e78a7c8, aa3f63d | Load history records the real role of whoever dispatched | dispatchHistoryRole.t6t |
| T6t-106 | 00307ae | Trips say Own truck or Brokered out | TripsTypeLabel.t6t |
| T6t-107 | b2420f8 | Trip view shows commission, factoring and profit (OD-01-09: -$118.75) | TripsProfit.t6t |
| T6t-108 | c3114a9 | Warn before dispatching a load whose delivery date has passed | DispatchPastWarning.t6t |
| T6t-109 | 81076a8 | Dashboard alert for late loads (Dispatched or In transit past delivery) | lateLoadAlert.t6t, CompactAlertsLateFirst.t6t |
| T6t-110 | 4a2b982 | Trip label: Company truck or Owner operator truck | tripTypeLabelOO.t6t |
| T6t-111 | a56e975 | Fuel estimate skipped when fuel data is impossible (was $17,644 on one load) | fuelEstimateSane.t6t |
| T6t-112 | 48a06fb | Trips label undelivered money Booked revenue and Expected profit | TripsBookedRevenue.t6t |
| T6t-113 | 906747f | RULES CHANGED (owner request): drivers report fuel stops; approval on Expenses; IFTA counts approved driver reports and never rejected fuel | t6tDriverFuel.rules, DriverFuelReport, ExpensesDriverApprove, IFTADriverFuel |
| T6t-114 | 8340514 | Fuel card statement import (CSV) with preview, skipped-line reasons and no duplicates | fuelCardImport, ExpensesFuelImport |

Evidence screenshots and PDFs are in QA-EVIDENCE/T6t/. New: add-load-field-errors.png (live app, empty Create Load).

T6t-50 is one commit for both field errors and linked labels, because the error messages read the linked label text.

Fresh clone of rules/t6t at 933f130: vitest 648 pass, 2 old fail (176 files); tsc 16; build passes; test:rules 13/13. Live checks of month close, profit columns, best and worst card and search: QA-EVIDENCE/BigFeatures/.

## Math audit (T6t-71 to T6t-73)

`src/services/__tests__/mathAudit.t6t.test.ts` builds one month with every driver pay type, two dispatchers, TONU, an owner operator, the owner driver, broker and company lumper, cancelled and month-edge loads, factoring and expenses. It runs 50 checks against hand arithmetic written in the test. Separate tests render the P&L, Tax, Company Overview, Unit Revenue, Customer, Unit Operating Income, Unit Miles, Dispatcher Management and Fleet profit for the same month and check that they agree.

Owner decisions, now built:
- Layover is left out of the dispatcher percentage base, like detention (T6t-74). Loads already saved keep their stored commission until their money is edited.
- Settings > "We factor every load" (on by default): on, reports estimate the factoring fee on loads not factored yet; off, a load costs a fee only when it is actually factored (T6t-75).

## System integration tests (T6t-77, T6t-78)

Two stories run through the real TMSContext functions the screens use (database replaced by a stand-in that records writes):
- Company driver (`loadLifecycle.integration.t6t.test.tsx`, 15 steps): booking, driver and truck, dispatch, detention added, delivered, invoiced to the factor, funded, a load cancelled after dispatch, a TONU load, approved expenses, driver and dispatcher settlements as the Generate button makes them, no double settling, processed then paid, a late rate edit, then P&L, load profit and IFTA.
- Owner operator (`loadLifecycleOO.integration.t6t.test.tsx`, 7 steps): lumper paid at the dock, company-paid fuel taken back, invoice paid in two parts, O/O settlement with insurance once a week, a second load added to the pending settlement, P&L and profit per load.

Not covered by these two (covered elsewhere): database rules for each role (t6t.rules.test.ts and the browser role checks below), multi-stop trips from the Load Planner (T6t-47 test), month close (T6t-63 test).

## Each role in a real browser (emulators, real database rules)

Headless Chromium against the dev server and the Firestore emulator with seed:test data. Every result below was read back from the database, not only from the screen.

| Role | What was done | Result |
|---|---|---|
| Admin | Full menu, Reports, Generate Settlement | all open |
| Admin | Cancel delivered load T1012 | asks for a reason; saved as cancelled; reason in the change log |
| Dispatcher | Status list on delivered load T1003 | no Cancelled option |
| Dispatcher | Cancel in-transit load T1011 | saved as cancelled |
| Dispatcher | Reports | open; no Generate Settlement |
| Accountant | Change the rate of delivered load T1021 | refused by the database; rate unchanged; one message (now plain, T6t-84) |
| Accountant | Status list on an in-transit load (checked by unit test after T6t-87, not in the browser) | only In transit; dispatch steps are not the accountant's |
| Accountant | Generate a driver settlement for Walter Wage, week Nov 23 to 29 | ST-2026-1001 created as pending: gross $350.00, W-2 tax $60.03 (17.15%), net $289.97; load T1021 linked |
| Driver | Loads, Trips, Load Planner, Dispatch Board, Dashboard | sees only own loads (6), no Edit, no Reports or Invoices, no money, no other drivers |
| Viewer | Same pages | no Edit, no money, no driver names |

No console errors in any role. Two small issues found and fixed (T6t-84, T6t-85).

## L10 hunt report (qa/l10, 103b0a3)

Four findings. Bugs 1, 3 and 4 are fixed (T6t-96 to T6t-98). Bug 2 (INV-2026-1008 shown as paid by factoring) is not a bug: on the latest code the invoice shows Method: ACH with no factor; the row above it (INV-2026-1009) is the factored one. Hunt E (lifecycle) was not run by the tester and is still open.

## Year test fixes (branch rules/year-fixes, merged here)

From the full 2026 year test (QA-L10-YEAR-2026.md on qa/l10). DeepSeek did the first rounds; Claude reviewed, finished the gaps and checked Fix E in the browser.

| Fix | What | Proof |
|---|---|---|
| A | Owner operator company-paid expenses are taken back up to the settlement's end date with no lower limit, so the $50,599 of O2 and O4 fuel missed by Custom date range settlements is caught up; custom range uses the chosen dates | yearFixes.test (A) |
| B | Unit Operating Income subtracts O/O insurance recovered per truck (own column, in the new Export CSV) and matches the P&L | yearFixes.test (B), UnitOperatingNoteCsv.yearfix |
| C | TONU needs a fee on every path (Edit Load, status change, updateLoad); old TONU loads with no fee keep billing the rate with a warning | tonuFeeRequired.yearfix, yearFixes.test |
| D | Leased or financed trucks with a monthly payment need a start date; P&L and Unit Operating list trucks without one | yearFixes.test (D), UnitOperatingNoteCsv.yearfix |
| E | Owner operator net below $0 is saved as $0 paid and carried to the next settlement (insurance never skipped); Drivers report shows "Carried to next" and never counts it as paid | yearFixes.test (E), ReportsDriversCarry.yearfix; browser check: week 40 TONU $250 minus $276.92 insurance saved $0 with $26.92 carried, week 41 $1,760 minus $276.92 minus $26.92 = $1,456.16 |

## Fixes-check round (QA-L10-FIXES-CHECK.md on qa/l10)

| Fix | Commit | What |
|---|---|---|
| T6t-118 | 412f5a5, 924555c | Reopening a closed month is saved (the profile save merged maps and never removed a key) |
| T6t-119 | ad99002 | Edit Load has a TONU Fee field (year fix C required a fee with nowhere to enter it) |
| T6t-120 | 4caa473 | Unit Operating CSV writes negative amounts as numbers, not '-text |
| T6t-121 | 318b2de | Unit Operating units add up to the P&L to the cent (rounding of 5 cents or less goes to Unassigned) |
| T6t-122 | 6b1112d | Closing a month with no note is saved (undefined note made the save fail silently) |

Browser check on the emulator: close month, reload, closed; reopen, reload, open; TONU load T1008 fee $275 saved with total $275.

## Not tested, and why

- Real Firebase project, real email, real factoring portal: not allowed, emulators only.
- Storage upload limits on a real bucket: emulator only.
- Real phones: only phone-width emulation in headless Chromium.
- Screen readers: not available here.
- Printing on paper: checked by PDF output and print preview only.

## Owner answers

First round:
- Older loads without a total: the system is new, so none exist. Add Load, import, trips and copy all store a total, and T6t-30 adds a save-time safety net.
- Broker-paid lumper raises the factoring fee base: confirmed correct, no change.
- TONU revenue: T6t-32 adds the per-driver option (company default for new drivers) and T6t-33 counts TONU in the P&L.
- TONU paid twice with stored pay: fixed in T6t-31.

Second round (all done):
1. TONU invoice bills only the TONU fee plus detention and layover: T6t-45. Example: rate $2,000, FSC $150, TONU fee $250, detention $50 now bills $300. With no TONU fee entered, the rate is the TONU charge.
2. Delivered to Cancelled only by admins: T6t-46. Invoiced and paid loads already could not be cancelled.
3. Multi-stop miles split across all stop states: T6t-47. Each leg gets an equal share, half to each end state (TX, OK, KS on 900 miles gives 225, 450, 225). This is an estimate, not GPS miles; a split typed by hand is kept.
4. IRP files In Transit loads by pickup date: T6t-48.
5. Separate IFTA rate table per quarter: T6t-49. Settings > IFTA rates has Quarter and Year. Enter each quarter's rates; a quarter with no table shows INCOMPLETE instead of borrowing another quarter's rates.
6. Low priority: field errors and linked labels (T6t-50). Old TONU settlement snapshots: the system is new, so none exist, and processed or paid settlements are never changed.
7. The bug list: fixed in T6t-34 to T6t-44.

How the TONU option works:
- Drivers > Edit > Payment Configuration has a box, "Driver gets TONU fee". It is on unless you turn it off. Existing drivers stay on, which is the old rule.
- With the box off, the company keeps the TONU fee. On a TONU load the driver gets only detention and layover.
- Settings > Document Settings has "New drivers get the TONU fee". It sets the starting value of that box on a new driver.
- Evidence: QA-EVIDENCE/T6t/tonu-driver-setting.png and tonu-company-default.png.

## Open risks (not fixed)

- **Firestore rules are changed in this branch but not deployed.** Until you deploy them, the live database still has all three holes (T6t-83, T6t-86), dispatchers cannot see driver pay (T6t-100), and drivers cannot report fuel (T6t-113).
- An accountant cannot mark a load TONU when it has stored driver pay. The database rules refuse the pay fields for that role. Admins and dispatchers can.
- An IFTA rate table saved before T6t-49 is used only for its own quarter. Re-enter rates in Settings for other quarters.
- Generate Settlement stops with no message if the selected payee is not in the employee list (rare).

Known items you said not to fix now: saved settlement dates are load dates; a user's role is one value across companies; rules still let company members read loads.

Dead code: invoiceGenerator.ts and settlementCalculator.ts are used only by tests. FactoringCompanies.tsx is not routed.

## Go-live steps for the owner (I did none of these)

1. Review the branch: compare rules/t6t with main on GitHub and read the commits.
2. Check that the Checks run on the pull request is green (or run on your machine: `npm ci`, `npx vitest run`, `npx tsc --noEmit`, `npm run build`, `npm run test:rules`; rules tests need Java).
3. Merge rules/t6t into main yourself.
4. Deploy the Firestore rules: `firebase deploy --only firestore:rules --project somtms-fec81`
5. Build and deploy hosting: `npm run build`, then `firebase deploy --only hosting --project somtms-fec81`
6. Log in as admin and as a viewer and check Loads, Invoices, Settlements and Reports.
