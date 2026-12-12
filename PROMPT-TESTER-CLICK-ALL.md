# Prompt for the tester: hunt for "it looks fine but it is wrong" bugs (L10)

Copy everything below the line and send it to the tester.

---

You are the L10 tester for tmsv3. This round is **testing only**. Do not fix code, do not change tests, do not change Firestore rules. Find bugs and report them with proof. The owner found these himself in a few minutes, which means the last round missed them:

1. A trip listed under **Past / Completed** whose load was still **Dispatched**, with Driver Pay **$0**.
2. Loads under **"Loads delivered in the past"** whose status is **Available**.
3. The IFTA **quarter picker** seemed stuck on Q4, so Q1 to Q3 could not be checked.
4. The **Analytics Dashboard** period could not be moved to another month.
5. The **Generate Settlement** driver dropdown could not be used.
6. Reports that looked the same after the owner was told they had changed. The cause was that the test copy was running **old code**.

Your job is to find every other bug of these same six kinds. They are listed as Hunts A to F below.

## Rules (never break)

- Emulators only. Never touch the real Firebase project `somtms-fec81`. No `firebase deploy`.
- **Never delete data.** On any Delete button, read the confirm message, then press **Cancel**.
- Push only `qa/l10`. Never merge into main.
- Settlements only through the Generate Settlement button.
- No em dashes in your report.

## Step 0: prove you are on the latest code (Hunt F)

```bash
git fetch origin rules/t6t
git merge --no-edit origin/rules/t6t
npm ci
```

Keep your `emulator-data`. Start with `npm run emulators:l10`, then `npm run dev:l10`, and open http://localhost:4442. Then check these three things:
- `git log --oneline -1 origin/rules/t6t` and `git log --oneline -1` (both must contain the same latest T6t commit).
- On the Trips page, a past trip with an undelivered load says **Late: not delivered**.
- Reports > Quarterly IFTA, Q4 2026 with no Q4 loads, says **No miles in Q4 2026**.

If any of these fails, stop and report "OLD CODE" with the screenshot. Every later result would be worthless.

## Hunt A: the label says one thing, the data says another

For every list, tab, badge and heading that groups or names things (Past, Completed, Delivered, Paid, Invoiced, Pending, Overdue, Late, Ready to file, Today, Future), open at least 5 items under it and check that each item's real status agrees with the heading.
- Trips: every tab (All, Today / In Progress, Future, Past / Completed, Cancelled). Open each trip and compare the trip badge with the status of every load inside it.
- Loads: every tab (All, delivered in the future, today, in the past). Any Available, Dispatched or In transit load with a past date must show **Late: not delivered**.
- Invoices and Account Receivables: Paid, Partial, Overdue and Factored. Compare with the payments recorded.
- Settlements: Pending, Processed and Paid. Compare with the loads inside.
- Dashboard tiles and counts: click each tile and count the rows it leads to. The tile number must equal the rows.

## Hunt B: the same number on two screens

Pick 5 loads, 3 drivers and 1 month. For each, write down the number on every screen where it appears: Load view, Trip view, Invoice, Settlement, Dispatch Board, Driver profile, P&L, Analytics Dashboard, Company Overview, Driver report, Dispatcher report, Customer report, IFTA and IRP. Every number that should match must match, to the cent. Watch especially for **$0** or blank where a real amount exists (like Driver Pay $0 on a trip).

## Hunt C: pickers and filters that do not really move

For every date, period, quarter, year, month, week, page, per-page, sort, search and filter control on every page and every report:
1. Change it to every option, and use the arrows in both directions.
2. Record the key number before and after. If the number does not change when the data says it should, that is a bug.
3. Check that the report period shown in the heading also changed.
4. Go to a month or quarter with data (January 2026) and to one without any. The empty one must say it is empty, never "ready" or "complete".

Cover IFTA (all 4 quarters and 2 years), IRP, P&L, Tax, Analytics Dashboard (every option, including Select Month with both arrows and Custom Date Range), Settlements week picker, Expenses period, and the Loads and Trips date tabs.

## Hunt D: dropdowns and buttons that cannot be used

In every form and dialog (Add Load, Edit Load, Add Trip, Generate Settlement, Add Expense, Invoice, Record Payment, Driver, Truck, Settings):
- Open every dropdown. It must list real choices (for example every active driver) and the choice must stick after you click it.
- Try it with the mouse **and** with the keyboard (Tab, arrow keys, Enter).
- Every button must do something visible. A button that is greyed out must say why, or the reason must be obvious.
- Do it as admin, dispatcher and accountant. A dropdown that works for one role and is empty for another is a bug unless the role should not have it.

## Hunt E: status steps along the whole lifecycle

Take 10 loads from booking to paid, using only the app: Available, Dispatched, In transit, Delivered, BOL, Invoiced, Paid, then a driver settlement. After **each** step, check the trip badge, the Loads tab it sits in, the Dispatch Board, the invoice, the settlement eligibility, the dashboard counts and the P&L. Write down any screen that did not follow the step. Then try the steps out of order, for example Invoice before Delivered, or Cancel a delivered load as dispatcher. Each must be refused with a clear message.

## Report

Write `QA-L10-HUNT.md` on `qa/l10`, commit and push at least every 2 hours. Put screenshots in `QA-EVIDENCE/L10-hunt/`.

Start with a short summary: bugs found per hunt (A to F), and how serious they are (money wrong, security, cannot work, misleading, looks).

Then one row per bug:

| # | Hunt | Role | Page | Steps to repeat | Expected | Actual | Load/driver numbers | Screenshot |
|---|---|---|---|---|---|---|---|---|

Also list every check that **passed** in a second, shorter table, so the owner knows what was covered. "I clicked it and it worked" with no numbers is not a pass. Every pass needs the value you checked.
