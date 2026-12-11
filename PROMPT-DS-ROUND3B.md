# Prompt for DeepSeek: Round 3, part B (your items only)

Copy everything below the line and send it to DeepSeek.

---

Thanks for 17, 18 and 30. Claude is taking **05, 06 and 08** (month-close snapshots, all-or-nothing settlements and payments) on its own branch. **Do not touch** settlement generation, payments, funding or month close (`src/pages/Settlements.tsx` generate code, `addSettlement`, `addLoadsToSettlement`, `recordInvoicePayment`, `markLoadsFunded`, `updateInvoice` in `src/context/TMSContext.tsx`, `src/services/factoringFunding*.ts`, `src/services/monthClose.ts`, `src/pages/SettingsMore.tsx`).

Same branch `fix/ds-r3`, same rules as before (one commit per step, a test that fails without it and passes with it, undo check in the commit message, no em dashes, emulators only, all four checks green, no edits to `firestore.rules` or `storage.rules` yet).

Do these in order and push after each one:

**Step 1 (finish 30).** New documents are created with "create only": a write of a new record must fail if a document with that ID already exists (use a Firestore transaction that reads first, or `setDoc` without merge inside a transaction that checks `exists()`). Apply it to new loads, invoices, settlements, expenses, trips and employees. Test: creating with an ID that already exists is refused and the existing record is unchanged.

**Step 2 (check 18).** A lumper the **driver paid and the company reimburses** must still count once as a company cost: test a company driver's load with a lumper expense marked paid by the driver and reimbursed, and an O/O load with a lumper the O/O paid himself (not a company cost). Fix only if one of them is wrong.

**Step 3 (03, app side only).** Today the app loads every load, invoice, expense and funding record for every role and only hides them on screen. Change `src/context/TMSContext.tsx` and `src/services/firestoreService.ts` so:
- **driver**: loads only `loads` where `driverId` (or `driver2Id`) is the driver's own employee id (linked by `linkedUserId`), only their own trips, settlements and fuel expenses; no invoices, factoring, factoring transactions, company expenses, other employees' pay;
- **viewer**: no invoices, factoring, settlements or expenses;
- **dispatcher**: no invoices, factoring or company expenses; settlements only as today (driver settlements when the admin switch is on).
Each role's screens must still work (log in as driver, viewer, dispatcher on the emulator and go through every menu item; nothing may crash or show "This page had an error"). Tests per role on what is requested.

**Step 4 (03, data split).** Do not start until Claude says Codex's Round 2 is merged into `rules/t6t`. Then: rebase on `rules/t6t`, move pay and money fields out of the shared load document into a restricted document, add a migration that is safe to run twice, and the database rules with tests. Claude will send exact instructions for this step.

Report after each step in `FIXES-DS-ROUND3.md` (commit, test, undo check, what you checked in the browser) and push `fix/ds-r3`.
