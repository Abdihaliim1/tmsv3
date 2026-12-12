# L10 QA test plan: one full year of data, every sector

Branch: `rules/t6t`. Test environment: local Firebase emulators only.

## 0. Rules for the tester (read first)

1. **Never delete any data.** Do not delete loads, drivers, invoices, settlements or expenses, and do not delete the `emulator-data` folder. The owner will check the data by hand after you finish. If you enter something wrong, fix it with Edit, or cancel the load, and write it in the bug log.
2. **Emulators only.** Never log in to, connect to or deploy to the real project `somtms-fec81`. Never run `firebase deploy`. The red bar "TEST MODE, Firebase Emulators" must show at the top of every page. If it does not, stop and tell the owner.
3. **Save your work every day.** The data is kept only when the emulators stop cleanly:
   - Stop them with **Ctrl+C once** in the emulator window and wait for "Export complete".
   - Do not close the window or shut down the computer while they run.
   - After each day, copy the whole `emulator-data` folder to a backup folder named with the date, for example `emulator-data-backup-2026-12-09`.
4. **Settlements only with the Generate button.** Never make a settlement any other way.
5. Log every problem in the bug log (section 9), with the load number, what you expected, what you saw, and a screenshot.

## 1. Start the app (on the tester's computer)

Needs Node 20 or newer, Java 17 or newer (for the emulators), and Git.

First time only:

```bash
git clone https://github.com/abdihaliim1/tmsv3.git
```

```bash
cd tmsv3
```

```bash
git checkout rules/t6t
```

```bash
npm ci
```

```bash
npm install -g firebase-tools
```

The L10 commands use their own ports (app 4442, Firestore 8185, Auth 9399, Storage 9299), so they can run while another copy of the app uses the standard ports.

Every day, window 1 (keeps the data in the `emulator-data` folder):

```bash
npm run emulators:l10
```

First day only, window 2, after window 1 says "All emulators ready". This makes the logins and an empty company. It adds no loads:

```bash
npm run seed:clean:l10
```

Every day, window 2 (the app):

```bash
npm run dev:l10
```

Open http://localhost:4442 in the browser.

Logins (password `Test123!` for all, emulator only):

| Login | Role |
|---|---|
| admin@test.local | Admin (use this to enter data) |
| dispatcher@test.local | Dispatcher |
| accountant@test.local | Accountant |
| driver@test.local | Driver |
| viewer@test.local | Viewer |
| other-admin@test.local | Admin of another company (must never see Test Company data) |

## 2. Set up the company (day 1, as admin)

1. Settings: company name, address, phone, factoring fee **2.5%**.
2. Settings > IFTA rates: pick each quarter (Q1, Q2, Q3, Q4 of 2026) and enter rates for every state you drive in. Use different rates per quarter so you can see the right quarter is used, for example TX 20.00 in Q1 and TX 21.00 in Q2.
3. Settings: leave "New drivers get the TONU fee" on.
4. Customers/brokers: make 5 brokers. Broker B5 pays slowly (use it for partial and overdue invoices).
5. Factoring company: one factor at 2.5%.
6. Trucks: 6 company trucks (T101 to T106) and 4 owner-operator trucks (O201 to O204, ownership "owner operator"). Trailers: 10.

## 3. People

### 2 dispatchers

| Name | Commission |
|---|---|
| Dispatcher D1 | 10% of load (percentage) |
| Dispatcher D2 | $50 per load (flat fee) |

### 10 drivers

| # | Name | Type | Tax | Pay | Truck | Dispatcher | Notes |
|---|---|---|---|---|---|---|---|
| 1 | C1 | Company | W-2 | $0.60 per mile | T101 | D1 | |
| 2 | C2 | Company | W-2 | $350 flat per load | T102 | D1 | |
| 3 | C3 | Company | 1099 | 30% of load | T103 | D1 | |
| 4 | C4 | Company | 1099 | $0.65 per mile | T104 | D1 | "Driver gets TONU fee" **off** |
| 5 | C5 | Company | W-2 | 28% of load | T105 | D2 | |
| 6 | O1 | Owner operator | none | 88% of load | O201 | D2 | weekly insurance $100 |
| 7 | O2 | Owner operator | none | 85% of load | O202 | D2 | company buys fuel, taken back in settlement |
| 8 | O3 | Owner operator | none | 90% of load | O203 | D2 | maintenance taken back |
| 9 | O4 | Owner operator | none | 88% of load | O204 | D2 | insurance and fuel taken back |
| 10 | OD | Owner driver | see note | see note | T106 | D1 | see note |

**Owner driver (OD):** the company owner who drives a company truck and sets his own pay. The "Owner driver" option (no W-2 tax, and an optional "take off the dispatch fee") is being built on branch `rules/owner-driver`. Until it is merged, set OD up as a **Company driver, 1099, 100% of load**. Test OD again when that branch is merged: no tax, 100% pay, and the dispatch fee taken off when that box is on.

The login driver@test.local is not linked to these drivers. To test the driver view, link driver@test.local to driver C1 in the employee record.

## 4. Loads: how many and what kind

- **10 loads per driver per month, January 2026 to December 2026.** That is 120 loads per driver and **1,200 loads** in all. If you stop at October, it is 100 per driver (1,000 loads).
- You may enter loads by hand or with Import (Import page, Loads). Enter at least the first month of each driver by hand, so the Add Load dialog gets tested. Keep the import files in a folder named `qa-import-files`.
- Load numbers: `<driver>-<month>-<nn>`, for example `C1-01-03` is C1, January, load 3. This makes checking easy.

Each driver, each month, use this mix of 10 loads:

| Load | What to enter |
|---|---|
| 01 to 05 | Normal load: rate between $1,200 and $3,000, FSC, miles 400 to 1,200, two states |
| 06 | Same, plus **detention** $75 to $150 |
| 07 | Same, plus **layover** (days x rate) |
| 08 | **Lumper**. Odd months: paid by company. Even months: paid by broker |
| 09 | **Multi-stop**, made in Load Planner with 2 pickups or 2 deliveries in 3 states, then dispatched as a trip |
| 10 | Months 3, 6, 9, 12: **TONU** with a $250 TONU fee. Other months: a normal load |

Extra cases, once each across the year:
- 3 loads cancelled before delivery.
- 1 delivered load that the **admin** cancels, and the same thing tried by the **dispatcher** (must be refused).
- 2 loads where the driver is changed after dispatch (the truck and pay must follow the new driver).
- 1 empty move per month for C1 (Trips, Add Empty Move).

Status by month:

| Months | Status to reach |
|---|---|
| January to September | Delivered, invoiced, paid |
| October and November | Invoiced. Some fully paid, some part paid, some unpaid and past due (use broker B5) |
| December | Mix: 3 In Transit, 3 Dispatched, 4 Delivered and not invoiced |

Factoring: invoice about half the loads through the factor. Mark them funded in batches, some with "Mark All Pending Funded".

Expenses per month:
- Fuel for every truck each week, with state, gallons and amount (needed for IFTA).
- Truck insurance, maintenance, tolls, and office costs.
- For owner operators, mark the expenses the company paid for them, so they are taken back in their settlements.

Settlements:
- Every week, use **Generate Settlement** for each driver and each dispatcher.
- Process and pay all weeks through November. Leave December pending.

## 5. Math checks, sector by sector

Keep a spreadsheet next to the app and work out the expected number yourself first. Then compare. Check **at least 2 drivers of each type in every month**, plus every special load (detention, layover, lumper, TONU, multi-stop).

### 5.1 Load totals

- Load total = rate + FSC + detention + layover + lumper + other.
- **TONU load total = TONU fee + detention + layover only.** No rate, no FSC. Example: rate $2,000, FSC $150, TONU fee $250, detention $50 means a total of **$300**.
- Edit a TONU load and save it without changes: the TONU fee must still be there.

### 5.2 Driver pay

| Pay type | Formula | Example |
|---|---|---|
| Per mile | miles x rate per mile + detention + layover | C1: 500 mi x $0.60 = $300, plus $75 detention = **$375** |
| Flat | flat amount + detention + layover | C2: $350 + $0 = **$350** |
| Percentage | % x (rate, plus FSC only if the driver is set to get FSC) + detention + layover | O1: 88% x $2,000 = **$1,760** |
| TONU | TONU fee once + detention + layover | C1 TONU: **$250**. C4 (TONU off): **$0** plus detention and layover |

Rules:
- Detention and layover go 100% to the driver.
- Lumper is pass-through: it is not driver income.
- The TONU fee is paid **once**, never twice.

### 5.3 W-2 tax (company W-2 drivers only)

17.15% of gross pay, made of federal 7.5%, state 2%, social security 6.2% and medicare 1.45%. Each part is rounded to the cent.

Example: gross $375.00. Federal $28.13 + state $7.50 + social security $23.25 + medicare $5.44 = **$64.32**. Net is $310.68.

1099 drivers and owner operators must show **no tax**.

### 5.4 Dispatcher commission

- D1: 10% of each load. D2: $50 per load.
- **A TONU load gives the dispatcher $0.**
- A cancelled load gives $0.

### 5.5 Settlements

- Only **one pending settlement per driver per week**. Generating again for the same week must ask to add the loads to the existing one.
- Processed and paid settlements **never change**, even if you edit a load afterwards. Try it and check.
- Settlement numbers are never reused, even after a pending settlement is deleted (you may not delete, so just check that numbers only go up).
- Owner operator deductions (insurance, fuel, maintenance) appear and match the expenses.
- The settlements list Deductions column shows W-2 tax and lumper.
- The settlement PDF prints, and its lines add up to the net.

### 5.6 Invoices and A/R

- Invoice total = the sum of its load totals.
- Partial payments: pay $40, then $60. Both must stay, and the balance must drop each time.
- The invoice PDF shows Payments Received and **Balance Due** after a part payment.
- A part-paid invoice past due shows "OVERDUE, PART PAID".
- A/R aging buckets (current, 30, 60, 90+) add up to the total outstanding.
- A paid invoice has no Delete in its menu.

### 5.7 Factoring

- Fee = 2.5% of the invoice total. A broker-paid lumper is included in the base (this is correct).
- A funded factored invoice counts as **paid**.
- A part-funded invoice shows the right balance.

### 5.8 Profit and loss (every month, and each quarter)

- Revenue uses the local date only (a load delivered on the 31st stays in that month).
- TONU loads count in revenue (fee + detention + layover).
- Expenses the company paid for an owner operator and took back in a settlement **drop out** of the P&L.
- O/O insurance taken in settlements lowers the insurance cost.
- Broker-paid lumper is shown on its own line.
- The 12 months must add up to the year, and 3 months to each quarter.
- Export the P&L to CSV and check that a loss is a negative number.

### 5.9 IFTA (each quarter)

- Only company trucks with company drivers count. **Owner operator loads and their fuel are not in company IFTA.**
- Each quarter uses **its own** rate table. Check that Q2 uses the Q2 rates, not the Q1 rates.
- A quarter with no rates shows "INCOMPLETE, DO NOT FILE".
- Taxable gallons = state miles / fleet MPG. Tax due = (taxable gallons minus tax-paid gallons) x rate.
- Empty moves count.

### 5.10 IRP and state miles

- A multi-stop load gives miles to **every** stop state. Example: TX to OK to KS over 900 miles gives TX 225, OK 450, KS 225.
- An **In Transit** load is filed by its **pickup date**. Other loads are filed by delivery date.
- Total state miles match the total load miles plus empty moves.

### 5.11 Dashboard

- The monthly revenue chart matches the P&L revenue for each month.

## 6. Roles and security

Log in as each role and try the actions below:

| Role | Must be able to | Must NOT be able to |
|---|---|---|
| Admin | everything, cancel a delivered load | |
| Dispatcher | add and edit loads and trips, read reports | cancel a delivered load, delete loads or trips, make invoices or settlements |
| Accountant | invoices, payments, settlements, expenses | add or edit loads and trips |
| Driver | see own loads and settlements | see other drivers' loads, edit anything |
| Viewer | look at pages | change anything, open Reports by typing the URL |
| other-admin | own company | see any Test Company data |

## 7. Other checks

- Import: re-import the same file. It must not make duplicate loads, and skipped rows must be listed.
- Export: every export opens in Excel. Names starting with `=`, `+` or `-` do not run as formulas.
- PDFs (invoice, settlement, P&L) all print on paper, letter size, with nothing cut off.
- Dialogs: try to save an empty load or expense. The dialog must list the missing fields in red; there should be no browser pop-up.
- Phone width: open the app at phone size and add one load.
- Speed: with all 1,200 loads in, the Loads page should open in a few seconds.

## 8. When you finish

1. Stop the emulators with Ctrl+C and wait for "Export complete".
2. Make a final backup copy of the `emulator-data` folder.
3. Send the owner the bug log, the spreadsheet with your expected numbers, and the backup folder.
4. **Do not delete anything.**

## 9. Bug log template

| # | Date | Login | Page | Load / invoice / settlement no. | Steps | Expected | Actual | Screenshot |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
