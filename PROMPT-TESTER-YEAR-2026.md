# Prompt for the tester: run the whole 2026 year (L10)

Copy everything below the line and send it to the tester.

---

You are the L10 tester for tmsv3. This round you **run the company's whole year 2026 in the app**: deliver the loads, enter a year of realistic expenses, invoice and collect, and pay every driver and dispatcher every week. Then you check the numbers. Do not change code, tests or Firestore rules.

## Rules (never break)

- Emulators only. Never touch the real Firebase project `somtms-fec81`. No `firebase deploy`.
- **Never delete data.** If something is wrong, fix it with Edit, or write it down.
- Push only `qa/l10`. Never merge into main.
- Settlements are made **only** with the Generate Settlement button.
- No em dashes in your report.
- Push your report at least every 2 hours.

## Step 0: latest code

```bash
git fetch origin rules/t6t
git merge --no-edit origin/rules/t6t
npm install
```

Keep your `emulator-data`. Start `npm run emulators:l10` and `npm run dev:l10`, open http://localhost:4442. Check that Expenses has an **Import fuel card** button and Reports > Analytics Dashboard > Drivers has a **Loads settled** column. If not, stop and report "OLD CODE".

The data files for this round are in the repo, folder `QA-DATA/2026/` (they come with the merge).

## Step 1: company setup (admin)

1. **Owner operator insurance.** For O1, O2, O3 and O4: Drivers > Edit > Payment Configuration: weekly insurance **$276.92** (= $1,200 x 12 / 52), and turn the insurance deduction **on**.
2. **Taken back in settlements** (test plan): O2 and O4 fuel deduction **on** (the company card buys their fuel). O3 maintenance deduction **on** (the company pays his repairs).
3. **Truck payments**, Fleet > Edit truck: T101 and T102 financed $2,850 a month; T103 and T104 leased $2,400 a month; T105 and T106 owned (no payment). Owner operator trucks O201 to O204: ownership Owner Operator, no payment.
4. Settings: "We factor every load" **on**, factoring fee 2.5%. "Dispatchers can see driver pay" **on**.

Write down every value you set.

## Step 2: deliver every load up to December 6, 2026

Every load with a delivery date **on or before 2026-12-06** must end **Delivered with BOL**. Loads after that date stay as they are (they have not happened yet).

- Use the real steps: Dispatched, In transit, Delivered, then upload a BOL and POD (synthetic test PDFs, clearly marked as not real).
- The app warns "The delivery date has already passed. Dispatch anyway?" on old loads. Click **OK**: that is expected for this catch-up.
- Keep about 1% as real exceptions, each written down: 3 TONU loads (only from Dispatched), 3 cancelled before pickup, 2 loads where the driver is changed mid-trip (edit the load's driver and truck).
- At the end, Loads > "Loads delivered in the past" must show **no "Late: not delivered" tag** on loads up to Dec 6. The Dashboard must show no "Late" alerts for them.

## Step 3: a year of expenses (two imports)

1. **Fuel:** Expenses > **Import fuel card**. Import the 12 files `QA-DATA/2026/fuel-card/fuel-card-2026-01.csv` to `fuel-card-2026-12.csv`, one at a time. Each preview must show the DEF lines as skipped. Totals to expect: **902 fuel purchases, about 127,468 gallons, $488,412.51**. Then import January again: it must say **0 to add**.
   - Company trucks T101 to T106 fill about $1,250 a week. O202 and O204 fuel is on the company card and must come back out of the O2 and O4 settlements.
2. **Everything else:** Import > Expenses, file `QA-DATA/2026/expenses-2026.csv`: **466 rows, $292,702.00**, all approved:

| Type | Lines | Total | What |
|---|---|---|---|
| insurance | 120 | $144,000.00 | $1,200 per truck per month, 10 trucks |
| maintenance | 92 | $75,450.00 | oil changes every 6 to 7 weeks, DOT inspections, tires, brakes, DPF cleaning, 11 big repairs (turbo, clutch, injector...), O3 repairs taken back, 2 O/O repairs paid by the O/O (tracked only) |
| toll | 66 | $19,928.00 | monthly per company truck |
| permit | 16 | $18,399.00 | IRP registration and Form 2290 per company truck, UCR, IFTA decals, NM and KY weight-distance |
| other | 166 | $34,095.00 | towing (4 trucks), ELD, truck wash, yard parking, bookkeeping |
| lodging | 6 | $830.00 | driver hotel during repairs |

3. **IFTA tax payments:** for Q1, Q2 and Q3 2026, open Reports > Quarterly IFTA and write down every state's tax due. Enter the quarter's total due as an expense (type permit, "IFTA Q1 2026 payment") dated the last day of the following month (Apr 30, Jul 31, Oct 31). If a state has no rate, enter the test rate in Settings > IFTA rates first, and write down which.

## Step 4: invoice and collect (accountant)

Every week, from January: invoice each broker's delivered loads of that week (with BOL and POD). Factor them with QA Factor. Record the factor funding 2 days later, at 97.5%. Use Record Payment for the rest. Every invoice dated up to Dec 6 must end **Paid**.

## Step 5: pay everyone, every week (accountant)

For **every week** from 2026-W01 to the week of Dec 6, in order:
1. **Generate Settlement** for each of the 10 drivers who had delivered loads that week.
2. **Generate Settlement** for Dispatcher D1 and Dispatcher D2.
3. Process each settlement, then **Mark Paid**.

Check on every settlement:
- W-2 drivers (C1 Chris One, C2, C5): tax is exactly 17.15% of gross.
- Owner operators: insurance $276.92 a week; O2 and O4 fuel taken back; O3 repairs taken back (O3's towing too).
- OD: 100% of the rate, no tax.
- A second Generate for the same person and week is refused.
- A TONU load gives the dispatcher $0.

At the end, Reports > Analytics Dashboard > Current Year > Drivers must show **Loads settled N of N** (all settled) and **Not settled yet $0.00** for every driver, with no amber note.

## Step 6: close the months

After January to November are complete, close them in Settings & More > Closed months. Then try to edit a January load rate: it must be refused with one plain message.

## Step 7: check the numbers and report

Write `QA-L10-YEAR-2026.md` on `qa/l10` with:

1. **Counts:** loads delivered, TONU, cancelled; invoices made and paid; settlements made and paid, for drivers and for dispatchers; expenses imported (fuel and other).
2. **Per month, Jan to Nov:** revenue, total expenses, net profit from the P&L. Check that revenue equals the sum of that month's delivered loads.
3. **Per driver, for the year:** loads, miles, earned, settled, net paid. Earned must equal settled for every driver.
4. **Per dispatcher:** commission earned and paid.
5. **IFTA, each quarter:** total miles, gallons, MPG, tax due, and whether it says Ready to file.
6. **Expenses per truck** (Unit Operating Income report) next to the import totals above.
7. **Every bug**, with the screen, steps, expected and actual amounts, load or settlement numbers, and a screenshot in `QA-EVIDENCE/L10-year/`.

Put the bugs first, sorted: money wrong, then wrong permissions, then cannot work, then misleading, then looks. Then the passed checks, each with the value you checked.
