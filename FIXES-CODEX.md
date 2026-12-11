# Codex fixes for Rounds 1 and 2

**Review branch** [fix/codex-r1-r2](https://github.com/Abdihaliim1/tmsv3/tree/fix/codex-r1-r2) from [rules/t6t at 09561bb7](https://github.com/Abdihaliim1/tmsv3/commit/09561bb7eac5288c734648281d9e5db5448fd87c). Each finding has its own commit. Separate commits contain the emulator replay and this report. All application writes during browser verification used the demo emulators. No live project access, deployment or merge.

## Payroll decisions

- For a company driver, calculate the final net after taxes and deductions. Refuse a negative net unless an entered cash advance covers the entire deficit. Confirm the advance before saving. That balance is recorded once and does not create a second deduction next week.
- For an owner operator, confirm the shortfall, save zero paid, and carry the balance to the next eligible settlement. Adding loads recalculates only the pending week. If a later week already used that balance, the app stops the edit for review.
- Review old settlements with missing net pay, unmatched advance records, or incomplete load or carry details. No historical amounts were rewritten. The application requires an explicit advance. Rules check matching stored figures but cannot verify whether cash changed hands.

## Existing test expectations changed

**19 | firestoreSaveT3c.test.ts** Two old assertions permitted a missing version or a blind offline overwrite. Both now require refusal.

**02 | ReceiptDraft.round1.test.tsx** The receipt test added in Round 1 expected a reusable download URL. It now expects an authenticated company path. The draft and upload race assertions remain.

**20 | cancelDelivered.t6t.test.ts and t6tAccountant.rules.test.ts** The dispatcher case previously allowed Delivered to Invoiced. Two accountant cases permitted reversing Invoiced or Paid to Delivered by changing status alone. All three actions now require refusal. An admin can unlink an invoiced load only as part of removing its unpaid invoice.

**Fixture changes only** Five older policy suites now seed membership roles. The fuel fixture includes the driver's assigned truck. The demo browser seed provides a truck and skips prebuilt settlements. The invoice date fixture uses a synchronous seed mock. These fixture updates do not change expected results.

## Round 1

Tests stayed in place while the implementation for each finding was removed and restored. The counts are for the named tests at that commit. Some tests already passed on the parent. Test names omit the .test.ts or .test.tsx suffix.

| Finding | Commit | Change | Regression tests | Undo | Restored |
| --- | --- | --- | --- | --- | --- |
| 07 | [e2027a079](https://github.com/Abdihaliim1/tmsv3/commit/e2027a079b7e4f669534fc16348490cd0672fc97) | Recalculate a pending week with the original carry deducted once. Stop if a load or carry amount is missing, or if a later week already consumed the balance. | `settlementCarry.round1` | 8 failed | 8 passed |
| 09 | [6892771ea](https://github.com/Abdihaliim1/tmsv3/commit/6892771eac5dff9a24cc000a350eeb83c408f7a5) | Create linked TONU invoices and require payment through the invoice. Use the fee plus detention and layover, with the legacy rate fallback. | `tonuPosting.round1`, `Loads.t6r`, `TonuInvoices.round1`, `loadProfit` | 9 failed | 15 passed |
| 10 | [43117918e](https://github.com/Abdihaliim1/tmsv3/commit/43117918e65b2a23d8b583cbf816fb62dc41f71e) | Validate public Firebase settings, target project and emulator flag before building a release image. Keep the deployment workflow manual. | `releaseSettings` | 11 failed | 11 passed |
| 11 | [6a0128a64](https://github.com/Abdihaliim1/tmsv3/commit/6a0128a64bd21896ac0a061fdb05d86075f30cb8) | Preserve TONU identity after billing. Keep pickup-period revenue and exclude undriven miles. This supports 09. | `TonuBillingReports.round1` | 8 failed | 9 passed |
| 12 | [85cb959d0](https://github.com/Abdihaliim1/tmsv3/commit/85cb959d046f5527c50630f477f93c792171fed0) | Give each CSV occurrence a stable company-scoped import key. Reject retries and competing writes while preserving distinct duplicate lines in the original file. | `ExpenseImport.round1`, `importExpenseOnce.round1` | 2 failed | 3 passed |
| 14 | [1783c3dcd](https://github.com/Abdihaliim1/tmsv3/commit/1783c3dcdcc9305499f04ba34d9d4588f0077236) | Use the final after-tax net. Block ordinary company deficits. Confirm documented cash advances and owner-operator carry separately. | `SettlementNet.round1` | 8 failed | 8 passed |
| 15 | [311d882b8](https://github.com/Abdihaliim1/tmsv3/commit/311d882b8151729b1a71f6f4c374bbd26152abaf) | Use 100% of eligible pay for an owner driver even with a stale mileage rate. Preserve already settled pay. | `Loads.t6r`, `SettlementNet.round1`, `ownerDriver.round1` | 7 failed | 18 passed |
| 16 | [f3e23b546](https://github.com/Abdihaliim1/tmsv3/commit/f3e23b546c9b689a0b74ca73a646bdd0a66f78de) | Limit net paid to paid settlements. Keep pending and processed earnings separate. | `Reports.payments` | 2 failed | 3 passed |
| 19 | [3b494ddb6](https://github.com/Abdihaliim1/tmsv3/commit/3b494ddb60d012171f098eb1a97a950a668011f2) | Send the changed load fields with the original version. Reject stale, missing-version and offline writes. | `dispatchConcurrency`, `firestoreSaveT3c` | 7 failed | 11 passed |
| 21 | [4e873a43d](https://github.com/Abdihaliim1/tmsv3/commit/4e873a43dbce88ba54de2c54a4876dfba4e9dabe) | Show an incomplete-read error and offer a retry before displaying balances. | `readFailure` | 3 failed | 3 passed |
| 22 | [f4bf51cb4](https://github.com/Abdihaliim1/tmsv3/commit/f4bf51cb4260708674ca1502657cd3b1e233f340) | Require approval before a driver fuel report affects fuel estimates or MPG. | `FuelApproval.round1` | 3 failed | 3 passed |
| 23 | [0d781208b](https://github.com/Abdihaliim1/tmsv3/commit/0d781208bf97807d1a7ffc4fbf777d86c7e3dd38) | Load the stored TONU fee in Edit Load and preserve a payable TONU with zero miles. | `EditLoadTonuFee.t6t`, `StoredTonuSettlement.round1` | 4 failed | 5 passed |
| 24 | [38048a554](https://github.com/Abdihaliim1/tmsv3/commit/38048a55473104fd0d745926b2c161afe8f26015) | Use the planner source ID or an unambiguous legacy number to identify the correct load. | `plannerStatus` | 2 failed | 2 passed |
| 25 | [9a7c52591](https://github.com/Abdihaliim1/tmsv3/commit/9a7c525915c447bf9e918de2ff1430151fc3516d) | Remove the unfinished DAT key form and replace old login examples. No credentials were rotated. | `Import.datKey`, `legacyCredentials` | 3 failed | 3 passed |
| 26 | [6d9bb9d86](https://github.com/Abdihaliim1/tmsv3/commit/6d9bb9d867fc014eccbfd5bcbe9bdfbe86191482) | Allocate invoice fees and payments in whole cents before splitting by month or unit. | `invoicePaidDate.t6t`, `loadAllocation.round1` | 7 failed | 8 passed |
| 27 | [38aa34fe9](https://github.com/Abdihaliim1/tmsv3/commit/38aa34fe90c4f2f229cb311d427717f265a385d0) | Use local calendar dates in report ranges and funding forms. | `Reports.payments`, `fundingDate.t6t` | 2 failed | 4 passed |
| 28 | [e66d319f9](https://github.com/Abdihaliim1/tmsv3/commit/e66d319f9a274322c88410562334e6209c3e5744) | Validate fuel input and prevent export of incomplete IFTA figures. | `IFTAValidation.round1` | 10 failed | 14 passed |
| 29 | [e09eecf5c](https://github.com/Abdihaliim1/tmsv3/commit/e09eecf5c6319854fe5d0906694406e9ed9537d6) | Attach the uploaded receipt only to its original draft and preserve concurrent form edits. | `ReceiptDraft.round1` | 4 failed | 4 passed |
| 31 | [0ff77d6b4](https://github.com/Abdihaliim1/tmsv3/commit/0ff77d6b47887e43116d3a6aa29d9e0b0862325d) | Apply Hosting security headers and cache only fingerprinted assets as immutable. | `hostingHeaders` | 5 failed | 5 passed |
| 32 | [697096687](https://github.com/Abdihaliim1/tmsv3/commit/6970966870cc7fdc5525b48cd6031fd9dfe0653a) | Pin Node 22.20.0 for the app, CI and container build. Run checks on the review branch. | `nodeRelease` | 3 failed | 3 passed |

For 12, the undo run failed both annual import tests and could not load the separate new helper suite without its module. With the fix, the annual file creates 466 expenses. A renamed retry leaves the count at 466. Old rows without import keys need reconciliation before a historical re-import. No existing duplicate records were removed.

For 27, the six report and funding tests also passed in both America/New_York and Pacific/Auckland. The changes in shared financial files are confined to the requested payroll, TONU, calendar and cent allocation paths.

## Round 2

The [browser replay](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989) runs the app from each finding's own tree in Chrome. The runner then runs the new policy suite, swaps only the policy file for its parent version and runs the same suite again. The undo column counts tests that failed on the parent. The restored column gives the passing total for that finding's rules. Commit messages record those results.

| Finding | Commit | Policy change | Tests | Undo | Restored | Browser roles |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | [e7f31b1e6](https://github.com/Abdihaliim1/tmsv3/commit/e7f31b1e6d67dd53bf5ee4aede99f481fe0f40f4) | Company roles come from active memberships. Global profiles are private. New users can create a viewer profile with cosmetic fields. A verified email index grants no authority. Company admins can review and suspend their own nonadmin members. Platform access requires a trusted Auth claim. | [identity.round2.rules.test.ts](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/job/150375810264) | 7 failed | 7 passed | Admin, dispatcher, accountant, driver, viewer |
| 02 | [1e71a8d0c](https://github.com/Abdihaliim1/tmsv3/commit/1e71a8d0c6b95c79caf91c8c7d37af9a5fe7f5b0) | Check active Firestore membership and role for each file operation. Deny folder listing, cross-company paths, unmatched types, executable extensions and files of 25 MiB or larger on upload or replacement. Use authenticated reads for private files. | [storage.round2.rules.test.ts](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/job/150375810422) | 8 failed | 11 passed | Admin, dispatcher, accountant, driver, viewer |
| 04 | [252da5849](https://github.com/Abdihaliim1/tmsv3/commit/252da58494e97d0c98aed8dac967aff1778a2f46) | Freeze money, carry fields, load links and expense links after processing. Only payment metadata and the change to paid can follow. Freeze paid records. Protect linked expenses and deny closed-month expense deletion. Refuse unexplained negative pay. | [finalRecords.round2.rules.test.ts](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/job/150375810312) | 49 failed | 52 passed | Admin, dispatcher, accountant, driver, viewer |
| 20 | [227e0de47](https://github.com/Abdihaliim1/tmsv3/commit/227e0de47dbbfa78d84408009689886f1e7bf3b7) | Restrict load transitions, closed-period changes, accountant billing fields and fleet deletion. Validate fuel fields, date, assigned truck and limits. Gate Board and Expenses actions. Accountants append loads by saving only the versioned link fields. | [permissions.round2.rules.test.ts](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/job/150375810215) | 15 failed | 21 passed | Admin, dispatcher, accountant, driver, viewer |

### Application regressions

| Finding | App tests |
| --- | --- |
| 01 | `tenantIdentity.round2` verifies role selection, suspension and failed server reads. |
| 02 | `privateFiles.round2`, `privateDocuments.round2` and `ReceiptDraft.round1` cover authenticated previews, legacy links and safe form updates. |
| 04 | `LegacySettlementPay.round2` verifies finalization of older records. Three of four failed without the guard. All four passed with it. |
| 20 | `Permissions.round2`, `cancelDelivered.t6t` and `accountantAppend.round2` check visible controls, status choices and versioned billing writes. Two of three append cases failed when the implementation was removed. All three passed on four successive runs after restoration. |

### What the browser verified

- The dispatcher booked a load for $1,600, attached the rate confirmation, BOL and POD, and moved the load through Dispatched, In Transit and Delivered.
- The accountant created its invoice and recorded the full $1,600 payment. This browser path used direct payment. Factoring checks were automated separately.
- The admin used Generate Settlement for the driver and dispatcher. The test checked each load link, marked each settlement processed and paid, and confirmed the net and load IDs stayed unchanged. It closed and reopened months with and without notes and checked persistence after reload.
- The driver submitted a pending fuel report on the assigned truck at 390 px, reloaded it and opened Loads and Trips. The viewer opened Loads and Trips without edit controls. Each role used its own browser context.
- The test reads back persisted demo documents independently. The runner saves screenshots and `summary.json` in each artifact for 14 days. Download the [01 evidence](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/artifacts/16581000552), [02 evidence](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/artifacts/16580248068), [04 evidence](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/artifacts/16580571131) or [20 evidence](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368989/artifacts/16579999870). Policy tests use synthetic fixtures, including historical states needed to test refused writes.
- An earlier CI run exposed a test that could reuse an unmounted provider. Each accountant append case now mounts a fresh provider, waits for its load and checks the original version. The first replay found a mobile navigation overlap and a missing truck on the demo account. One dispatcher sign-in also showed a temporary access denial. The app now retries a failed membership read once against the server and keeps access blocked if verification fails. The corrected replay opens the fuel workflow at phone width, centers the action above the bottom navigation and checks the saved truck ID.

Fuel limits follow the existing phone validation. Gallons must be above zero and at most 400. Amount must be above zero and at most $3,000. Zero remains invalid under the existing driver fuel test.

### Combined checks

[Checks run](https://github.com/Abdihaliim1/tmsv3/actions/runs/48896368949) on the same application, policy and test tree. Only this report was added after the linked checks. The commit messages cite the earlier parent-policy comparison. Those runs confirmed the undo counts while the phone test was still being corrected. The linked replay repeats the comparisons with the browser checks. The local sandbox could not bind listening ports, so the emulators and Chrome ran in isolated GitHub Actions jobs. Only demo project IDs were used.

| Command | Result |
| --- | --- |
| `npx vitest run` | 899 tests passed across 256 files |
| `npx tsc --noEmit` | Passed with no type errors |
| `npm run build` | Passed. Vite warned about chunks above 500 kB. The largest local JS bundle was about 979 kB before gzip. |
| `npm run test:rules` | 129 passed with Auth, Firestore and Storage |

## Before release

1. Follow [trusted provisioning](scripts/setup-first-user-manual.md). Reconcile every existing membership against the owner-approved roster, including UID, verified email, company, role, active flag and driver link. Treat old client-managed roles and platform flags as untrusted. Review custom claims. A tenant admin can suspend a nonadmin member. Only a trusted operator grants or restores access. The checks cover individual membership suspension.
2. Follow [private file checks](docs/PRIVATE-FILES.md). Verify Storage access to the default database and CORS. The file filter checks size, extension and MIME metadata. It does not scan file contents. Previously issued bearer links can work outside the app until a trusted operator revokes or rotates their tokens. No tokens were changed.
3. Follow [release configuration](docs/RELEASE-CHECK.md). The offline release check correctly blocked this clone because it lacks the six production web settings. Configure and verify the intended build separately. Review and rotate any credentials previously exposed through documentation or history.
4. Keep the remaining audit findings open. This branch leaves role-scoped data access (03) to DeepSeek. It does not resolve the full closed-month snapshot (05), duplicate or partial payroll posting (06), or cross-record payment and funding consistency (08). Partial fixes listed above do not certify unrelated findings, team-driver pay, or all historical records.

Ready to deploy: no. Blockers include findings 03, 05, 06 and 08, trusted roster reconciliation, file-token review and release settings.
