# READY REPORT: branch rules/t6t

Base: origin/rules/t6s at f6c96e5. 33 fixes, one commit each. Nothing deployed, nothing merged, no pull request. The real project somtms-fec81 was never touched. All testing used the local emulators (demo-tms-test, demo-tmsv3-rules).

**Firestore rules: NOT changed.** No rules test found a hole.

## Fresh clone counts (clone of origin/rules/t6t at fd60c0b, then npm ci)

| Check | Result | Baseline |
|---|---|---|
| npx vitest run | 474 pass, 2 fail (117 files) | 419 pass, 2 fail |
| npx tsc --noEmit | 16 errors | 20 errors |
| npm run build | passes | passes |
| npm run test:rules | 13/13 pass | 13/13 |

The 2 failures are the same old ones (alertsService getAlertCounts, logger scoped async measure). Their expected values were not changed. tsc went from 20 to 16 because of T6t-2, 3 and 4.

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
| 11 | Phone width, keyboard, field errors | PARTIAL | 28, 29 |
| 12 | 500+ loads, failed save, console errors | PASS after fix | 23 |

Notes:
- Area 11: phone width and keyboard pass. Field errors are still only the browser's default messages, and dialog inputs have no linked labels. That is left open; it was not a bug fix.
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

Evidence screenshots and PDFs are in QA-EVIDENCE/T6t/.

## Not tested, and why

- Real Firebase project, real email, real factoring portal: not allowed, emulators only.
- Storage upload limits on a real bucket: emulator only.
- Real phones: only phone-width emulation in headless Chromium.
- Screen readers: not available here.
- Printing on paper: checked by PDF output and print preview only.

## Owner answers after the first report

- Older loads without a total: the system is new, so none exist. New loads checked: Add Load, import, trips and copy all store a total, and T6t-30 adds a save-time safety net.
- Broker-paid lumper raises the factoring fee base: confirmed correct, no change.
- TONU revenue: T6t-32 adds the per-driver option (company default for new drivers) and T6t-33 counts TONU in the P&L.
- TONU paid twice with stored pay: fixed in T6t-31.

How the TONU option works:
- Drivers > Edit > Payment Configuration has a box, "Driver gets TONU fee". It is on unless you turn it off. Existing drivers stay on, which is the old rule.
- With the box off, the company keeps the TONU fee. On a TONU load the driver gets only detention and layover.
- Settings > Document Settings has "New drivers get the TONU fee". It sets the starting value of that box on a new driver. Changing it does not change existing drivers.
- Evidence: QA-EVIDENCE/T6t/tonu-driver-setting.png and tonu-company-default.png. The box was saved off, reloaded, and turned back on in the live app.

## Open risks (owner decisions, not fixed)

New from this pass:
- A TONU load keeps its booked rate. Its total, and so its invoice, is linehaul plus TONU fee. Example: rate $2,000 with a $250 TONU fee bills $2,250. Today, set the rate to $0 (or to the TONU fee with no separate fee) when a load becomes TONU. Recommended: bill a TONU load only the TONU fee plus detention and layover. This needs your decision because it changes invoices.
- An accountant cannot mark a load TONU when it has stored driver pay. The database rules refuse the pay fields for that role. Admins and dispatchers can.

Earlier list (1 to 4 are answered above):

Money:
1. Answered: no old loads. New loads always store a total (T6t-30).
2. Answered: broker-paid lumper raising the factoring fee base is correct.
3. Fixed: TONU loads count in the P&L (T6t-33).
4. Fixed: TONU fee paid once (T6t-31).
5. Settlement line snapshots for flat or percentage TONU saved before T6t-9 may show doubled line pay.
6. O/O truck insurance expense is not reduced by the O/O weekly insurance deduction.
7. Settlement list Deductions column does not include W-2 tax.
8. Invoice PDF Amount Due always shows the full amount, even after partial payments.
9. AR auto-overdue sets status overdue on partly paid invoices.
10. isPaidByFactor and the old paymentReceived flag can disagree.

Miles and IFTA:
11. An O/O driver in a company truck counts in company IFTA. The seed has no O/O-owned trucks to test this.
12. One IFTA rate table with no quarter.
13. IRP files In Transit loads by delivery date.
14. Multi-stop loads give no miles to middle states.

Workflow:
15. Changing the driver keeps the old truck.
16. Delivered to Cancelled is allowed.
17. A settlement number is reused after a pending settlement is deleted.
18. A paid invoice menu still shows Delete (deleting is blocked).
19. Trips page shows Add, Edit and Delete to drivers, viewers and accountants. The rules refuse the writes.
20. Trips.tsx deleteTrip has no catch.
21. Some failures now show both a toast and an alert.

Known items you said not to fix now: saved settlement dates are load dates; a user's role is one value across companies; rules still let company members read loads, and the rules fix is not deployed.

Dead code: invoiceGenerator.ts and settlementCalculator.ts are used only by tests. FactoringCompanies.tsx is not routed.

## Go-live steps for the owner (I did none of these)

1. Review the branch: compare rules/t6t with main on GitHub and read the 29 commits.
2. Run the checks on your machine: `npm ci`, `npx vitest run`, `npx tsc --noEmit`, `npm run build`, `npm run test:rules`.
3. Merge rules/t6t into main yourself.
4. Deploy the Firestore rules: `firebase deploy --only firestore:rules --project somtms-fec81`
5. Build and deploy hosting: `npm run build`, then `firebase deploy --only hosting --project somtms-fec81`
6. Log in as admin and as a viewer and check Loads, Invoices, Settlements and Reports.
