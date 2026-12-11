# Business reports | 2026

Read-only checks in the local test UI at http://localhost:4442/. Dollar amounts are USD.

* [January baseline](baseline-jan.jpg): revenue $223,438.75, truck payments $0.00, net $5,515.61. The missing payment start date note listed all four trucks.
* [January after truck edits](step1-jan.jpg): revenue $223,438.75, truck payments $10,500.00, net -$4,984.39. The note disappeared.
* [Step 1, January through November](step1-jan-nov.jpg): truck payments $115,500.00, matching the $115,500.00 target. No missing-start note.
* [January after the TONU attempt](after-tonu-jan.jpg): revenue $223,438.75, change $0.00 from the pre-TONU January P&L. Truck payments $10,500.00; net -$4,984.39.

## Step 5: final monthly reconciliation

**Net matched in 8 of 11 months.** The unit sum was $0.01 higher in July and September and $0.01 lower in October. O/O insurance recovery and revenue matched in all 11 months. Each month had 10 units plus one Unassigned row. Rechecking both reports reproduced every net and recovery figure.

| Month | Unassigned¹ | Unit net sum | P&L net | Net gap | Unit recovered | P&L recovered | Recovery gap |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Jan [Units](step5-unit-jan.jpg) [P&L](step5-pl-jan.jpg) | -$24,059.00 | $7,921.35 | $7,921.35 | $0.00 | $3,746.12 | $3,746.12 | $0.00 |
| Feb [Units](step5-unit-feb.jpg) [P&L](step5-pl-feb.jpg) | -$2,270.00 | $36,252.03 | $36,252.03 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| Mar [Units](step5-unit-mar.jpg) [P&L](step5-pl-mar.jpg) | -$1,850.00 | $33,790.41 | $33,790.41 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| Apr [Units](step5-unit-apr.jpg) [P&L](step5-pl-apr.jpg) | -$1,947.59 | $26,170.40 | $26,170.40 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| May [Units](step5-unit-may.jpg) [P&L](step5-pl-may.jpg) | -$1,850.00 | $28,399.06 | $28,399.06 | $0.00 | $5,538.40 | $5,538.40 | $0.00 |
| Jun [Units](step5-unit-jun.jpg) [P&L](step5-pl-jun.jpg) | -$1,850.00 | $28,874.06 | $28,874.06 | $0.00 | $4,430.72 | $4,430.72 | $0.00 |
| Jul [Units](step5-unit-jul.jpg) [P&L](step5-pl-jul.jpg) | -$2,153.74 | $29,946.84 | $29,946.83 | $0.01 | $4,430.72 | $4,430.72 | $0.00 |
| Aug [Units](step5-unit-aug.jpg) [P&L](step5-pl-aug.jpg) | -$1,850.00 | $25,471.84 | $25,471.84 | $0.00 | $5,538.40 | $5,538.40 | $0.00 |
| Sep [Units](step5-unit-sep.jpg) [P&L](step5-pl-sep.jpg) | -$1,850.00 | $23,376.55 | $23,376.54 | $0.01 | $4,430.72 | $4,430.72 | $0.00 |
| Oct [Units](step5-unit-oct.jpg) [P&L](step5-pl-oct.jpg) | -$1,961.43 | $18,185.77 | $18,185.78 | -$0.01 | $5,538.40 | $5,538.40 | $0.00 |
| Nov [Units](step5-unit-nov.jpg) [P&L](step5-pl-nov.jpg) | -$1,850.00 | $21,582.71 | $21,582.71 | $0.00 | $4,253.80 | $4,253.80 | $0.00 |
| **Sum** | -$43,491.76 | $279,971.02 | $279,971.01 | $0.01 | $51,199.44 | $51,199.44 | $0.00 |

¹ Included in the unit net sum. Gaps = unit totals minus P&L, in cents converted to dollars. P&L credits are compared as positive recoveries. The last row sums monthly figures.

### November CSV

Clicked Export CSV once. Inspected the generated `unit-operating-2026-11.csv` in memory, not a saved spreadsheet. Its 11 data rows include Unassigned. All nine visible fields matched row by row after normalizing numeric text. The tenth field, Miles, is not shown in the UI table. Operating Income totaled $21,582.71 and O/O Insurance Recovered totaled $4,253.80.

**Import risk:** The CSV prefixes both negative income values with apostrophes (`'-1850.00`, `'-9134.39`). A spreadsheet that ignores them as text would sum $32,567.10 instead of $21,582.71. Spreadsheet import behavior was not tested.
