# L10 full-year QA: 2026 emulator closeout

**Result: primary emulator run closed with exceptions; not a clean financial sign-off.** Cutoff: December 6 inclusive. Source: local `demo-tms-test`, code `d7511e6`, branch `qa/l10`. The interim report is preserved in commit `1794ccf`. No production access, deploy, delete, reset, seed, rules or application-code change. The emulator and Vite remained in background; a new local emulator backup was exported after month close without replacing the original. Financial figures are synthetic test data, not filing or remittance instructions.

## Findings, in priority order

1. **Unit net income is $48,707.15 below company P&L for Jan–Nov.** Compare the same months in Business Reports > Unit Operating Income and company P&L. Company net is $344,552.42, versus $295,845.27 summed over units (including Unassigned). Unit expenses exceed company operating costs by $48,707.16: the exact O/O insurance recovered. One cent of allocation rounding affects net. If the views are meant to reconcile, units need the recovery or a separately identified reconciliation line. The monthly evidence below isolates the difference; it is not a missing fuel import.
2. **Payroll exceptions:** 36 driver-eligible loads ($42,410.00, including 33 delivered January loads and three TONUs) and 42 dispatcher load lines ($5,400.00) were not covered by a paid settlement. O2 and O4 fuel not matched to paid recoveries totaled $50,599.37, and the $975 O3 towing charge was not recovered. W48 O4 used $100 rather than $276.92 insurance. Two pre-existing in-scope Chris One rows withheld $0.01 above the once-rounded target; no new cutoff W-2 row missed it. The ledger below identifies each affected payee and the age of the data. Paid settlements do not prove all earnings were settled. The Current Year driver report still shows nonzero unsettled pay for nine of ten drivers. Chris One alone shows 113 of 113 and $0.00 unsettled. Distinguish current-year results (including later dates), cutoff-only results, existing paid records, and app-rejected negative settlements. See the payroll reconciliation and [dashboard evidence](QA-EVIDENCE/L10-year/drivers-current-year.jpg).
3. **TONU amount and January payment exceptions.** `O4-01-09` retained a $2,000 total with no specified fee; all three TONUs had zero stored dispatcher commission. This $2,000 is included in January revenue, not evidence that a customer paid it. W05’s `O4-01-09` preview showed $0 gross and $276.92 insurance (negative $276.92); `O3-01-09` showed $250 gross with $276.92 insurance (negative $26.92). Generation was blocked/rejected. No invented pay or deduction reduction. [O4 list](QA-EVIDENCE/L10-year/tonu-total-mismatch-O4-01-09.png), [O4 preview](QA-EVIDENCE/L10-year/w05-O4-TONU-negative-net-blocked.jpg), [O3 rejection](QA-EVIDENCE/L10-year/w05-O3-TONU-negative-net-rejected.jpg).
4. **Paid, funded and payment dates are not interchangeable.** On the old build, all 220 new override invoices retained the entered invoice-date-plus-two-days advance, but A/R displayed Dec 10, 2026 as Paid. The 162 marked Paid/funded after the Funded action are the stronger reproduction; the 58 with a separate Dec 10 remainder payment do not independently prove the A/R final-payment date is wrong. The funded path no longer offered an open remainder: no second payment was manufactured. No date workaround was used. On the updated build, all 220 invoices and 1,039 linked loads passed after reload; see the T6t-117 section below for results and rounding differences. See [all 245 invoice records](QA-EVIDENCE/L10-year/invoice-reconciliation.md), [advance history](QA-EVIDENCE/L10-year/invoice-1047-advance-history.jpg), [A/R after remainder](QA-EVIDENCE/L10-year/invoice-1047-receivables-paid.jpg), and [funded A/R example](QA-EVIDENCE/L10-year/invoice-1163-ar-funded-date.jpg).
5. **Intermittent failed screens and interrupted saves.** Load Planner, Expenses and Settings & More displayed “This page had an error. Reload the page.” [Planner](QA-EVIDENCE/L10-year/load-planner-error-after-local-restart.png), [Expenses](QA-EVIDENCE/L10-year/expenses-page-error.png), [Settings](QA-EVIDENCE/L10-year/settings-page-error.png). Expenses and Settings later worked. A W45 preview that stayed open when the local service stopped was not counted as saved. The subsequent confirmed outcome is below. No permanent data loss or root cause is inferred from a failed render.

## Counts and completed checks

- In scope: 1,117 dated loads, including 1,111 delivered-family, 3 TONU and 3 cancelled. Two mid-trip driver/truck changes verified. Dashboard: zero late alerts. See the load-audit section for the distinction between 55 in the earlier work batch and 59 Dec 10 delivery transitions.
- Invoicing: **220 new weekly override invoices**, **1,039 distinct loads**, **$2,385,390.50**. Combined with 25 already in the register, **245 of 245 Paid**. Ten of the 25 had been made in the preceding documented-paperwork pass (230 across the two passes). The 1,039 missing file pairs were not fabricated; the authorized override reason was `QA year test, no paperwork files`. All five broker queues had zero eligible loads left; the 40 still queued were all after cutoff. [Queue evidence](QA-EVIDENCE/L10-year/invoice-final-queue.jpg).
- Weekly lists W01–W49: **477 of 477 driver and 97 of 97 dispatcher settlements Paid**. W50’s ten pending driver rows stayed untouched. W44–W49 each had the required 10+2 Paid. These are saved settlement counts, not a blanket pass on pay, taxes, commissions or document completeness.
- Imports: **902 fuel purchases, 127,467.543 gallons, $488,412.51**; January re-import preview: **0 to add**. **466 other expense rows, $292,702**. Both full-year fixture sets reconciled to the ledger field by field. Three new quarterly IFTA permit expenses total **$512.76**. The resulting full ledger was **1,448 entries / $806,377.27**, including pre-existing expenses.
- Jan–Nov P&L: revenue **$2,511,660.75**, costs **$2,167,108.33**, net **$344,552.42**. Delivered-family revenue alone is $2,509,160.75. The remaining $2,500 is January TONU revenue, including O4's disputed $2,000. Therefore Jan does not equal delivered-only revenue; the other ten months do. Monthly control variance including TONU: $0 in every month.
- Jan–Nov locks persisted and the January edit refusal passed. All four 2026 IFTA reports displayed Ready to file with synthetic rates; no filing occurred. Detailed tables follow.

**Report comparison evidence:** [November units](QA-EVIDENCE/L10-year/unit-operating-2026-11.jpg), [November company P&L](QA-EVIDENCE/L10-year/profit-loss-2026-11.jpg), [insurance-recovery detail](QA-EVIDENCE/L10-year/profit-loss-2026-11-detail.jpg). The Jan–Nov per-unit reconciliation recognizes **$0 of truck payments** despite the four configured recurring amounts ($10,500/month combined). `calculateTruckPaymentsForPeriod` uses lease, loan, purchase or creation date as the start; the runbook did not supply historical start dates. Do not treat the configured amounts as proof of Jan–Nov installments or insert backdated dates to make the report match.

## W45 dispatcher retry and W48 pending payments

1. In local **Reports > Settlement Management > Dispatcher Settlements**, select **2026-W45**. The refreshed list showed zero dispatcher rows. The interrupted earlier D1 attempt had shown 15 loads and $3,443.56; its modal remained open and no saved row was confirmed. Local services stopped. The later retry used the restored export, not the stale dialog.
2. **D1:** Generate Settlement > Custom date range > From 2026-11-02, To 2026-11-08 > Dispatcher D1 > select all 15. Preview: commission/gross/net **$3,443.56**; deductions **$0.00**. Click Generate Settlement **once**. The dialog closed. No error was observed; no transient success message was recorded. Used Mark Processed and Mark Paid on the week's rows. Opened `DSP-2026-1076`: 15 loads and the preview amounts, Paid. [D1 detail](QA-EVIDENCE/L10-year/w45-dispatcher-detail-2.jpg).
3. **D2:** same week and actions, D2, select all **14**. Preview: commission/gross/net **$700.00**; deductions **$0.00**. One Generate click, dialog closed. No error was observed; no transient success message was recorded. Opened `DSP-2026-1077`: 14 loads at $50 and $700.00 net, Paid. [D2 detail](QA-EVIDENCE/L10-year/w45-dispatcher-detail-1.jpg). [Both saved Paid rows](QA-EVIDENCE/L10-year/w45-dispatchers-paid.jpg).
4. **Screenshot limit:** the successful retries occurred before the request for screenshots of each step. The amounts above were read from the live previews. The available screenshots are of the saved list and individual details, not of selections, pre-click previews or intermediate Processed rows. These transactions were not replayed for pictures.
5. **W48, Nov 23–29:** `ST-2026-1044`, **O4 QA**, 3 loads, $6,142.40 gross, $100.00 deducted, $6,042.40 net; `ST-2026-1043`, **C5 QA**, 3 loads, $1,877.40 gross, $321.97 tax, $1,555.43 net. Both existing records opened, processed, marked Paid and verified in the weekly list. The pre-existing $100 deduction was not silently changed to the new $276.92 setting. [W48 paid list](QA-EVIDENCE/L10-year/w48-drivers-paid.jpg).

W44, W45, W46, W47, W48 and W49 each finished at **10 driver and 2 dispatcher rows, all Paid**. Existing rows were inspected instead of regenerating. Across W01–W49 the final week-by-week lists showed **477 driver** and **97 dispatcher** rows, all Paid. These are records present, not all newly created; they are not a substitute for checking coverage per load. W50 was not processed.

### Month close and January rate test

In Settings & More > Closed months, closed January through November individually. After reload all **11** persisted with Reopen controls; December remained open. In Loads, searched `O4-01-09` (Jan 29), opened Edit, changed the original $2,000 rate to $2,000.01 and clicked Save Changes. Exactly one notification said **“January 2026 is closed. An admin must reopen it first.”** Reopened Edit and verified the persisted rate was still **$2,000**. No month reopened. [Closed months](QA-EVIDENCE/L10-year/closed-months-jan-nov.jpg) · [January rejection](QA-EVIDENCE/L10-year/january-rate-edit-lock.jpg).

## L10 payroll reconciliation: local emulator, read only

**The pay-through test is not complete.** The 1,111 cutoff delivered-family loads include 33 without a paid driver settlement and 42 without a paid dispatcher settlement. Three additional TONUs are eligible for driver settlements, not dispatcher settlements. The annual Drivers UI excludes TONU. The final reconciliation itself was read-only.

Ledger snapshot: 2026-12-10T19:45:25.352Z; local demo-tms-test / test-company. Matched load IDs across loadIds, embedded lines and single-load references, de-duplicated within a settlement; compared paid ledger matching to the live load pointer. Date scopes: delivered cutoff through Dec 6 inclusive; Current Year is Jan 1 through the app date, Dec 10, rather than Dec 31. Payments below are app status, not bank evidence.

## Actual UI: Reports > Analytics Dashboard > Current Year > Drivers

| Driver | Loads | Miles | Earned | Loads settled | Settled so far | Not settled yet | Net paid so far |
|---|---|---|---|---|---|---|---|
| OD QA | 113 | 91,628 | $244,865.00 | 109 of 113 | $236,365.00 | $8,500.00 | $236,365.00 |
| O4 QA | 112 | 93,427 | $203,837.20 | 108 of 112 | $196,297.20 | $7,540.00 | $147,527.99 |
| O3 QA | 110 | 90,323 | $198,762.80 | 109 of 110 | $196,962.80 | $1,800.00 | $181,086.40 |
| O2 QA | 111 | 89,233 | $187,947.95 | 107 of 111 | $180,647.95 | $7,300.00 | $132,717.63 |
| O1 QA | 112 | 88,426 | $197,009.28 | 108 of 112 | $189,469.28 | $7,540.00 | $176,507.88 |
| C5 QA | 111 | 84,972 | $63,962.28 | 109 of 111 | $62,842.28 | $1,120.00 | $52,064.84 |
| C4 QA | 113 | 85,891 | $56,329.15 | 108 of 113 | $53,619.15 | $2,710.00 | $53,619.15 |
| C3 QA | 114 | 87,521 | $73,283.60 | 109 of 114 | $69,783.60 | $3,500.00 | $69,783.60 |
| C2 QA | 112 | 91,805 | $39,700.00 | 108 of 112 | $37,800.00 | $1,900.00 | $31,317.20 |
| Chris One | 113 | 94,036 | $56,921.60 | 113 of 113 | $56,921.60 | $0.00 | $47,159.50 |

Amber warning: **$41,910.00 (33 loads)**. Only Chris One has N of N and $0 not settled. The view includes 10 Dec 8 loads on pre-existing Pending W50 records. The UI credits a load when its settlementId is present and overlays settlement net by date without requiring Paid status. For that reason its net-paid column is not a cash control. All 33 amber IDs are January loads, not those 10 December records. See [screen](QA-EVIDENCE/L10-year/payroll-evidence/drivers-current-year.png) and [full table](QA-EVIDENCE/L10-year/payroll-evidence/drivers-current-year.tsv).

## Through Dec 6: by eligible load, separately from the UI

| Driver | Delivered loads | Miles | On Paid | Gross earned $ | Earned on linked loads $ | Unsettled $ | Actual Paid net $ | Unlinked delivered IDs |
|---|---|---|---|---|---|---|---|---|
| OD QA | 112 | 91,180 | 108 | 242,136.00 | 233,636.00 | 8,500.00 | 233,636.00 | OD-01-06, OD-01-07, OD-01-08, OD-01-09 |
| O4 QA | 111 | 92,279 | 107 | 201,587.92 | 194,047.92 | 7,540.00 | 145,378.71 | O4-01-01, O4-01-06, O4-01-07, O4-01-08 |
| O3 QA | 109 | 89,276 | 108 | 196,618.10 | 194,818.10 | 1,800.00 | 178,941.70 | O3-01-01 |
| O2 QA | 110 | 88,287 | 106 | 186,069.45 | 178,769.45 | 7,300.00 | 130,839.13 | O2-01-01, O2-01-06, O2-01-07, O2-01-08 |
| O1 QA | 111 | 87,581 | 107 | 195,216.72 | 187,676.72 | 7,540.00 | 174,815.32 | O1-01-06, O1-01-07, O1-01-08, O1-01-09 |
| C5 QA | 110 | 84,228 | 108 | 63,440.36 | 62,320.36 | 1,120.00 | 51,632.43 | C5-01-01, C5-01-09 |
| C4 QA | 112 | 85,248 | 107 | 55,911.20 | 53,201.20 | 2,710.00 | 53,201.20 | C4-01-01, C4-01-06, C4-01-07, C4-01-08, C4-01-09 |
| C3 QA | 113 | 86,979 | 108 | 72,828.20 | 69,328.20 | 3,500.00 | 69,328.20 | C3-01-01, C3-01-06, C3-01-07, C3-01-08, C3-01-09 |
| C2 QA | 111 | 91,364 | 107 | 39,350.00 | 37,450.00 | 1,900.00 | 31,027.23 | C2-01-01, C2-01-06, C2-01-07, C2-01-08 |
| Chris One | 112 | 92,895 | 112 | 56,237.00 | 56,237.00 | 0.00 | 46,592.32 | None |

Driver TONU, additional to the table: O2-01-09 (O2 QA, $250.00, 0 settlement records); O3-01-09 (O3 QA, $250.00, 0 settlement records); O4-01-09 (O4 QA, $0.00, 0 settlement records). Thus 36 of 1114 generator-eligible driver loads lack a paid line, not just the 33 amber rows. The three TONUs all accrue $0 dispatcher commission and are not dispatcher-eligible.

## Dispatcher commission

| Dispatcher | Current Year loads | Current Year earned $ | Cutoff loads | Cutoff accrued $ | Cutoff Paid settlements | Actual paid $ | Cutoff earned minus paid $ | Unlinked IDs # | Accrued on unlinked IDs $ |
|---|---|---|---|---|---|---|---|---|---|
| Dispatcher D1 | 564 | 133,024.15 | 559 | 131,918.16 | 48 | 127,618.16 | 4,300.00 | 20 | 4,300.00 |
| Dispatcher D2 | 557 | 27,850.00 | 552 | 27,600.00 | 49 | 26,500.00 | 1,100.00 | 22 | 1,100.00 |

Current Year earned uses the same app calculation as Analytics: locked positive dispatcher line pay first, current commission estimate otherwise. All dispatcher settlement periods ended by Dec 6; payment-status changes occurred later. This comparison does not add TONU list totals to commission.

- Dispatcher D1: C2-01-01, C2-01-06, C2-01-07, C2-01-08, C2-01-09, C3-01-01, C3-01-06, C3-01-07, C3-01-08, C3-01-09, C4-01-01, C4-01-06, C4-01-07, C4-01-08, C4-01-09, OD-01-01, OD-01-06, OD-01-07, OD-01-08, OD-01-09

- Dispatcher D2: C5-01-01, C5-01-06, C5-01-07, C5-01-08, C5-01-09, O1-01-01, O1-01-06, O1-01-07, O1-01-08, O1-01-09, O2-01-01, O2-01-06, O2-01-07, O2-01-08, O3-01-01, O3-01-06, O3-01-07, O3-01-08, O4-01-01, O4-01-06, O4-01-07, O4-01-08

Cutoff ordinary load references: 0 driver and 0 dispatcher duplicate/wrong-payee/pointer-vs-line-presence discrepancies. These checks are independent of the number of weekly records.

## Existing vs created in this run

| Type | Present all dates | Paid all dates | Pending all dates | Created Dec 10 | Paid Dec 10 (paidAt) | Cutoff present | Cutoff paid | Cutoff pre-existing |
|---|---|---|---|---|---|---|---|---|
| driver | 487 | 477 | 10 | 443 | 445 | 477 | 477 | 34 |
| dispatcher | 97 | 97 | 0 | 88 | 88 | 97 | 97 | 9 |

The 10 Pending driver records are existing Dec 8 load/period records, outside the cutoff; none was changed. ST-2026-1043 and ST-2026-1044 are W48 records created Dec 9 and paid Dec 10; do not count them as generated Dec 10.

## W-2 withholding, exact cents

Checked all 147 stored W-2 rows, of which 144 are through cutoff. Controls: gross cents x 1715 / 10000 rounded once; separate 7.5%, 2%, 6.2%, 1.45% control; and sum of four posted lines. Current app sets Medicare to the residual after federal/state/Social Security so those four posted lines should equal the once-rounded total. See [every settlement and component](QA-EVIDENCE/L10-year/payroll-evidence/w2-all.csv).

| Cutoff driver | Rows | Gross $ | Posted taxes $ | Once-rounded $ | Posted minus target $ | Standalone component sum differs from target # |
|---|---|---|---|---|---|---|
| Chris One | 48 | 56,237.00 | 9,644.68 | 9,644.66 | 0.02 | 22 |
| C2 QA | 48 | 37,450.00 | 6,422.77 | 6,422.77 | 0.00 | 0 |
| C5 QA | 48 | 62,320.36 | 10,687.93 | 10,687.93 | 0.00 | 18 |

Actual mismatches, all dates: ST-2026-1001 Chris One (2026-01-10, created 2026-12-08): gross $723.00, posted $124.00, once-rounded $123.99, separate component sum $124.00, actual lines 54.23/14.46/44.83/10.48, delta $0.01; ST-2026-1021 Chris One (2026-01-16, created 2026-12-09): gross $2,449.40, posted $420.08, once-rounded $420.07, separate component sum $420.08, actual lines 183.71/48.99/151.86/35.52, delta $0.01; ST-2026-1042 Chris One (2026-12-08, created 2026-12-09): gross $684.60, posted $117.42, once-rounded $117.41, separate component sum $117.42, actual lines 51.35/13.69/42.45/9.93, delta $0.01. Stored total versus posted components: 0 mismatches. Dec 10-created cutoff rows outside the once-rounded target: 0.

W48 C5 QA ST-2026-1043: gross $1,877.40, tax $321.97, net $1,555.43.

## Owner driver OD QA

48 paid cutoff settlements, 108 lines. **108 of 108 settlement base-pay lines equalled 100% of the live load linehaul rate**; 0 with nonzero withholding; gross $233,636.00, deductions $0.00, net $233,636.00. Not 100% of broker gross including FSC. See cutoff driver table for OD’s unlinked loads.

## Owner operator insurance and expenses

| Owner | Cutoff settlements | At $276.92 | Insurance deducted $ | Fuel deducted $ | Repairs deducted $ | Other deducted $ | Nonstandard insurance rows (all pre-existing) |
|---|---|---|---|---|---|---|---|
| O1 QA | 49 | 45 | 12,861.40 | 0.00 | 0.00 | 0.00 | ST-2026-1004 $100.00; ST-2026-1017 $100.00; ST-2026-1024 $100.00; ST-2026-1030 $100.00 |
| O2 QA | 47 | 44 | 12,184.48 | 35,745.84 | 0.00 | 0.00 | ST-2026-1002 $0.00; ST-2026-1008 $0.00; ST-2026-1016 $0.00 |
| O3 QA | 48 | 45 | 12,461.40 | 0.00 | 3,415.00 | 0.00 | ST-2026-1003 $0.00; ST-2026-1007 $0.00; ST-2026-1023 $0.00 |
| O4 QA | 47 | 43 | 12,307.56 | 36,361.65 | 0.00 | 0.00 | ST-2026-1006 $100.00; ST-2026-1015 $100.00; ST-2026-1022 $100.00; ST-2026-1044 $100.00 |

Pre-existing W48 O4 QA, ST-2026-1044: $100 insurance rather than $276.92 ($176.92 short), $0 fuel, gross $6,142.40, net $6,042.40. This was paid Dec 10, not rebuilt; do not relabel as a new-generation error. Insurance figures are per settlement, not proof of one deduction per payee/calendar week.

| Owner | Company-paid cutoff ledger | Rows | Eligible/intended $ | Matched in paid recovery | Matched $ | Not singly matched | Unmatched $ |
|---|---|---|---|---|---|---|---|
| O2 QA | Fuel | 115 | 61,366.62 | 67 | 35,745.84 | 48 | 25,620.78 |
| O4 QA | Fuel | 117 | 61,340.24 | 67 | 36,361.65 | 50 | 24,978.59 |
| O3 QA | Maintenance | 3 | 3,415.00 | 3 | 3,415.00 | 0 | 0.00 |
| O3 QA | Towing (other) | 1 | 975.00 | 0 | 0.00 | 1 | 975.00 |

[Every fuel, repair and towing expense including exact unmatched IDs, dates and amounts](QA-EVIDENCE/L10-year/payroll-evidence/oo-expenses-all.csv). Matched by expense ID, payee and amount, not description. O3 company-paid repair/towing exceptions: 2026-05-30 Towing O203 from I-35 near Wichita, KS (taken back from O3 settlement), $975.00 (ID ced533f3). The O3 towing expense is type other; O3 has maintenance on, other off. Its omission is consistent with the app recovery switch, not proof it was separately reimbursed. Owner-paid expenses excluded.

Duplicate, wrong-payee or mismatched-amount recoveries among inspected rows: 0. This reconciliation tests all qualifying company-paid cutoff entries, including earlier expenses not present when older settlements were created. A missed recovery needs review, not a second settlement by default.

## Weekly reconciliation and W48 supporting detail

For missing eligible loads, a paid settlement for the **same payee and calendar week already exists** in driver: 34 of 36; dispatcher: 42 of 42. Calendar week is Monday through Sunday, not the narrower stored start/end dates. A Paid weekly row therefore does not establish that every eligible load was included. [All missing IDs, dates and existing weekly settlement numbers](QA-EVIDENCE/L10-year/payroll-evidence/unsettled-by-load.csv). Do not blindly regenerate or double-pay.

- O2 QA missing fuel: 42 rows / $22,073.14 same week but outside stored dates; 3 rows / $1,727.16 no settlement that week; 3 rows / $1,820.48 inside stored dates.
- O4 QA missing fuel: 42 rows / $21,464.48 same week but outside stored dates; 4 rows / $1,838.67 inside stored dates; 4 rows / $1,675.44 no settlement that week.

For O4 W48 specifically, the company card had **$1,055.06** across Nov 25 ($383.56, ID 77da2dfd) and Nov 27 ($671.50, ID 268a546c), neither linked to recovery. Along with $176.92 insurance, those identified differences total $1,231.98 versus the requested deductions. This is not authorization to change a paid row. All four owners had at most one stored cutoff settlement per actual Monday-start week.

## L10 cutoff coverage: local emulator, read only

**Through December 6, 2026: 1,117 loads with a qualifying delivery date. Of these, 1,111 were delivered or had advanced to invoicing/payment, 3 were TONU, and 3 were cancelled. All 1,117 are accounted for. Only 72 of the 1,111 had both BOL and POD attachment metadata.** Zero late is not proof of complete paperwork.

## Scope and evidence

Separate local admin tab, `http://localhost:4442/`, displaying TEST MODE / Firebase Emulators. Live UI view opened at 14:37 ET, December 10. The authoritative persisted status breakdown below uses an authenticated, field-limited, read-only Firestore emulator query (project `demo-tms-test`, tenant `test-company`, port 8185) at **14:40:58 ET (19:40:58 UTC)**. The load date filter is inclusive: 2026-01-01 through 2026-12-06. No application record or Git write, no parent-tab filter change. Invoice work was concurrent: do not present this breakdown as the final invoice close.

| Persisted current status at 14:40:58 ET | Cutoff loads |
|---|---:|
| Delivered | 161 |
| Invoiced | 732 |
| Paid | 218 |
| Delivered with BOL (current status, not history) | 0 |
| Completed | 0 |
| TONU | 3 |
| Cancelled | 3 |
| Available / Dispatched / In transit | 0 |
| **Total** | **1,117** |

The dashboard's global population was 1,200 unique load numbers, not 1,200 in scope. The difference is 80 with delivery dates after Dec 6 and **3 Available with no delivery date**: `C2-04-05` (pickup Apr 13), `O3-08-04` (Aug 10), `C5-11-02` (Nov 4). Their original rows in the corresponding monthly `qa-import-files` load CSVs also had an empty Delivery Date. These are not the three actual cancellations and cannot be classified by delivery cutoff. No post-cutoff action was taken.

## Existing records vs work performed

- All 1,200 load records predate the Dec 10 pass: 100 created Dec 8 and 1,100 created Dec 9 (UTC). **Zero loads created Dec 10.** The six exceptional status changes and two mid-trip updates were performed on existing load records on Dec 10.
- **59 distinct cutoff loads** recorded a `delivered` transition on Dec 10 (42 with January load numbers, 17 with December load numbers). Each has ordered history Dispatched > In transit > Delivered > Delivered with BOL, and both BOL and POD document references. The published interim count of 55 is not the full date-bounded transition count. It may describe a narrower work batch; the audit does not establish which operator performed the four additional transitions. Do not add 55 and 59, or describe 1,111 as this run's new deliveries.
- **61** loads recorded a Dec 10 `delivered_with_bol` transition: the 59 above plus `OD-01-02` and `O4-01-04`, already Delivered on Dec 8. **62** cutoff delivered-family loads had both BOL and POD attachment metadata dated Dec 10; `C5-01-10` accounts for the additional attachment pair without a same-day Delivered-with-BOL transition. Another 10 had the pair dated Dec 8.
- **72 with both**, 0 BOL-only, 0 POD-only, **1,039 with neither** among the 1,111. Counting requires type BOL/POD with URL or storage path in documents or tmsDocuments and deduplicates by load. The 1,039 also had no standalone BOL/POD URL; none had a standalone BOL number without BOL attachment metadata. This is metadata, not inspection of 144 file contents or proof that all 1,111 went through a documented delivery workflow. Overrides are not substitute file uploads.

## Actual exceptions and dispatcher commission

| Load | Scheduled delivery | Verified transition (Dec 10 UTC) | Persisted TONU fee | Stored grand total | Stored dispatcher commission |
|---|---|---|---:|---:|---:|
| O2-01-09 | Jan 27 | Dispatched > TONU, 15:46:19 | $250.00 | $250.00 | $0.00 |
| O3-01-09 | Jan 28 | Dispatched > TONU, 15:41:09 | $250.00 | $250.00 | $0.00 |
| O4-01-09 | Jan 29 | Dispatched > TONU, 15:38:26 | Not set | $2,000.00 | $0.00 |

All three had a recorded dispatch on Dec 8 before they became TONU. All were assigned to Dispatcher D2. The **dispatcherCommissionAmount field was explicitly numeric zero** on each; the $0 profit/RPM in the existing O4 screenshot is not the pay evidence. No dispatcherSettlementNumber on any of the three, and **0 matching dispatcher settlement lines** after matching all 91 dispatcher settlements by load ID in loadIds and load ID or load number in line items (553 total settlements at this read). This verifies zero accrued load commission and no linked pay line, **not a paid $0 line or a bank disbursement**. For O4, the missing fee and $2,000 stored total do not establish the agreed fee or amount collected.

| Pre-pickup cancellation | Expected pickup / delivery | Emulator audit trail on Dec 10 (UTC) |
|---|---|---|
| O1-12-01 | Dec 1 / Dec 2 | Available > Cancelled at 15:35:17 |
| O2-12-01 | Dec 1 / Dec 2 | Available > Cancelled at 15:35:37 |
| O3-12-01 | Dec 1 / Dec 2 | Available > Cancelled at 15:35:39 |

These cancellation audit entries directly record both states; no preceding dispatch, in-transit or pickup event in their persisted status histories. Pre-pickup describes the recorded operational sequence, not the physical calendar: these were backdated QA loads updated on Dec 10.

## Driver and truck changes: persisted before and after

| Load (Dec 5 delivery date) | Before | After | Exact audit-log time (Dec 10 UTC) |
|---|---|---|---|
| C4-12-02 | In transit, C4 QA / T104 | In transit, C3 QA / T103 | 15:36:37.286 |
| C5-12-02 | In transit, C5 QA / T105 | In transit, C4 QA / T104 | 15:37:40.871 |

Verified both sides in the tenant auditLogs UPDATE records, not inferred from load number or vehicle assignments. The source December CSV independently matches the original pairs. Both load histories subsequently record Delivered, Delivered with BOL and Invoiced. These two are included within the 1,111, not additional exceptions to delivery.

## Late alerts and list tags

- **Dashboard: 0 LOAD_LATE alerts.** The live Dashboard initially showed Missing Proof of Delivery alerts in its top three. The mounted CompactAlertsWidget's complete alert array contained 1,787 alerts, none LOAD_LATE; not an inference from only the visible three. This does not mean zero total alerts.
- **Loads: 0 of 1,117 eligible for the Late: not delivered tag.** Executed the exact isLateNotDelivered function served by the local app against every dated cutoff row. A past-due dispatched positive control returned true; an undated Available control returned false. Both desktop and mobile Loads rows conditionally render the tag from precisely this function. This is a full-population UI logic check; the audit did not click through or visually inspect every paginated Loads row. Missing dates cannot create the tag.

## Configuration

| Driver | Weekly insurance | Insurance deduction | Fuel deduction | Maintenance deduction |
|---|---:|---|---|---|
| O1 QA | $276.92 | On | Off | Off |
| O2 QA | $276.92 | On | On | Off |
| O3 QA | $276.92 | On | Off | On |
| O4 QA | $276.92 | On | On | Off |

All four existing driver records had Dec 10 update timestamps. These are stored settings, not proof of actual recovery in every settlement.

| Units | Ownership | Monthly payment per truck |
|---|---|---:|
| T101, T102 | Financed | $2,850.00 |
| T103, T104 | Leased | $2,400.00 |
| T105, T106 | Owned | $0.00 |
| O201, O202, O203, O204 | Owner operator | $0.00 |

T101-T104 had Dec 10 record updates; the six no-payment units had Dec 9 update timestamps. All ten units existed before this pass. A timestamp alone does not prove which field changed.

Company profile: **2.5% factoring fee explicitly persisted**. The raw company profile contained neither factorAllLoads nor dispatchersSeeDriverPay. In both cases the Settings checkbox is checked unless the value is explicitly false; the active code therefore treats **We factor every load = On** and **Dispatchers can see driver pay = On** as defaults. The latter also defaults to true in the checked-in rules. Do not claim either checkbox was explicitly saved, role-tested, or that every invoice was actually factored. No role switch or settings change was performed.

## L10 2026: read-only P&L and unit reconciliation

Snapshot: 2026-12-10T19:45:05.138Z (12/10/2026, 2:45:05 PM America/New_York). Local `localhost:4442`, “TEST MODE / Firebase Emulators,” project `demo-tms-test`. The dedicated new tab was not hydrated. The final accounting snapshot came from the already-authenticated local Business Reports tab; no controls or data were changed to acquire it. Captured one immutable in-memory application view: 1200 loads, 1448 expense records, 584 settlements, 245 invoices, 10 units. Executed the exact emulator-served `ProfitLossReport` calculation (`calculatePeriodFinancials` with its filtered inputs) and `buildUnitOperatingRows` with the live company profile, local calendar boundaries and same data snapshot. This verifies report values, **not** visual rendering, export, month closing, or a permanent accounting close. Refresh taken after the parent confirmed final invoice, payroll and IFTA inputs had posted. The same snapshot contained 574 paid settlements and three IFTA payment rows: Q1 $97.59, Q2 $303.74, Q3 $111.43 (total $512.76). This does not certify filing or payment outside the emulator.

## Monthly P&L and independent load comparison (USD)

Delivered column includes delivered, invoiced, paid, completed and delivered-with-BOL statuses; TONU is separate and uses pickup business date. Controls were recomputed directly from raw emulator load dates, statuses, stored grand totals (fallback components) and broker-paid lumper exclusion, without calling the report revenue helper. Zero variance means the P&L equals earned load revenue including TONUs, not necessarily invoiced or collected cash.

| 2026 month | Delivered # | Delivered $ | TONU # | TONU $ | P&L revenue | Variance | Operating costs | Driver pay | Dispatch | Factoring | All costs | Net P&L |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-01 | 97 | 220,938.75 | 3 | 2,500.00 | 223,438.75 | 0.00 | 83,031.19 | 115,991.79 | 13,314.19 | 5,585.97 | 217,923.14 | 5,515.61 |
| 2026-02 | 100 | 233,479.75 | 0 | 0.00 | 233,479.75 | 0.00 | 51,231.72 | 117,628.92 | 13,928.10 | 5,837.02 | 188,625.76 | 44,853.99 |
| 2026-03 | 100 | 229,944.25 | 0 | 0.00 | 229,944.25 | 0.00 | 57,608.98 | 112,614.02 | 14,561.77 | 5,748.64 | 190,533.41 | 39,410.84 |
| 2026-04 | 99 | 229,269.75 | 0 | 0.00 | 229,269.75 | 0.00 | 64,067.69 | 111,933.36 | 14,741.12 | 5,731.78 | 196,473.95 | 32,795.80 |
| 2026-05 | 100 | 228,276.25 | 0 | 0.00 | 228,276.25 | 0.00 | 61,785.55 | 110,553.59 | 15,068.67 | 5,706.92 | 193,114.73 | 35,161.52 |
| 2026-06 | 100 | 231,744.50 | 0 | 0.00 | 231,744.50 | 0.00 | 63,178.40 | 112,443.83 | 15,322.12 | 5,793.63 | 196,737.98 | 35,006.52 |
| 2026-07 | 100 | 226,408.00 | 0 | 0.00 | 226,408.00 | 0.00 | 56,263.17 | 113,235.46 | 14,855.17 | 5,660.21 | 190,014.01 | 36,393.99 |
| 2026-08 | 99 | 228,089.25 | 0 | 0.00 | 228,089.25 | 0.00 | 57,205.15 | 117,480.48 | 14,718.46 | 5,702.25 | 195,106.34 | 32,982.91 |
| 2026-09 | 100 | 226,340.75 | 0 | 0.00 | 226,340.75 | 0.00 | 53,956.14 | 123,708.35 | 13,921.28 | 5,658.54 | 197,244.31 | 29,096.44 |
| 2026-10 | 100 | 230,009.25 | 0 | 0.00 | 230,009.25 | 0.00 | 58,177.68 | 127,417.60 | 13,634.43 | 5,750.26 | 204,979.97 | 25,029.28 |
| 2026-11 | 99 | 224,660.25 | 0 | 0.00 | 224,660.25 | 0.00 | 50,702.70 | 127,258.20 | 12,777.30 | 5,616.53 | 196,354.73 | 28,305.52 |
| Jan–Nov | 1094 | 2,509,160.75 | 3 | 2,500.00 | 2,511,660.75 | 0.00 | 657,208.37 | 1,290,265.60 | 156,842.61 | 62,791.75 | 2,167,108.33 | 344,552.42 |

## Unit Operating Income, sums of the eleven monthly statements (USD)

| Unit | Loads | Revenue | Truck/operating expenses | Driver | Dispatch | Factoring | All costs | Unit net | Matched fuel¹ | Matched other fixture¹ |
|---|---|---|---|---|---|---|---|---|---|---|
| O201 | 110 | 241,576.25 | 13,400.00 | 193,497.20 | 5,500.00 | 6,039.45 | 218,436.65 | 23,139.60 | 0.00 | 16,600.00 |
| O202 | 110 | 238,990.00 | 37,979.41 | 184,511.50 | 5,450.00 | 5,974.79 | 233,915.70 | 5,074.30 | 60,325.25 | 13,200.00 |
| O203 | 109 | 238,631.00 | 17,790.00 | 194,798.10 | 5,400.00 | 5,965.77 | 223,953.87 | 14,677.13 | 0.00 | 17,590.00 |
| O204 | 110 | 248,886.00 | 37,246.90 | 197,308.48 | 5,450.00 | 6,222.17 | 246,227.55 | 2,658.45 | 59,813.66 | 13,810.00 |
| T101 | 110 | 265,474.50 | 94,971.80 | 54,974.00 | 26,517.71 | 6,636.83 | 183,100.34 | 82,374.16 | 60,134.80 | 34,637.00 |
| T102 | 109 | 262,732.75 | 92,744.41 | 38,650.00 | 26,203.54 | 6,568.36 | 164,166.31 | 98,566.44 | 60,255.41 | 32,289.00 |
| T103 | 110 | 258,683.50 | 90,528.45 | 71,509.70 | 25,798.61 | 6,467.12 | 194,303.88 | 64,379.62 | 58,998.45 | 31,330.00 |
| T104 | 110 | 252,880.50 | 90,617.32 | 55,124.70 | 25,218.31 | 6,322.06 | 177,282.39 | 75,598.11 | 59,888.32 | 30,529.00 |
| T105 | 109 | 244,564.50 | 93,607.64 | 62,964.92 | 5,450.00 | 6,114.15 | 168,136.71 | 76,427.79 | 59,695.64 | 33,712.00 |
| T106 | 110 | 259,241.75 | 93,537.84 | 236,927.00 | 25,854.44 | 6,481.04 | 362,800.32 | -103,558.57 | 60,561.84 | 32,776.00 |
| Unassigned | 0 | 0.00 | 43,491.76 | 0.00 | 0.00 | 0.00 | 43,491.76 | -43,491.76 | 0.00 | 21,229.00 |

¹ Gross matched Jan–Nov imported ledger spend, not necessarily recognized as a company cost. Unassigned is the report bucket for entries without a truck. Driver, dispatch and factoring are separate from the report’s truck-expense column.

### Unit operating expense by report month (USD)

| Month | O201 | O202 | O203 | O204 | T101 | T102 | T103 | T104 | T105 | T106 | Unassigned | Total unit expense | P&L operating expense | Unit - P&L expense | P&L O/O insurance recovery | Unit net - P&L net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-01 | 1,400.00 | 6,667.60 | 1,400.00 | 6,545.86 | 7,890.63 | 6,989.37 | 7,578.21 | 7,215.32 | 6,955.12 | 7,583.92 | 24,059.00 | 84,285.03 | 83,031.19 | 1,253.84 | 1,253.84 | -1,253.84 |
| 2026-02 | 1,200.00 | 2,728.37 | 1,625.00 | 1,569.67 | 9,288.44 | 6,538.77 | 7,445.95 | 6,417.37 | 8,589.37 | 7,989.50 | 2,270.00 | 55,662.44 | 51,231.72 | 4,430.72 | 4,430.72 | -4,430.72 |
| 2026-03 | 1,200.00 | 4,006.25 | 1,200.00 | 3,273.32 | 11,218.55 | 9,037.57 | 7,200.85 | 8,167.08 | 7,594.29 | 7,291.79 | 1,850.00 | 62,039.70 | 57,608.98 | 4,430.72 | 4,430.72 | -4,430.72 |
| 2026-04 | 1,200.00 | 3,160.72 | 1,200.00 | 3,113.88 | 9,037.38 | 9,746.38 | 8,710.41 | 7,307.15 | 12,732.76 | 10,342.14 | 1,947.59 | 68,498.41 | 64,067.69 | 4,430.72 | 4,430.72 | -4,430.72 |
| 2026-05 | 1,200.00 | 2,760.81 | 2,175.00 | 3,376.73 | 7,448.95 | 7,883.93 | 12,927.22 | 11,361.58 | 7,858.16 | 8,481.57 | 1,850.00 | 67,323.95 | 61,785.55 | 5,538.40 | 5,538.40 | -5,538.40 |
| 2026-06 | 1,200.00 | 3,065.39 | 3,300.00 | 3,702.15 | 10,010.48 | 14,212.02 | 7,667.08 | 6,871.38 | 8,085.46 | 7,645.16 | 1,850.00 | 67,609.12 | 63,178.40 | 4,430.72 | 4,430.72 | -4,430.72 |
| 2026-07 | 1,200.00 | 3,468.35 | 1,200.00 | 2,984.49 | 8,364.98 | 7,778.51 | 7,366.43 | 10,268.27 | 7,909.22 | 7,999.90 | 2,153.74 | 60,693.89 | 56,263.17 | 4,430.72 | 4,430.72 | -4,430.71 |
| 2026-08 | 1,200.00 | 2,586.38 | 1,200.00 | 2,802.55 | 7,943.03 | 8,502.68 | 8,162.13 | 11,195.50 | 8,504.62 | 8,796.66 | 1,850.00 | 62,743.55 | 57,205.15 | 5,538.40 | 5,538.40 | -5,538.40 |
| 2026-09 | 1,200.00 | 3,640.66 | 2,090.00 | 3,539.44 | 8,055.16 | 6,812.48 | 8,484.76 | 7,264.48 | 7,872.17 | 7,577.71 | 1,850.00 | 58,386.86 | 53,956.14 | 4,430.72 | 4,430.72 | -4,430.71 |
| 2026-10 | 1,200.00 | 3,270.13 | 1,200.00 | 2,786.37 | 7,624.27 | 7,781.15 | 8,607.43 | 6,922.94 | 10,381.01 | 11,981.35 | 1,961.43 | 63,716.08 | 58,177.68 | 5,538.40 | 5,538.40 | -5,538.41 |
| 2026-11 | 1,200.00 | 2,624.75 | 1,200.00 | 3,552.44 | 8,089.93 | 7,461.55 | 6,377.98 | 7,626.25 | 7,125.46 | 7,848.14 | 1,850.00 | 54,956.50 | 50,702.70 | 4,253.80 | 4,253.80 | -4,253.80 |

Across eleven months: unit truck expenses $705,915.53 versus P&L operating expenses $657,208.37; difference $48,707.16; P&L O/O insurance recovered $48,707.16. Unit report’s served implementation adds gross company-recognized truck expenses but does not subtract O/O insurance recovery, while company P&L does. Minor cents differences in driver/dispatcher/factoring sums can arise from per-unit rounding; inspect the delta columns rather than assuming identical net results.

## Imported fixtures to live ledger

| Scope | Matched ULSD rows | Gallons | ULSD amount | Matched other rows | Other amount | Additional ledger rows | Additional amount | All ledger amount |
|---|---|---|---|---|---|---|---|---|
| Jan–Nov | 886 | 125,098.531 | 479,673.37 | 446 | 277,702.00 | 74 | 22,262.76 | 779,638.13 |
| Full fixture (including Dec) | 902 | 127,467.543 | 488,412.51 | 466 | 292,702.00 | 80 | 25,262.76 | 806,377.27 |

Fuel matching: transaction ID, exact purchase date, truck number, state, expense type, quantity and amount; DEF excluded (`120` source DEF lines). Other expenses matched one-to-one by date, truck (including blank), amount, description, type, payer and vendor. Source controls: 466 other rows / $292,702.00 and 902 diesel rows / $488,412.51. Exceptions in these row/field tests: 0. Additional ledger rows are not attributed to these two fixture imports.

### Monthly import controls (gross booked dollars)

| Month | Fuel rows | Gallons | Matched diesel spend | Matched other rows | Other fixture spend | Matched fixture spend |
|---|---|---|---|---|---|---|
| 2026-01 | 81 | 11,309.307 | 41,655.03 | 38 | 18,880.00 | 60,535.03 |
| 2026-02 | 68 | 10,244.115 | 38,474.54 | 41 | 25,191.00 | 63,665.54 |
| 2026-03 | 86 | 11,771.332 | 45,049.36 | 37 | 23,518.00 | 68,567.36 |
| 2026-04 | 83 | 11,318.821 | 44,399.80 | 45 | 34,334.00 | 78,733.80 |
| 2026-05 | 85 | 11,352.400 | 45,066.04 | 41 | 30,337.00 | 75,403.04 |
| 2026-06 | 77 | 11,690.150 | 45,773.38 | 41 | 29,005.00 | 74,778.38 |
| 2026-07 | 82 | 11,449.529 | 44,013.51 | 40 | 22,505.00 | 66,518.51 |
| 2026-08 | 82 | 11,820.076 | 45,848.76 | 46 | 26,377.00 | 72,225.76 |
| 2026-09 | 81 | 11,340.046 | 43,535.71 | 38 | 21,144.00 | 64,679.71 |
| 2026-10 | 82 | 11,501.498 | 43,410.35 | 43 | 27,272.00 | 70,682.35 |
| 2026-11 | 79 | 11,301.257 | 42,446.89 | 36 | 19,139.00 | 61,585.89 |
| 2026-12 | 16 | 2,369.012 | 8,739.14 | 20 | 15,000.00 | 23,739.14 |

December is shown only as an import control, not as a December P&L. No settlement, invoice, IFTA, month-close, application or Git writes.

## Why the unit expense column differs from gross fixture spend (Jan–Nov USD)

| Unit | Recognized fixture diesel | Recognized fixture other | Gross fixture spend excluded¹ | Recognized other ledger | Load lumper additions | Truck payments | Unit expense reported | Reconciliation variance |
|---|---|---|---|---|---|---|---|---|
| O201 | 0.00 | 13,200.00 | 3,400.00 | 0.00 | 200.00 | 0.00 | 13,400.00 | 0.00 |
| O202 | 24,579.41 | 13,200.00 | 35,745.84 | 0.00 | 200.00 | 0.00 | 37,979.41 | 0.00 |
| O203 | 0.00 | 17,590.00 | 0.00 | 0.00 | 200.00 | 0.00 | 17,790.00 | 0.00 |
| O204 | 23,846.90 | 13,200.00 | 36,576.76 | 0.00 | 200.00 | 0.00 | 37,246.90 | 0.00 |
| T101 | 60,134.80 | 34,637.00 | 0.00 | 0.00 | 200.00 | 0.00 | 94,971.80 | 0.00 |
| T102 | 60,255.41 | 32,289.00 | 0.00 | 0.00 | 200.00 | 0.00 | 92,744.41 | 0.00 |
| T103 | 58,998.45 | 31,330.00 | 0.00 | 0.00 | 200.00 | 0.00 | 90,528.45 | 0.00 |
| T104 | 59,888.32 | 30,529.00 | 0.00 | 0.00 | 200.00 | 0.00 | 90,617.32 | 0.00 |
| T105 | 59,695.64 | 33,712.00 | 0.00 | 0.00 | 200.00 | 0.00 | 93,607.64 | 0.00 |
| T106 | 60,561.84 | 32,776.00 | 0.00 | 0.00 | 200.00 | 0.00 | 93,537.84 | 0.00 |
| Unassigned | 0.00 | 21,229.00 | 0.00 | 22,262.76 | 0.00 | 0.00 | 43,491.76 | 0.00 |

¹ Excluded spend stays in the ledger; the company recognition predicate excludes, among others, settlement-linked owner-operator expenses and non-company-paid expenses. Unassigned is the report bucket for records without a unit, including any earlier expenses, not just imported overhead.

## Independent supplied load CSV check

Available `qa-import-files/2026-01-normal-loads.csv` and February–November monthly load CSVs were matched by load number to each month’s *live, revenue-eligible* loads. Source control uses only Rate + FSC Amount. An unmatched eligible load is still included in the raw ledger check above; January’s normal-load file is not the entire January dataset.

| Month | Eligible loads matched | CSV rate + FSC | P&L-basis value on matched loads | Matched value minus CSV | Eligible not in these files | Revenue on unmatched |
|---|---|---|---|---|---|---|
| 2026-01 | 50 | 112,888.75 | 112,888.75 | 0.00 | 50 | 110,550.00 |
| 2026-02 | 100 | 233,479.75 | 233,479.75 | 0.00 | 0 | 0.00 |
| 2026-03 | 100 | 229,944.25 | 229,944.25 | 0.00 | 0 | 0.00 |
| 2026-04 | 99 | 229,269.75 | 229,269.75 | 0.00 | 0 | 0.00 |
| 2026-05 | 100 | 228,276.25 | 228,276.25 | 0.00 | 0 | 0.00 |
| 2026-06 | 100 | 231,744.50 | 231,744.50 | 0.00 | 0 | 0.00 |
| 2026-07 | 100 | 226,408.00 | 226,408.00 | 0.00 | 0 | 0.00 |
| 2026-08 | 99 | 228,089.25 | 228,089.25 | 0.00 | 0 | 0.00 |
| 2026-09 | 100 | 226,340.75 | 226,340.75 | 0.00 | 0 | 0.00 |
| 2026-10 | 100 | 230,009.25 | 230,009.25 | 0.00 | 0 | 0.00 |
| 2026-11 | 99 | 224,660.25 | 224,660.25 | 0.00 | 0 | 0.00 |

**Final net comparison:** Company P&L $344,552.42 versus summed monthly unit net $295,845.27: $48,707.15 lower. Unit truck expenses exceed P&L operating expenses by $48,707.16, exactly the company’s O/O insurance recovery; aggregate rounding offsets one cent of the net gap. In November the $4,253.80 recovery fully explains $28,305.52 company net versus $24,051.72 unit net.

## Actual November report-page evidence

The local Unit Operating Income report showed month `2026-11` and a Closed badge. Summing the **eleven displayed rows** (ten trucks plus Unassigned) independently gives operating expense **$54,956.50** and operating income **$24,051.72**; the unit table has no grand total row. The same-period company Profit & Loss page showed **$224,660.25 revenue, $196,354.73 total costs, $28,305.52 net** and an explicit **“Less O/O insurance recovered in settlements” −$4,253.80** line. These actual page values match the November calculator results. Other months are verified from calculation inputs, not separately screenshot. The parent tab was restored to Business Reports, Current Month. No accounting state was changed.

Evidence: [Unit report](QA-EVIDENCE/L10-year/unit-operating-2026-11.jpg), [P&L](QA-EVIDENCE/L10-year/profit-loss-2026-11.jpg), [P&L detail](QA-EVIDENCE/L10-year/profit-loss-2026-11-detail.jpg).

## Quarterly IFTA | Local emulator | 2026

Settings UI: added CO 32.5, KY 26, NE 27 and TN 27 cents per gallon to each quarter. Source exactly: **QA synthetic test rates, not official**. Effective dates remained the first day of each quarter. Compared all 12 reported rates per quarter with the pre-change report: all four additions match; the other eight per quarter are unchanged. No missing rates remain. Readiness below is the emulator’s status only; no real filing or payment occurred.

| Period | Allocated mi (upper report) | Company IFTA mi | Taxable gal | Tax-paid gal | Net gal | Fleet MPG | Total due | UI readiness |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Q1 | 234,945 | 146,943.0 | 30,392.12 | 30,392.14 | 0.00 | 4.83 | $97.59 | Ready to file |
| Q2 | 242,190 | 145,191.0 | 25,736.39 | 25,736.38 | 0.02 | 5.64 | $303.74 | Ready to file |
| Q3 | 239,700 | 139,515.0 | 26,005.37 | 26,005.39 | -0.01 | 5.36 | $111.43 | Ready to file |
| Q4 | 212,371 | 124,624.0 | 18,817.46 | 18,817.45 | 0.00 | 6.62 | $101.11 | Ready to file |

Company miles and gallon totals sum the 12 displayed fuel-tax rows. Each state’s gallon figures are independently rounded. The UI displays fleet MPG per quarter, not state-specific MPG. Positive state tax is due; negative is credit.

## Step 3.3: permit expenses

Before posting: All Time / Permits / All Status showed 16 entries totaling $18,399.00. The sole IFTA item was a separate $100 decal expense; no quarterly tax payments were present. After posting and reload, the ledger showed 19 permit expenses totaling $18,911.76. Exactly one approved row for each payment below; no truck, driver or load attached. Ledger screenshot: [IFTA payment ledger](QA-EVIDENCE/L10-year/ifta-payment-ledger.jpg).

| Date | Description | Type | Amount |
|---|---|---|---:|
| 2026-04-30 | IFTA Q1 2026 payment | Permit | $97.59 |
| 2026-07-31 | IFTA Q2 2026 payment | Permit | $303.74 |
| 2026-10-31 | IFTA Q3 2026 payment | Permit | $111.43 |

Posted total: **$512.76**. Q4 was verified but not posted; only Q1–Q3 were requested.

## Q1 2026

297 of 297 loads have stored stateMiles. Others use 50/50 origin/destination allocation. Total: 234,945 mi

Rates: QA synthetic test rates, not official (2026-01-01). Missing rates: none reported.

| State | Load touches | Allocated mi | Company IFTA mi | Taxable gal | Tax-paid gal | Net gal | Rate (¢/gal) | Tax due ($) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CO | 33 | 12,837 | 7725 | 1597.76 | 1134.87 | 462.89 | 32.5 | 150.44 |
| IL | 45 | 16,458 | 11511.5 | 2380.92 | 1980.94 | 399.97 | 21 | 83.99 |
| IN | 41 | 18,244 | 12189 | 2521.04 | 1067.15 | 1453.89 | 22 | 319.86 |
| KS | 50 | 16,288 | 9891.5 | 2045.85 | 1805.99 | 239.86 | 18 | 43.18 |
| KY | 35 | 12,574 | 6461 | 1336.32 | 1663.28 | -326.95 | 26 | -85.01 |
| MO | 54 | 23,003 | 13092.5 | 2707.91 | 2850.08 | -142.16 | 17 | -24.17 |
| NE | 34 | 14,889 | 9267.5 | 1916.79 | 1110.57 | 806.22 | 27 | 217.68 |
| NM | 45 | 19,028 | 12693 | 2625.29 | 1706.73 | 918.56 | 19.5 | 179.12 |
| OH | 44 | 17,721 | 12440.5 | 2573.06 | 2567.85 | 5.22 | 20.5 | 1.07 |
| OK | 87 | 31,685 | 19841 | 4103.7 | 3119.77 | 983.93 | 19 | 186.95 |
| TN | 32 | 14,271 | 9502 | 1965.29 | 2182.83 | -217.54 | 27 | -58.74 |
| TX | 101 | 37,947 | 22328.5 | 4618.19 | 9202.08 | -4583.89 | 20 | -916.78 |

Total due: $97.59 (MPG 4.83)

- Not in company IFTA: 91,352 miles
- Owner-operator trucks: 88,002 mi
- Cancelled or TONU: 3,350 mi

State-table screenshot: ../.internal/ifta-q1.jpg

## Q2 2026

299 of 299 loads have stored stateMiles. Others use 50/50 origin/destination allocation. Total: 242,190 mi

Rates: QA synthetic test rates, not official (2026-04-01). Missing rates: none reported.

| State | Load touches | Allocated mi | Company IFTA mi | Taxable gal | Tax-paid gal | Net gal | Rate (¢/gal) | Tax due ($) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CO | 51 | 21,096 | 13734.5 | 2434.56 | 1342.1 | 1092.46 | 32.5 | 355.05 |
| IL | 49 | 18,742 | 9827 | 1741.92 | 1710.04 | 31.88 | 22 | 7.01 |
| IN | 51 | 20,894 | 12666.5 | 2245.25 | 1416.67 | 828.58 | 23 | 190.57 |
| KS | 49 | 18,681 | 10397 | 1842.96 | 2085.37 | -242.41 | 19 | -46.06 |
| KY | 48 | 19,097 | 11852 | 2100.87 | 1546.04 | 554.84 | 26 | 144.26 |
| MO | 50 | 19,953 | 12874 | 2282.03 | 2799.99 | -517.96 | 18 | -93.23 |
| NE | 51 | 22,347 | 13800 | 2446.17 | 1347.99 | 1098.18 | 27 | 296.51 |
| NM | 49 | 20,759 | 12268.5 | 2174.7 | 2330.86 | -156.16 | 20.5 | -32.01 |
| OH | 51 | 20,013 | 11288 | 2000.9 | 2484.18 | -483.28 | 21.5 | -103.91 |
| OK | 51 | 21,463 | 13094 | 2321.03 | 2470.45 | -149.42 | 20 | -29.88 |
| TN | 49 | 20,052 | 12426.5 | 2202.71 | 1413.69 | 789.02 | 27 | 213.03 |
| TX | 49 | 19,093 | 10963 | 1943.29 | 4789 | -2845.71 | 21 | -597.60 |

Total due: $303.74 (MPG 5.64)

- Not in company IFTA: 97,983 miles
- Dispatched or Available (not driven yet): 984 mi
- Owner-operator trucks: 96,999 mi

State-table screenshot: ../.internal/ifta-q2.jpg

## Q3 2026

299 of 299 loads have stored stateMiles. Others use 50/50 origin/destination allocation. Total: 239,700 mi

Rates: QA synthetic test rates, not official (2026-07-01). Missing rates: none reported.

| State | Load touches | Allocated mi | Company IFTA mi | Taxable gal | Tax-paid gal | Net gal | Rate (¢/gal) | Tax due ($) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CO | 48 | 20,937 | 11400.5 | 2125.04 | 1341.78 | 783.26 | 32.5 | 254.56 |
| IL | 51 | 20,686 | 12386 | 2308.73 | 2217.54 | 91.19 | 23 | 20.97 |
| IN | 49 | 18,299 | 11267 | 2100.15 | 1424.34 | 675.81 | 24 | 162.19 |
| KS | 51 | 22,255 | 13677.5 | 2549.46 | 1837.5 | 711.96 | 20 | 142.39 |
| KY | 52 | 22,569 | 13565 | 2528.49 | 1492.5 | 1035.99 | 26 | 269.36 |
| MO | 50 | 18,768 | 12001.5 | 2237.06 | 1837.52 | 399.54 | 19 | 75.91 |
| NE | 49 | 20,545 | 12677.5 | 2363.07 | 1443.93 | 919.14 | 27 | 248.17 |
| NM | 50 | 17,871 | 9452.5 | 1761.93 | 1099.51 | 662.42 | 21.5 | 142.42 |
| OH | 48 | 20,079 | 11493.5 | 2142.37 | 1995.17 | 147.2 | 22.5 | 33.12 |
| OK | 49 | 20,935 | 11640.5 | 2169.77 | 2831.13 | -661.36 | 21 | -138.88 |
| TN | 51 | 20,084 | 11247.5 | 2096.52 | 3105.45 | -1008.93 | 27 | -272.41 |
| TX | 50 | 16,672 | 8706 | 1622.78 | 5379.02 | -3756.23 | 22 | -826.37 |

Total due: $111.43 (MPG 5.36)

- Not in company IFTA: 101,103 miles
- Dispatched or Available (not driven yet): 918 mi
- Owner-operator trucks: 100,185 mi

State-table screenshot: ../.internal/ifta-q3.jpg

## Q4 2026

266 of 266 loads have stored stateMiles. Others use 50/50 origin/destination allocation. Total: 212,371 mi

Rates: QA synthetic test rates, not official (2026-10-01). Missing rates: none reported.

| State | Load touches | Allocated mi | Company IFTA mi | Taxable gal | Tax-paid gal | Net gal | Rate (¢/gal) | Tax due ($) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| CO | 45 | 18,358 | 12017 | 1814.49 | 475.99 | 1338.5 | 32.5 | 435.01 |
| IL | 45 | 19,869 | 11509.5 | 1737.86 | 1383.26 | 354.61 | 24 | 85.11 |
| IN | 46 | 16,738 | 10772 | 1626.51 | 2174.58 | -548.07 | 25 | -137.02 |
| KS | 42 | 18,416 | 10350 | 1562.79 | 488.08 | 1074.7 | 21 | 225.69 |
| KY | 42 | 18,077 | 11035.5 | 1666.29 | 1457.52 | 208.77 | 26 | 54.28 |
| MO | 45 | 17,428 | 10677.5 | 1612.24 | 1804.13 | -191.89 | 20 | -38.38 |
| NE | 45 | 16,826 | 8667 | 1308.66 | 1016.86 | 291.8 | 27 | 78.79 |
| NM | 43 | 14,744 | 8127 | 1227.13 | 1700 | -472.88 | 22.5 | -106.40 |
| OH | 46 | 20,348 | 12746.5 | 1924.64 | 2306.92 | -382.28 | 23.5 | -89.84 |
| OK | 47 | 20,683 | 11940 | 1802.87 | 2168.85 | -365.98 | 22 | -80.52 |
| TN | 42 | 15,296 | 7365 | 1112.07 | 1735.32 | -623.25 | 27 | -168.28 |
| TX | 44 | 15,588 | 9417 | 1421.91 | 2105.94 | -684.03 | 23 | -157.33 |

Total due: $101.11 (MPG 6.62)

- Not in company IFTA: 113,438 miles
- Dispatched or Available (not driven yet): 23,207 mi
- Owner-operator trucks: 87,747 mi
- Cancelled or TONU: 2,484 mi

State-table screenshot: ../.internal/ifta-q4.jpg

## T6t-117: new transactions versus historical data

**Build and isolation.** Fetched `origin/rules/t6t` (`625dc28`, T6t-117), merged onto `qa/l10` (`05eb379`) and ran `npm install`. Vitest passed 3/3 assertions across the two new funding-date test files (a mocked-provider initialization warning was logged). An OS permission error prevented stopping the existing primary Vite process; the primary pair was left intact, not represented as restarted. A fresh Vite and Firebase emulator pair was instead started with the exact new revision, unique loopback ports, an independent `demo-` project ID, and a copy of the preserved prebilling export. This allowed the actual funding action without paying primary invoices twice or changing any closed period. No production access or deletes.

**Original primary ledger:** the verified [invoice and load mismatch ledger](QA-EVIDENCE/L10-year/legacy-invoice-and-load-dates.md) lists all 245 invoices and 1,121 linked loads. For the 220 override invoices, all advances retained invoice date +2. On **162 explicitly funded invoices / 743 loads**, invoice `factorFundedDate` and `paidAt`, factoring transaction `fundedDate`, and linked load `paymentReceivedDate` and `fundedAt` all still fell on Dec 10 rather than the original advance date. On **58 invoices / 296 loads** closed by a Dec 10 ACH remainder, the Paid dates instead agree with the final payment; no actual Funded date was stored, even though Factored Loads labeled all 296 FUNDED. The 25 earlier invoices are analyzed separately. No checked financial date changed between the two source exports. A separate status comparison found 150 linked loads no longer in Paid workflow status (76 Invoiced, 74 Delivered), without a change in those dates; no cause was established. These are historical outcomes, not failures of the new prompt. [A/R list](QA-EVIDENCE/L10-year/legacy-ar-page-1.jpg), [Factored Loads](QA-EVIDENCE/L10-year/legacy-load-row-1047.jpg).

**New-build pilot:** In the isolated copy, created Broker B1 invoice `INV-2026-1047` with the prescribed admin paperwork override reason and 2.5% QA Factor fee. Invoice Jan 4, gross $5,737.75; 97.5% funding $5,594.31. The native “Date the factor paid (YYYY-MM-DD):” prompt defaulted to Dec 10; entered **Jan 6**. After reload, the invoice funded/paid date and both linked loads (`O3-01-02`, `O1-01-05`) showed **Jan 6**, not today. [Before funding](QA-EVIDENCE/L10-year/t6t117-menu-before.jpg), [actual native prompt event trace](QA-EVIDENCE/L10-year/t6t117-native-dialog-events.json), [A/R proof](QA-EVIDENCE/L10-year/t6t117-reloaded-ar-paid-date.jpg), [verified stored fields](QA-EVIDENCE/L10-year/t6t117-reloaded-date-fields.json). A literal screenshot inside the open native dialog was not available; the event trace is not a substitute image. Identical invoice numbers in the two copies refer to different emulator records.

**Full new-build replay: PASS for funding dates.** Across all five brokers, 220 weekly invoices (including the pilot), 1,039 distinct loads, and $2,385,390.50 gross were verified after reload. All 220 entered dates matched the invoice funded date, A/R paid date, and factoring transaction date. All 1,039 loads matched on both payment-received and funded dates. There were **zero date mismatches**. No eligible loads remained through Dec 6; the 40 later loads and the 25 pre-existing invoices were unchanged.

**Separate amount discrepancy:** 115 invoices had a saved net/paid amount different from the invoice-level 97.5% advance: 36 were one cent higher, 74 one cent lower, and five two cents lower, for **$0.48 less overall**. Every saved net equaled the sum of the linked-load payments. No adjusting payment was entered.

[Full replay ledger](QA-EVIDENCE/L10-year/t6t117-full.md) · [Every linked load](QA-EVIDENCE/L10-year/t6t117-full-loads.csv) · [All 115 amount differences](QA-EVIDENCE/L10-year/t6t117-full-amount-differences.csv) · [Native funding-prompt events](QA-EVIDENCE/L10-year/t6t117-full-native-events.json) · [Reloaded A/R](QA-EVIDENCE/L10-year/t6t117-full-reloaded-ar.jpg) · [Final queue](QA-EVIDENCE/L10-year/t6t117-full-final-queue.jpg).

## Limits

No real charges, filings or financial sign-off. This run verified specific guardrails, not an exhaustive permissions or mobile-layout audit. Existing W44-W49 payee/week rows were opened rather than submitting duplicate transactions; a blanket duplicate-save test on every paid person/week was not performed. Some January weeks already had paid records with fewer loads than the full population. Those were not deleted, duplicated, or reopened to force analytics to zero. W50 and post-cutoff loads were left alone. Historical read-only snapshots have timestamps; the final accounting snapshot supersedes interim receipt and expense counts.
