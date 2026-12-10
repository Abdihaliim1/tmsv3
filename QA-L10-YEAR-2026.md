# L10 | 2026 year-run QA checkpoint

**Partial, not a year-end sign-off.** December 10, 2026, after the successful W45 dispatcher retry. In the local emulator run, 55 loads were delivered with synthetic paperwork, 12 fuel files and one other-expense file were imported, and 10 invoices were created and paid. The invoice queue, settlement coverage and financial reports have not been reconciled through the December 6 cutoff. Do not use this checkpoint as a financial close or filing record.

Branch `qa/l10`; tested code checkpoint `d7511e6`. Evidence comes from the tester’s recorded results, four inspected captures and the committed [2026 input files](QA-DATA/2026/). No fresh app run was performed to compile this draft. Results below distinguish an action taken, a saved result, a preview and an input-file benchmark. Earlier January figures in [QA-L10-RESULTS.md](QA-L10-RESULTS.md) predate the year imports and are not added to this run’s counts.

## Findings first

| Screen / record | How observed and expected result | Actual and evidence limit |
|---|---|---|
| Accounts Receivable: funding date | On an invoice factored at 97.5%, record the advance two days after the invoice; reopen funding and payment details. The funding transaction should retain its entered date and be distinguishable from a later final payment. | Funded/paid invoices displayed **Dec 10** as payment date despite an earlier advance date. The owner separately reported this behavior. No invoice-by-invoice date pairs or transaction screenshots accompany this checkpoint. This is a date discrepancy, not evidence of a wrong dollar posting. Record invoice ID, invoice date, entered funding date, final payment date and displayed dates separately. |
| Loads: TONU total, `O4-01-09` | Under **Loads delivered in the past**, search for `O4-01-09`. For a cancelled dispatch, distinguish the original booked rate from the collectible TONU fee. The test plan expects dispatcher pay of $0 on TONU. | The [single matching row](QA-EVIDENCE/L10-year/tonu-total-mismatch-O4-01-09.png) shows **Tonu**, trip `O4-01-09-TRIP`, O4 QA / O204, Customer 1, Austin TX to Wichita KS, pickup Jan 28, delivery field Jan 29, BOL `-`, **Profit $0.00, RPM $0.00, Total $2,000.00**. This is not a Delivered load. The image does not show the agreed TONU fee, amount invoiced, driver payout or dispatcher commission. The $2,000 is a list value, not proof of an overcharge; neither zero is dispatcher pay. Compare the fee entry, trip, invoice and settlements before quantifying a mismatch. |
| Load Planner, Expenses, Settings & More: page unavailable | Select the named section; its planner, expense list or settings should render. The planner capture was taken after a local restart. | Each selected section displayed **“This page had an error. Reload the page.”** [Load Planner](QA-EVIDENCE/L10-year/load-planner-error-after-local-restart.png) · [Expenses](QA-EVIDENCE/L10-year/expenses-page-error.png) · [Settings & More](QA-EVIDENCE/L10-year/settings-page-error.png). This confirms three failed renders, not permanent data loss, a permissions defect or a common root cause. Expenses was readable at a separate checkpoint. |
| Settlement generator: W49 eligibility and connection | For Nov 30 to Dec 6, compare unpaid eligible delivered loads against paid invoice detail and existing settlements before generating. | One custom-period check surfaced only Chris One, `C1-12-01`: **$613.80 gross, $105.27 tax, $508.53 net**. The other nine drivers had no eligible loads in that check, while five Dec 5 paid invoices for B1 to B5 contained 3 to 4 loads each. A submit attempt returned **“Connection failed.”** No confirmed save from that attempt. Already-settled loads and date definitions must be ruled out before calling the difference a generator defect. |

The local foreground services repeatedly timed out and a restart required a new sign-in. The tester switched to detached services. Service availability is not proof of a successful write. W45 is an example: the first D1 preview was valid, but it was the later Paid rows, not that preview, that confirmed persistence.

## Operational checks and counts

| Workstream | Recorded result | What it does not establish |
|---|---|---|
| Delivery | **55** loads delivered in this pass with synthetic paperwork. One TONU row is directly visible above. W50 and post-Dec 6 loads were left untouched in the reported run. | Not the total delivered population. Final numbers of TONU, pre-pickup cancellations and mid-trip reassignments, and zero late tags/alerts through Dec 6, are not verified. The plan’s 3/3/2 exception targets are not results. |
| Fuel cards | **12 files; 902 purchases; 127,467.543 gallons; $488,412.51.** January re-import preview: **0 to add**. | The 12 source files contain 902 ULSD lines and 120 separate DEF lines. The import totals match ULSD only; the zero-add January preview is not a second posted import or proof of the exact wording on each monthly preview. |
| Other expenses | **466 rows; $292,702.00** imported. The Expenses screen separately showed **1,445 all-time records, $805,864.51**. | The two imports total 1,368 purchase/expense rows and $781,114.51; the all-time screen exceeds that by 77 rows and $24,750.00. This is a difference in scope, not a demonstrated duplicate charge. No attribution of that difference without row-level reconciliation. |
| Invoices | **10 created and paid** in the reported pass. Queue: **0 ready**, **1,079 missing paperwork**. No admin paperwork override was used at this checkpoint. | A zero-ready queue with missing files is not full invoice coverage. The sample is not a certified count of all eligible broker weeks, funded dollars, or collected balances. |
| Driver settlements | Eligible settlements reported paid through **W43**; **all 10 W45 driver settlements Paid**, including OD after changing Processed to Paid. **W38 O3 `ST-2026-1309`: $276.92 insurance and $890.00 repairs** confirmed in settlement detail. | Not an audited annual count. One O3 recovery does not establish all O/O fuel, towing, repair and insurance deductions or all W-2 withholding. |
| Dispatcher settlements | Eligible dispatchers reported paid through **W43**. W27 missing entries and W30 D1/D2 were completed; partial W33 resumed. W29, W31 and W32 had no eligible dispatcher loads. **Both W45 dispatchers Paid** on retry (below). | Empty weeks were not forced into settlements. No certified total number, annual commissions, or paid-versus-earned tie-out for either dispatcher. |

### W45 retry: confirmed saved results, Nov 2 to Nov 8

Initially D1 showed 15 selected loads and $3,443.56 in preview but produced no confirmed row before the local interruption. The subsequent retry through Generate Settlement succeeded for both dispatchers. The tester’s post-retry list and detail recorded:

| Payee | Settlement | Loads | Gross | Deductions | Net | Status |
|---|---|---:|---:|---:|---:|---|
| Dispatcher D1 | `DSP-2026-1076` | 15 | $3,443.56 | $0.00 | $3,443.56 | Paid |
| Dispatcher D2 | `DSP-2026-1077` | 14 | $700.00 | $0.00 | $700.00 | Paid |

D2’s detail shows $50 per load: 14 × $50 = $700.00. W45 dispatchers total **$4,143.56** net. Do not recreate these paid settlements to obtain before-click evidence; those screenshots are not part of this four-image checkpoint.

## Expense benchmarks for the financial reconciliation

The other-expense CSV contains 120 insurance rows ($144,000.00), 92 maintenance ($75,450.00), 66 toll ($19,928.00), 16 permit ($18,399.00), 166 other ($34,095.00), and 6 lodging ($830.00). These are input-file totals, not P&L categories independently verified after posting.

| Unit on input | Fuel-card ULSD | Other-expense CSV |
|---|---:|---:|
| T101 | $61,182.42 | $35,877.00 |
| T102 | $60,830.82 | $33,529.00 |
| T103 | $60,340.19 | $33,015.00 |
| T104 | $61,148.34 | $31,769.00 |
| T105 | $60,704.11 | $34,952.00 |
| T106 | $61,499.77 | $34,481.00 |
| O201 | $0.00 | $17,800.00 |
| O202 | $61,366.62 | $14,400.00 |
| O203 | $0.00 | $18,790.00 |
| O204 | $61,340.24 | $15,010.00 |
| No truck assigned (28 other-expense rows) | $0.00 | $23,079.00 |
| **Totals** | **$488,412.51** | **$292,702.00** |

These figures describe what was supplied, not what each truck cost the company. Account for owner-paid repairs, recoveries, unassigned costs, truck payments, other expenses and the report’s date filters before comparing with Unit Operating Income. December is present in the source imports even though the operational cutoff is Dec 6.

## Remaining work before sign-off

1. **Load coverage and company configuration.** Reconcile every in-scope load and both late indicators, list actual exception IDs, and compare the two reassigned loads before/after. Verify persisted setup individually: O1 to O4 insurance on at $276.92/week, O2/O4 fuel recovery on, O3 maintenance recovery on; T101/T102 financed at $2,850/month, T103/T104 leased at $2,400/month, T105/T106 owned with no payment, O201 to O204 owner-operated with no company payment. Confirm universal factoring at 2.5% and dispatcher driver-pay visibility. These are plan settings, not newly verified saves.
2. **Settle through W49, not W50.** Reconcile W44 and W48; W46 to W49 are not signed off. Identify the two older pending records by number, person and week. Search both settlement lists before generating; for existing records, open and complete them rather than generating again. Reconcile driver and dispatcher created/paid counts. Validate 17.15% W-2 tax, OD at 100% with no tax, O/O deductions, duplicate rejection and TONU dispatcher pay of $0 against actual details.
3. **Invoice each broker/week through Dec 6.** For missing-file loads the owner subsequently authorized Invoice / Resolve with reason `QA year test, no paperwork files`. That is follow-up authorization, not an override already performed. Capture invoice IDs, amounts, real funding date (invoice date + 2 days), advance at 97.5%, remainder paid and displayed dates. Reconcile the queue to eligible loads and avoid duplicating paid invoices.
4. **IFTA.** CO, KY, NE and TN rates were missing in this run. The owner subsequently supplied synthetic rates **CO 32.5, KY 26, NE 27, TN 27**, same units as existing settings, each quarter of 2026; source label `QA synthetic test rates, not official`. Entry and resulting calculations are not confirmed here. Record Q1 to Q4 miles, gallons, MPG, tax by state, total due and Ready-to-file status. For Q1/Q2/Q3 only, verify and record corresponding permit expenses dated Apr 30, Jul 31 and Oct 31. No quarter’s tax due or readiness is certified.
5. **Monthly close, P&L and annual output.** No Jan to Nov month is certified closed. After dependencies clear, reconcile each month’s delivered-load revenue to P&L, record revenue, expenses and net, close the month, then verify a January rate edit is refused without saving it. For each of C1 to C5, OD, and O1 to O4, record loads, miles, earned, settled and net paid; verify earned equals settled, Loads settled N of N and Not settled yet $0.00. Reconcile D1/D2 annual commissions earned vs paid, and per-unit report expenses to the inputs above. Missing outputs are **not measured**, not zero.

The four linked screenshots are the entire evidence set published with this draft. Their source captures were JPEG-encoded under `.png` names; the published PNGs preserve their 1440 × 900 pixels, verified by comparing decoded bitmaps. They do not cover every recorded result or certify year-end completion.
