# L10 year fixes check | 2026-12-11

**Not a clean pass.** The four truck validations and the 75 requested unpaid lines passed. The standard editor still cannot correct a missing TONU fee. January's reopen did not persist. The new insurance column reconciles, but three unit net totals differ from P&L by a cent. Carry-forward worked through payoff in a separate earlier copy, not in the already-settled year-end ledger.

## 0. Latest code and data | PASS

Fetched `origin/rules/t6t` at `43805bb`, merged with `--no-edit` into `qa/l10` at `5561a66`, ran `npm install` and launched `emulators:l10` and `dev:l10` as detached background processes. Verified demo project `demo-tms-test`, local app 4442 and emulator hub 4410. The default import predated month close, so the emulator runtime used a byte-compared copy of the Dec 10 14:45 post-close export. Original folders were preserved. Start: 1,200 loads, 245 invoices, 584 settlements and [11 closed months](QA-EVIDENCE/L10-fixes/00-closed-months.jpg). A new local native backup was saved as `emulator-data-backup-2026-12-11-fixes-163856`. No seed, reset, deletion of records, production operation, deploy, rule edits or tester changes to application or test code.

Unless labeled **isolated**, results below are from this post-close dataset. All settlements were created using Generate Settlement, then processed and marked Paid in the UI. No W50 payments or changes to post-cutoff loads. The two supplemental demo projects used copies of existing backups, not new test records inserted into the primary ledger.

## 1. Truck payments | PASS

Settings & More > Fleet > Edit. With a blank start, Save Truck stayed in the editor and required the matching start date. Saved Jan 1, 2026 in each case, reopened each and confirmed again in the reloaded export.

| Truck | Payment | Monthly | Jan-Nov | Evidence |
|---|---|---:|---:|---|
| T101 | Loan | $2,850 | $31,350 | [Refusal](QA-EVIDENCE/L10-fixes/01-T101-blank.jpg) / [Saved](QA-EVIDENCE/L10-fixes/01-T101-saved.jpg) |
| T102 | Loan | $2,850 | $31,350 | [Refusal](QA-EVIDENCE/L10-fixes/01-T102-blank.jpg) / [Saved](QA-EVIDENCE/L10-fixes/01-T102-saved.jpg) |
| T103 | Lease | $2,400 | $26,400 | [Refusal](QA-EVIDENCE/L10-fixes/01-T103-blank.jpg) / [Saved](QA-EVIDENCE/L10-fixes/01-T103-saved.jpg) |
| T104 | Lease | $2,400 | $26,400 | [Refusal](QA-EVIDENCE/L10-fixes/01-T104-blank.jpg) / [Saved](QA-EVIDENCE/L10-fixes/01-T104-saved.jpg) |

[January before](QA-EVIDENCE/L10-fixes/finance/baseline-jan.jpg): $0.00, “No payment start date” named all four. [January after](QA-EVIDENCE/L10-fixes/finance/step1-jan.jpg): $10,500.00. [Jan 1 through Nov 30](QA-EVIDENCE/L10-fixes/finance/step1-jan-nov.jpg): **$115,500.00**, exactly 11 times $10,500. No missing-date note.

## 2. TONU | FAIL in the normal editor; PASS on no-fee refusal

* [O2-01-09](QA-EVIDENCE/L10-fixes/02-O2-existing.jpg) already had a $250.00 fee, a $250.00 total and no warning. There was no second $1,750 reduction to take.
* [O4-01-09](QA-EVIDENCE/L10-fixes/02-O4-before.jpg) had no fee and billed $2,000.00. Loads > Edit showed the status and linehaul rate but [no fee field](QA-EVIDENCE/L10-fixes/02-O4-editor.jpg). Save Changes raised `Enter the TONU fee first` and left the form open. The full editor has a TONU control, but Dispatch Board does not render a TONU column. The linehaul rate was not substituted for the fee.
* **Reopen persistence failure:** Settings > Closed months > Reopen January with a reason removed the entry [in session](QA-EVIDENCE/L10-fixes/02-month-open.jpg). A separate fee-only attempt through the running app's `updateLoad` function, not a direct database edit, was denied at Firestore rule L221. [After reload](QA-EVIDENCE/L10-fixes/02-month-reload.jpg) January was closed again with its original note. The app removes the key locally in `SettingsMore.tsx:93-99`, but `CompanyContext.tsx` writes the profile with `merge: true`; omitting a nested key does not clear the saved key. [The warning remained](QA-EVIDENCE/L10-fixes/02-O4-fee-result.jpg). [January revenue](QA-EVIDENCE/L10-fixes/finance/after-tonu-jan.jpg) stayed at **$223,438.75**, not $221,688.75. Payroll generation was accepted through the UI after another in-session Reopen. All [11 original locks](QA-EVIDENCE/L10-fixes/04-locks-after-payroll.jpg) were visible on final reload. This difference between allowed settlement writes and a denied load edit needs review.
* **Isolated open January control:** In a prebilling copy with January open, the app's existing `updateLoad` action accepted `hasTONU: true, tonuFee: 250` for O4. No change to its $2,000 rate. [Total $250, warning gone](QA-EVIDENCE/L10-fixes/payoff/open-period-O4.jpg); [January P&L $221,688.75](QA-EVIDENCE/L10-fixes/payoff/open-period-january.jpg), $1,750 below the starting January load sum. Both O2 and O4 had a $250 fee and total after reload. This verifies billing logic, not the editor or a primary correction.
* **Isolated refusal:** The primary export had no Dispatched loads. On the same build in `demo-l10-refusal`, a copy of the Dec 8 backup, O2-01-09 was still Dispatched. Selecting TONU alone did not validate. Enter in the unchanged load-number field triggered pre-save validation: **“Enter the TONU fee first”**. Canceled without clicking Save. All 100 load documents were unchanged. [Browser event and UI crops](QA-EVIDENCE/L10-fixes/refusal-proof.jpg) / [verification](QA-EVIDENCE/L10-fixes/verification.json). The native alert auto-dismissed; the image is not a native dialog screenshot.

## 3. Owner-operator recovery and carry | PASS on mechanics; primary payoff blocked

Reports > Settlement Management > Driver Settlements. Checked existing rows and selected only unpaid lines. For the first recovery, the custom range Jan 5 to Dec 6 captured all eligible fuel through the cutoff, while only the single unpaid Jan 6 load per operator was selected. Each subsequent selection was a single unpaid delivery week. No manual deductions changed. Confirmed the negative-net questions with OK. Example: `Net is -$24197.70. Save this settlement with $0.00 paid and carry $24197.70 to the next settlement?` The browser accepted the confirmation; linked screenshots show previews and resulting Paid rows, not native prompt pixels.

| Driver, delivery week | Settlement | Gross | Fuel | Insurance | Prior balance | Net paid | Carry out | Evidence |
|---|---|---:|---:|---:|---:|---:|---:|---|
| O2 W02 | ST-2026-1488 | $1,700 | $25,620.78 | $276.92 | $0 | $0 | $24,197.70 | [Preview](QA-EVIDENCE/L10-fixes/03-O2-w02-preview.jpg) / [Paid](QA-EVIDENCE/L10-fixes/03-O2-w02-paid.jpg) |
| O4 W02 | ST-2026-1489 | $1,760 | $24,978.59 | $276.92 | $0 | $0 | $23,495.51 | [Preview](QA-EVIDENCE/L10-fixes/03-O4-w02-preview.jpg) / [Paid](QA-EVIDENCE/L10-fixes/03-O4-w02-paid.jpg) |
| O2 W03 | ST-2026-1490 | $5,600 | $0 | $276.92 | $24,197.70 | $0 | $18,874.62 | [Preview](QA-EVIDENCE/L10-fixes/03-O2-w03-preview.jpg) |
| O4 W03 | ST-2026-1491 | $5,780 | $0 | $276.92 | $23,495.51 | $0 | $17,992.43 | [Preview](QA-EVIDENCE/L10-fixes/03-O4-w03-preview.jpg) |
| O2 W05 | ST-2026-1492 | $250 | $0 | $276.92 | $18,874.62 | $0 | $18,901.54 | [Preview](QA-EVIDENCE/L10-fixes/03-O2-w05-preview.jpg) |

All 48 O2 and 50 O4 fuel entries were previously unlinked and now point to the correct first settlements: **$50,599.37** once. Subsequent previews showed “Balance carried from earlier settlement” and the new records linked to their predecessors. Insurance was $276.92 per new O/O settlement, including catch-up weeks with an existing paid row; this is not a finding that historical insurance was charged only once per calendar week.

**Date discrepancy:** The list showed Jan 5 to Dec 6 for the two first rows. The saved start and end both equal Jan 6, the selected load date. Of 98 recovered charges, 93 postdate that stored end (46 O2 and 47 O4). Recovery used the selected range rather than the stored period. This was not a normal January-only fuel recovery.

**Remaining primary limits:** [O4 W05](QA-EVIDENCE/L10-fixes/03-O4-w05-disabled.jpg) showed $0 gross, $17,992.43 prior balance, $276.92 insurance and a projected $18,269.35 carry but disabled Generate. No settlement was created for that load. The other eligible weeks were already paid. No earlier paid rows were changed or replicated to force payoff. The open balances are $18,901.54 and $17,992.43, not payments.

### Isolated payoff through zero | PASS

The earlier prebilling copy (`demo-l10-payoff`, same revision) had genuinely unpaid weeks and different open fuel totals, O2 $33,034.51 and O4 $32,869.49. It was separate from all primary totals. Using the same UI, advanced through unpaid weeks in order, skipping weeks already covered. The [20-row ledger](QA-EVIDENCE/L10-fixes/payoff/weekly.csv) checks every carry link and $276.92 insurance charge. Each of 18 follow-up previews showed the prior amount. All 18 negative results saved $0 net. All 461 pre-existing settlements and all 467 at the mid-run checkpoint compared unchanged after completion. No post-cutoff load changed.

* [O2 W11](QA-EVIDENCE/L10-fixes/payoff/03-O2-w11-preview.jpg): $3,556.40 gross less $1,659.27 carried and $276.92 insurance = [$1,620.21 paid](QA-EVIDENCE/L10-fixes/payoff/03-O2-w11-paid.jpg).
* [O4 W47](QA-EVIDENCE/L10-fixes/payoff/03-O4-w47-preview.jpg): $4,786.32 less $2,409.65 carried and $276.92 insurance = [$2,099.75 paid](QA-EVIDENCE/L10-fixes/payoff/03-O4-w47-paid.jpg).
* [Reloaded Analytics](QA-EVIDENCE/L10-fixes/payoff/payoff-drivers.jpg) showed $0.00 carried for both. This earlier copy is a payoff test only, not the year-end coverage report.

## 4. Catch-up payroll | PASS for the requested 33 + 42

Compared the prior [missing-line checklist](QA-EVIDENCE/L10-year/payroll-evidence/unsettled-by-load.csv) with the [final links](QA-EVIDENCE/L10-fixes/line-coverage.csv). All 33 delivered driver loads ($41,910 gross) and all 42 dispatcher lines ($5,400) have exactly one matching Paid settlement and correct reverse link. D1: [20 lines, $4,300](QA-EVIDENCE/L10-fixes/04-D1-w03-paid.jpg). D2: [22 lines, $1,100](QA-EVIDENCE/L10-fixes/04-D2-w03-paid.jpg). The prior list also included three TONUs outside the 33. O2 and [O3](QA-EVIDENCE/L10-fixes/04-O3-w05-paid.jpg) were settled at $250 gross each. O3 carried $26.92. O4's zero-gross TONU is the only unmatched item in that broader list.

[29 new Paid settlements](QA-EVIDENCE/L10-fixes/new-settlements.csv): 21 driver rows ($42,410 gross, $25,721.30 net) and eight dispatcher rows ($5,400 net). The reloaded export contained 613 records. All 584 starting settlements, including the ten pending W50 rows, matched field for field. No dated load after Dec 6 changed.

[Analytics Dashboard > Drivers, Jan 1 to Dec 6](QA-EVIDENCE/L10-fixes/04-drivers-cutoff.jpg): **1,111 of 1,111**, all ten show $0.00 not settled yet. This report excludes TONUs from its load denominator. Each Net paid so far value matched the sum of paid settlement nets through cutoff, without counting the carry as paid. [Table screenshot](QA-EVIDENCE/L10-fixes/04-drivers-table.jpg).

| Driver | Settled | Not settled yet | Net paid so far | Carried to next |
|---|---:|---:|---:|---:|
| OD QA | 112 of 112 | $0.00 | $242,136.00 | $0.00 |
| O4 QA | 111 of 111 | $0.00 | $145,378.71 | -$17,992.43 |
| O3 QA | 109 of 109 | $0.00 | $180,464.78 | -$26.92 |
| O2 QA | 110 of 110 | $0.00 | $130,839.13 | -$18,901.54 |
| O1 QA | 111 of 111 | $0.00 | $181,801.48 | $0.00 |
| C4 QA | 112 of 112 | $0.00 | $55,911.20 | $0.00 |
| C5 QA | 110 of 110 | $0.00 | $52,560.35 | $0.00 |
| C3 QA | 113 of 113 | $0.00 | $72,828.20 | $0.00 |
| C2 QA | 111 of 111 | $0.00 | $32,601.37 | $0.00 |
| Chris One | 112 of 112 | $0.00 | $46,592.32 | $0.00 |

## 5. Monthly report agreement | FAIL for exact net, PASS for insurance and CSV content


**Net matched in 8 of 11 months.** The unit sum was $0.01 higher in July and September and $0.01 lower in October. O/O insurance recovery and revenue matched in all 11 months. Each month had 10 units plus one Unassigned row. Rechecking both reports reproduced every net and recovery figure.

| Month | Unassigned¹ | Unit net sum | P&L net | Net gap | Unit recovered | P&L recovered | Recovery gap |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Jan [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-jan.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-jan.jpg) | -$24,059.00 | $7,921.35 | $7,921.35 | $0.00 | $3,746.12 | $3,746.12 | $0.00 |
| Feb [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-feb.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-feb.jpg) | -$2,270.00 | $36,252.03 | $36,252.03 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| Mar [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-mar.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-mar.jpg) | -$1,850.00 | $33,790.41 | $33,790.41 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| Apr [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-apr.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-apr.jpg) | -$1,947.59 | $26,170.40 | $26,170.40 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| May [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-may.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-may.jpg) | -$1,850.00 | $28,399.06 | $28,399.06 | $0.00 | $5,538.40 | $5,538.40 | $0.00 |
| Jun [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-jun.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-jun.jpg) | -$1,850.00 | $28,874.06 | $28,874.06 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| Jul [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-jul.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-jul.jpg) | -$2,153.74 | $29,946.84 | $29,946.83 | $0.01 | $4,430.72 | $4,430.72 | $0.00 |
| Aug [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-aug.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-aug.jpg) | -$1,850.00 | $25,471.84 | $25,471.84 | $0.00 | $5,538.40 | $5,538.40 | $0.00 |
| Sep [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-sep.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-sep.jpg) | -$1,850.00 | $23,376.55 | $23,376.54 | $0.01 | $4,430.72 | $4,430.72 | $0.00 |
| Oct [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-oct.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-oct.jpg) | -$1,961.43 | $18,185.77 | $18,185.78 | -$0.01 | $5,538.40 | $5,538.40 | $0.00 |
| Nov [Units](QA-EVIDENCE/L10-fixes/finance/step5-unit-nov.jpg) [P&L](QA-EVIDENCE/L10-fixes/finance/step5-pl-nov.jpg) | -$1,850.00 | $21,582.71 | $21,582.71 | $0.00 | $4,253.80 | $4,253.80 | $0.00 |
| **Sum** | -$43,491.76 | $279,971.02 | $279,971.01 | $0.01 | $51,199.44 | $51,199.44 | $0.00 |

¹ Included in the unit net sum. Gaps = unit totals minus P&L, in cents converted to dollars. P&L credits are compared as positive recoveries. The last row sums monthly figures.

### November CSV

Clicked Export CSV once. Inspected the generated `unit-operating-2026-11.csv` in memory, not a saved spreadsheet. Its 11 data rows include Unassigned. All nine visible fields matched row by row after normalizing numeric text. The tenth field, Miles, is not shown in the UI table. Operating Income totaled $21,582.71 and O/O Insurance Recovered totaled $4,253.80.

**Import risk:** The CSV prefixes both negative income values with apostrophes (`'-1850.00`, `'-9134.39`). A spreadsheet that ignores them as text would sum $32,567.10 instead of $21,582.71. Spreadsheet import behavior was not tested.

## 6. Evidence delivery | PASS

[Evidence directory](QA-EVIDENCE/L10-fixes/) includes screenshots, the two primary ledgers and the separate payoff ledger. Only this report and its evidence are added on top of the requested merge. Raw backups, authentication data and scratch files stay local.
