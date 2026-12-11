# TMS v3 pre-deployment audit

**Decision: hold release.** Review of [PR #1](https://github.com/Abdihaliim1/tmsv3/pull/1), `rules/t6t` into `main`, at `e38349df049b7d5e63bdab6d1ee9d910f783a832`. December 11, 2026.

## Findings

The first ten findings block release. File references point to the reviewed commit. **Source** means the finding follows from the code or policy. **Replay** identifies a labeled result in [the offline run](QA-EVIDENCE/codex/new-york.txt). The replay uses application functions and selected screen calculations with synthetic inputs. It does not create database records. **CI** refers to the [verified build logs](QA-EVIDENCE/codex/ci.txt). No finding describes the state of the live Firebase project.

### 01 · Blocker for deploy · Global identity and tenant boundaries

**Source** · `firestore.rules:5-31,115-161`, `src/services/userRoleSync.ts:20-36,83-112`. A tenant admin is treated as an administrator of the entire user directory. Reads, role changes and removal of other users have no common-tenant requirement. First-profile creation checks viewer role and an empty tenant list but leaves the platform-admin attribute unrestricted. Tenant access separately trusts that attribute. Email-index writes check the UID without binding the key to a verified email. Role sync trusts that mapping. Checking an ordinary other-company load read does not cover these global paths.

**Fix** · Move platform privileges and identity mapping into a trusted provisioning process. Allow only named harmless profile fields. Bind verified identities to active membership and authorize administration in the target company. Test new profiles, inactive membership, other-company directory access and administrative changes separately.

### 02 · Blocker for deploy · Cross-company files and unrestricted replacements

**Source** · `storage.rules:4-34`, `package.json:24`, `READY-REPORT.md:285-290`. Any authenticated user qualifies for reads, replacements and deletion under every company's files. Creation checks size but no membership. The recursive rule also covers receipts. Its broader grants override the narrower receipt MIME policy and remove the size limit on replacement. The 38 rules tests start Firestore and Auth only. The release list omits Storage.

**Fix** · Require active membership and role or record ownership on every operation. Remove the overlapping grant. Apply the same specific type, size and path checks to creates and replacements. Use private delivery for sensitive documents. Test both permitted and refused accesses in a Storage emulator before releasing the corrected policy.

### 03 · Blocker for deploy · Financial data reaches restricted roles

**Source** · `firestore.rules:210-211,258-259,272-277,290-300,329-330,396-401,415-420`, `src/context/TMSContext.tsx:415-460`, `src/services/firestoreService.ts:353-386`. Driver and viewer pages hide money while the application requests complete loads, invoices, expenses, trips and funding records. Filtering loads happens after retrieval. The dispatcher switch protects driver settlement reads, but pay fields are also in readable load and employee documents. The employee write policy also allows dispatcher changes to pay and linkage fields.

**Fix** · Give each role a restricted query and document shape. Separate pay, personal and billing data from dispatch records. Enforce assignment and privileged-field restrictions at the database. Verify the data delivered to driver, viewer and dispatcher sessions with the pay switch in both states. The broad load reads acknowledged in READY-REPORT should be resolved before carrying private payroll data.

### 04 · Blocker for deploy · Final payroll, expenses and paid invoices remain mutable

**Source** · `firestore.rules:258-286,337-348`, `src/context/TMSContext.tsx:2507-2535,2680-2745`, `src/services/settlementRulesT2.ts:57-59,146-150`. Settlement updates depend on role alone. There is no frozen snapshot, carry protection or status transition check in the database. An accountant or admin has unrestricted update authority on a paid invoice or settlement. Open-month recovered expenses have no final-settlement guard, and expense deletion does not check the month at all. The client refuses some changes, which cannot guarantee immutability.

**Fix** · Permit only the expected status and payment metadata when moving processed to paid. Freeze monetary fields, source IDs, expense links, balances and historical snapshots. Protect final invoices and linked or closed expenses against modification and removal. Use separately approved corrections with an audit trail. No data was deleted to verify this finding.

### 05 · Blocker for deploy · Closing a month does not freeze the numbers

**Replay** · `January closed`, `Simulated close refused`. **Source** · `src/services/businessLogic.ts:346-367,502-514`, `src/services/monthClose.ts:80-84`, `firestore.rules:68-91,337-348`, `src/pages/Settlements.tsx:1153-1161`, `src/context/CompanyContext.tsx:223-252`, `src/pages/SettingsMore.tsx:83-100`.

A $350 company fuel cost for an owner-operator gave January net of -$350. Linking it to a later settlement is allowed while January is closed. The same January calculation then returned $0. In a separate simulated refusal, the profile save resolved successfully and the UI still showed January closed. The caller goes on to log success. Whole-map saves can also replace another tab's changes. The lock relies on a short list of fields and the destination status, while reports recalculate from mutable invoices, settlements and settings.

**Fix** · Save a reconciled close and its audit entry together, detect concurrent changes and update the cache after acknowledgement. Post subsequent recoveries and adjustments in an open period. Lock or snapshot all inputs that affect the closed totals. Preserve legitimate payment, document and funding updates. Compare closed reports before and after later activity, including finding 11.

### 06 · Blocker for deploy · Generating payroll can duplicate or partly post a week

**Source** · `src/pages/Settlements.tsx:985-1004,1153-1164`, `src/context/TMSContext.tsx:2392-2461,2485-2504,2537-2556`, `src/services/firestoreService.ts:608-626`. Two sessions can both see no pending week. They reserve different serial numbers and each writes a settlement with the same load. The batch combines a parent and load links but never reads their current eligibility. Both parents can survive the last link write. Partial filtering changes line IDs without recomputing all totals. Expense links follow the commit. When adding to a pending week, the links are written first. Either order can leave a split record after a failure.

**Fix** · In one transaction reserve the company, payee, type and week, read all load, carry and recovery claims, and commit the recalculated parent and links together. Reject stale requests and make retries idempotent. Test two simultaneous Generate clicks from different sessions and a simulated write rejection at each boundary.

### 07 · Blocker for deploy · Adding to an existing week loses or repeats carry

**Replay** · `Append calculation`, `Unmodified carry path`. **Source** · `src/services/settlementRulesT2.ts:241-253,370-403`, `src/services/settlementCarry.ts:2-10`, `src/pages/Settlements.tsx:985-1004,1085-1140`.

| Pending week with $276.92 insurance | Correct result | Replayed result |
|---|---|---|
| $1,760 gross with $26.92 incoming carry, add $100 | $1,556.16 net | $1,583.08 net. The old ID remains consumed. |
| $250 gross with $26.92 outgoing carry, add $10 | $0 net, $16.92 carried | -$16.92 net, $26.92 carried |
| Same $250 week, add $100 instead | $73.08 net, $0 carried | $73.08 net, $26.92 carried |

The initial two-week calculation correctly offers $26.92 and calculates $1,456.16 next week. The append path omits the incoming balance and leaves the old outgoing amount in place. Open carry also has no cutoff for the target period.

**Fix** · Reuse the final calculation and confirmation for every pending-week change. Preserve incoming amount and IDs together. Recompute outgoing carry, exclude future sources and prevent changes to a consumed balance without a posted correction. Protect earlier processed or paid snapshots.

### 08 · Blocker for deploy · Payments and funding can disagree across records

**Replay** · `Two stale payments then serial control`, `Simulated invoice rejection`, `One missing`. **Source** · `src/context/TMSContext.tsx:2180-2237,2243-2299`, `src/services/firestoreService.ts:608-626`, `src/services/factoringFundingFlow.ts:35-45`, `src/services/factoringFunding.ts:228-244,270-333`, `src/pages/Invoices.tsx:2182-2235,2315-2329`.

- Two stale $100 invoice snapshots produce separate payment lists of [$40] and [$60]. A last write of [$60] leaves $40 outstanding. Processing serially gives [$40, $60] and a zero balance. The batch lacks a read/version check.
- A rejected invoice save after the load was funded left one funded load write in the mock. Compensation runs only on a false return. An invoice in a closed month throws before saving. The factoring transaction is another operation. On success the invoice path marks linked loads Paid in React without persisting their status in that path.
- When one of two linked loads was absent from the input, the calculation marked a $2,000.40 invoice paid on $975.19 received. This requires incomplete or stale data. The normal full-input path had both loads.

**Fix** · Re-read the invoice and every linked load, require the complete set, post an idempotent payment and its allocations, synchronize funding and persist statuses atomically. Allow collection on closed receivables without changing closed earnings. Report success only after acknowledgement and compare all records after reload.

### 09 · Blocker for deploy · TONU billing has no linked invoice path

**Replay** · `Invoice queue`, `TONU invoice eligibility`, `TONU with charges`. **Source** · `src/pages/Invoices.tsx:240-253,669-677,755-767`, `src/services/documentService.ts:626-645`, `src/pages/DispatchBoard.tsx:341-349`, `src/context/TMSContext.tsx:935-946,1315-1323`. The queue returned only the delivered control. A TONU with fee, POD and BOL failed eligibility even with the missing-document override. The math correctly bills $340 for $250 fee, $50 detention and $40 layover. Changing status alone can label the load invoiced without creating a linked receivable.

**Fix** · Share one eligibility check across the queue, picker and board. Accept valid TONU evidence, apply the fee and allowed charges, and create the linked invoice and status together. Require actual payment records for Paid. Test through invoice, payment, reload and reports.

### 10 · Blocker for deploy · A successful build can fail before login

**CI and source** · `src/lib/firebase.ts:9-26,42-61`, `package.json:8`, `.github/workflows/checks.yml:27-35`, `.github/workflows/deploy-gcp.yml:25-45`, `Dockerfile:2,13-16`, `.dockerignore:2,7-8`, `READY-REPORT.md:285-290`. Only `.env.example`, `.env.l10` and `.env.test` are tracked. A clean release build has no supplied production configuration in the documented steps. Vite can finish while the production module throws on missing API key, auth domain or project ID. The Docker job rebuilds separately. Its project fallback differs from its image target. It deploys a public Cloud Run service and neither Firebase policy. This is a release-path finding. No live configuration was inspected.

**Fix** · Select one release target, supply and validate all six public Firebase settings at build time, verify expected host and bucket, and reject demo flags for the release. Test startup of the exact artifact with outbound requests blocked. Make both corrected policies and the release checklist below prerequisites.

### 11 · High · TONU billing moves revenue and adds undriven miles

**Replay** · `TONU` and `IFTA TONU`. **Source** · `src/services/businessLogic.ts:199-214,296-312,1016-1027`, `src/components/IFTAReportPanel.tsx:19-33`, `src/services/iftaService.ts:38-55`, `src/pages/ReportsCombined.tsx:572-573,675-677,735-737`. With January 31 pickup and February 1 planned delivery, $250 moves out of January after invoicing. The load still has TONU history. Its 600 planned miles now qualify for IRP, unit miles and IFTA. With 600 real miles and 100 gallons, the Q1 panel calculation changed from 6 MPG and $0 due to 12 MPG and a $5 credit without a warning. Rates in the example are synthetic.

**Fix** · Freeze the TONU earning date. Apply the history-aware TONU predicate before each mileage calculation. Test the entire billing chain across both month and quarter boundaries, preserving the original closed-month amounts.

### 12 · High · Expense re-import doubles the ledger

**Replay** · `Expenses skipDuplicates=true`. **Source** · `src/pages/Import.tsx:398-419,508,660-664`, `src/context/TMSContext.tsx:2645-2671`, `src/services/firestoreService.ts:145-151,476`. The expense handler never checks the duplicate option. It accepted all 466 approved rows in `QA-DATA/2026/expenses-2026.csv` twice. The collector recorded 932 calls worth $585,404.00 for only 466 unique payloads worth $292,702.00. Of that, $288,692.00 per pass was company-paid. The actual persistence path generates fresh IDs.

**Fix** · Store a stable company-scoped import ID per source transaction, including a way to distinguish legitimate identical lines. Reserve it atomically. Show skipped rows and test re-import, interrupted retry and simultaneous imports.

### 13 · High · Owner-operator recoveries can charge the wrong driver

**Replay** · `Pending and reassigned`, `O203 recovered and still recognized`. **Source** · `src/services/settlementRulesT2.ts:120-144,264-295`, `src/components/DriverFuelReport.tsx:54-71`, `src/services/importCsv.ts:192-209`, `src/services/businessLogic.ts:346-371`. With fuel recovery enabled, an October week included a $300 unapproved driver fuel report and $200 explicitly assigned to the previous driver on the same truck. Separately, four O203 rows in the annual expense file totaled $4,390. The truck match recovered all four with maintenance and other deductions on. All $4,390 remained recognized as company expenses after linking because there was no driver ID.

**Fix** · Require approval for driver reports, prioritize explicit ownership and resolve an unassigned truck by historical assignment on the purchase date. Preserve legitimate catch-up through period end. Record one posted recovery per expense with its payee, truck and effective period. Reconcile open-period accounting with finding 05.

### 14 · High · Payroll validates a different amount from the one saved

**Replay** · `Negative validation`. **Source** · `src/pages/Settlements.tsx:878-905,1085-1142,2340-2345,2412-2417`, `src/services/settlementMath.ts:270-290`. A $350 W-2 gross with a $300 advance passes submit validation at $50. The final calculation then takes $60.03 tax, leaving -$10.03. No final check blocks this non-owner-operator result. Conversely, zero gross disables Generate before an owner-operator can carry insurance on a fee retained entirely by the company. The deduction consistency check omits incoming carry.

**Fix** · Use the same final result for preview, validation and persistence, including taxes, recovery, carry and dispatch fees. Refuse negative company-driver pay. Support insurance-only owner-operator weeks subject to explicit carry confirmation.

### 15 · High · Owner driver and second driver pay are understated

**Replay** · `Owner driver old rate`, `Team load`. **Source** · `src/pages/Drivers.tsx:795-817,1399-1423`, `src/services/driverPaymentNormalize.ts:71-90`, `src/services/businessLogic.ts:859-899,1076-1112,1339-1364`, `src/services/tripStatus.ts:35-37`, `src/pages/Settlements.tsx:152-173,330-344`. Checking Owner driver while retaining $0.65 per mile paid $325 on a 500-mile, $2,000 load. The 100% test already selects a 100% rate. On a separate team load, Trips showed $650, P&L and Unit each charged $400, and the second driver with $250 earnings failed the payee filter.

**Fix** · Normalize owner-driver pay to the specified 100% and prevent incompatible rate settings. Track settlement links by load and payee. Include both drivers everywhere or keep team pay disabled until supported.

### 16 · High · The Drivers report calls unpaid money paid

**Replay** · `Net paid January`, `Net paid All Time`, `Net paid Pending`. **Source** · `src/pages/Reports.tsx:167-203,220,469-521,1295-1312`, `src/services/settlementPeriod.ts:122-153`, `src/services/settlementPDF.ts:740-767,782-797`. The repository carry fixture shows $0 paid for January but $300 paid for All Time. A pending example shows $289.97 paid. An unbounded period skips net allocation and substitutes calculated earnings. Bounded periods do not filter for paid status. The owner-operator PDF deduction columns omit incoming carry, and outgoing carry is absent from the PDF fields.

**Fix** · Use paid snapshots for cash paid in every range. Keep settled, processed, paid and carried amounts distinct. Preserve explicit zeros. Show opening balance, amount recovered and next balance on the owner-operator statement.

### 17 · High · Unit Operating and the P&L can disagree by more than a cent

**Replay** · `Policy control`, `No policy expense`, `Current truck changed`, `January First factor 3%`. **Source** · `src/services/businessLogic.ts:432-457,508-520,1561-1585`, `src/services/unitOperating.ts:28-36,55-76`, `src/pages/ReportsCombined.tsx:493-496,1681-1690`.

| January scenario | P&L net | Unit net |
|---|---:|---:|
| Four $276.92 recoveries and $1,200 insurance | -$92.32 | -$92.32 |
| Same recoveries, no policy cost | $0.00 | $1,107.68 |
| Original cost, driver's current truck absent from the period's rows | -$92.32 | -$1,200.00 |
| Separate $1,000 unfactored load, company estimate 2.5%, first listed factor 3% | $975.00 | $970.00 |

**Fix** · Allocate the same capped insurance recovery used by the P&L to historical truck IDs. Route missing IDs to Unassigned. Pass the company estimate to every calculation. Only distribute genuine fractional-cent residuals after reconciling the underlying entries.

### 18 · High · Matching net conceals inconsistent revenue, pay and lumper lines

**Replay** · `January Base`, `Lumper operating cost`. **Source** · `src/pages/ReportsCombined.tsx:1641-1647,1686-1709,1769-1774`, `src/pages/Reports.tsx:220,256,397-404,569-593`, `src/services/businessLogic.ts:242-246,346-356,502-516`. All three net results agree at $1,893.75 for the January TONU fixture. P&L lines still imply $6,850 ($6,300 + $200 + $550 less $200 broker lumper) against displayed revenue of $5,050. Analytics splits total $4,800 and its driver cost is $2,780 versus $3,030 in Unit. A separate rejected lumper expense took an $80 company cost down to zero because any matching row suppresses the load charge.

**Fix** · Derive displayed components, totals, charts and CSV from one per-load breakdown. Exclude TONU linehaul and FSC and include earned TONU in Analytics. Suppress a lumper charge only when the matching expense actually counts.

### 19 · High · Dispatch edits can overwrite another user's rate

**Source** · `src/pages/DispatchBoard.tsx:426-433`, `src/pages/Loads.tsx:922`, `src/context/TMSContext.tsx:1048-1077,1155-1198`, `src/services/firestoreService.ts:400-422`. Load Edit sends an expected timestamp. Board status changes omit it and write the cached full load. If a second editor saves $1,200 after the board cached $1,000, the stale status save can restore $1,000. The offline fallback drops the version check as well. Separately, repricing a linked load recalculates invoice amount in React only. The shown sync path never writes the adjusted invoice.

**Fix** · Require a version on every edit, patch the current record inside a transaction and reject stale offline edits. Persist linked changes in the same operation or require a formal invoice adjustment. Test two tabs, reconnection and reload.

### 20 · High · Broad dispatch and billing permissions exceed screen controls

**Source** · `firestore.rules:76-112,213-238,307-325,329-348`, `src/services/loadLifecycle.ts:7-28`, `src/pages/DispatchBoard.tsx:138-187,271-349,501-510`, `src/components/Sidebar.tsx:41-57`, `src/pages/Expenses.tsx:51-59,575-645`. The specific Delivered-to-Cancelled restriction exists. Dispatch updates otherwise lack the app's legal transition list, TONU origin/fee checks and protected billing fields. The close predicate exempts named destination statuses without confirming the starting state. Some accountant fields, including invoice links and factoring flags, fall outside the payment guard. The truck and trailer general write grant includes removal despite separate admin-only clauses.

On Dispatch Board the rate and edit, status, upload and invoice controls lack matching role guards. A dispatcher can see expense edit and delete controls that the database refuses. The fuel rule checks pending state and linked identity, but no field allowlist, truck assignment, numeric limits or valid date. The phone validates amounts and gallons separately.

**Fix** · Define the permitted transitions and fields for each role at the database and mirror them on every screen. Separate create and update grants from deletion. Enforce the phone's business constraints on driver-submitted rows. Exercise reads and writes independently of button visibility.

### 21 · High · Failed reads look like empty books

**Source** · `src/services/firestoreService.ts:76-103`, `src/context/TMSContext.tsx:214-221,415-428,462-518`, `src/components/ExportMenu.tsx:43-60,90-96`, `src/services/exportService.ts:267-315`. A failed collection request returns an empty list with notifications off. The surrounding error handler sees success. Reports can then omit data and initialization can treat a failed read as permission to seed reference data. A client-side full backup can be incomplete and lacks settings, audit history, claims and stored documents.

**Fix** · Return distinct loading, empty, complete and failed states. Block dependent reports, automatic seeding, exports and financial writes on failed reads. Show the affected collection and a retry. Rehearse a full restore independently of the client export.

### 22 · High · Fuel approval and duplicate checks differ by workflow

**Replay** · `Fuel none`, `Fuel pending`, `Fuel rejected`, `Fuel approved`. **Source** · `src/pages/Loads.tsx:784-790`, `src/services/loadProfit.ts:62-87`, `src/pages/ReportsCombined.tsx:741-749`, `src/components/IFTAReportPanel.tsx:35-42`, `src/components/FuelCardImport.tsx:19-29,47-60`. Adding a pending or rejected copy of a 100-gallon, $350 fuel stop cut estimated fleet MPG from 6 to 3 and doubled estimated cost to $700. IFTA correctly retained 100 gallons until approval. Unit MPG excludes rejected rows but still includes pending driver reports.

Card deduplication compares only the current browser's import keys. A driver-reported expense has no such key. Approval plus card import of the January file's line 5 would count the same 163.633 gallons and $614.61 twice. Unmatched owner-operator names also leave no driver ID for IFTA classification.

**Fix** · Use one recognition policy across reports and estimates. Match by trusted driver or historical unit assignment, flag unmatched units, reserve card keys transactionally and reconcile likely phone/card matches before approval. Preserve genuinely separate fills.

### 23 · High · TONU edits and zero-mile pay break with stored data

**Replay** · `Edit prefill`, `Zero-mile TONU`. **Source** · `src/pages/Loads.tsx:329-352,404-424,670-686`, `src/services/settlementRulesT2.ts:472-475`, `src/pages/Settlements.tsx:779-791`. The Edit Load form omits a stored $275 fee. A note-only change then requests the fee again. Separately, a zero-mile TONU with a $250 fee passed the mileage filter before pay was stored and failed it after $250 gross was stored. The edit dialog also closes without awaiting the save.

**Fix** · Prefill the existing fee and flag, preserve the draft on refusal and exempt all history-confirmed TONU loads from mileage requirements. Assert successful Generate after a normal stored-pay transition.

### 24 · High · Planner synchronization can advance the wrong load

**Replay** · `Planner selection`, `Failed link cleanup`. **Source** · `src/context/TMSContext.tsx:1204-1208,2086-2090,2222-2226,3838-3842,3888-3898`, `src/services/firestoreService.ts:110-134,145-151`. Updating a load linked to P2 selected P1 when both shared trip T. Empty trip IDs may also compare equal. Unlinking assigns undefined to the trip fields. Cleanup reduced a test patch to an empty object, so a merge retains the old link. The same helper preserves an undefined entry in an array. No real array-write failure was confirmed.

**Fix** · Target the explicit plan ID. Only use unique, nonempty fallback matches. Persist unlinking with explicit field removal and await the save. Reject undefined array elements with a field path before submitting.

### 25 · High · Credential handling and dependency review

**Source and CI** · `DEPLOYMENT_SUCCESS.md:27-28,248`, `AUTHENTICATION.md:11-12`, `TMS_CORE_COMBINED.ts:2224`, `FIX_API_KEY.md:9,55`, `src/pages/Import.tsx:76-81,701-716`. A repeated legacy plaintext login appears in repository documentation and old code. Its current validity was not tested. A Google web key also appears in setup notes. A browser Firebase identifier alone does not establish administrator access. The unfinished DAT integration requests an API key, saves it unscoped in local storage and displays Connected for any nonempty entry. The CI installation reported 57 dependency advisories, including 6 critical and 23 high, across the install. Runtime exposure is unclassified.

**Fix** · Retire or rotate any reused login, replace literals with placeholders and review repository history privately. Verify web-key restrictions and enabled APIs. Disable DAT key collection until trusted server-side storage and verification exist. Separate production and tooling advisories, remediate or document each material risk, and recheck the built assets before release. No secret values are reproduced here.

### 26 · Medium · Per-load cent allocation can be negative or inconsistent

**Replay** · `Allocated fees`, `Factored summary`, `Payment allocation`. **Source** · `src/services/factoringFunding.ts:66-84,173-197,219-237`, `src/services/paymentService.ts:70-95`. Two $1,000.20 loads with a $50.01 invoice fee were charged $25.01 each. Expected net was $1,950.39, actual $1,950.38. A two-cent payment over four equal $100 loads allocated $0.01, $0.01, $0.01 and -$0.01.

**Fix** · Allocate in integer cents using a stable largest-remainder rule. Assert the sum equals the parent and every ordinary payment share is nonnegative.

### 27 · Medium · Date-only values can cross reporting boundaries

**Replay** · Compare `Date-only fallback` and `Analytics Jan 1 included` in the three zone logs. **Source** · `src/services/factoringFunding.ts:321-333`, `src/pages/Reports.tsx:146-161,199-201`, `vitest.config.ts:4-6`. A fallback payment date of October 1 became September 30 in New York when no funded timestamp existed. Analytics dropped a January 1 delivery in Tokyo after converting local midnight to an ISO timestamp and reparsing its date prefix. New York and UTC included it. The test configuration pins New York.

**Fix** · Preserve calendar dates separately from time instants. Compare date keys or local calendar dates consistently. Run boundary cases east and west of UTC and on daylight-saving transitions.

### 28 · Medium · IFTA export and fuel validation can accept incomplete data

**Replay** · `IFTA no fuel`, `Accepted?`. **Source** · `src/components/IFTAReportPanel.tsx:45-61,65-90,103`, `src/services/iftaService.ts:84-103`, `src/services/fuelCardImport.ts:58-84,103-124`. With 600 miles and no fuel the screen has a separate no-fuel state. The service returns zero tax and no warnings, so the export omits its incomplete marker. The diesel parser accepted month 13, February 30, state ZZ and an explicitly labeled gasoline purchase.

**Fix** · Give screen, print and export one readiness check. Clearly mark or suppress incomplete totals. Validate actual calendar dates, jurisdiction codes and recognized road-diesel products. Show uncertain products as review items before they reach approved expenses.

### 29 · Medium · Receipt uploads can lose edits and document saves can report false success

**Source** · `src/pages/Expenses.tsx:706-761,930-955,1005-1009`, `src/pages/DispatchBoard.tsx:468-486`, `src/pages/Import.tsx:105-142,612`, `src/components/FuelCardImport.tsx:31-39`. Starting a receipt upload, then editing an amount, leaves the callback holding the earlier form. It replaces the whole form on completion. Save remains enabled during upload. Board attachment linking catches an error and still announces success. The general importer advertises a file limit but reads CSV contents without checking size.

**Fix** · Scope callbacks to an open draft, patch only the receipt field, disable duplicate sends, check file size before reading and confirm both blob and metadata saves. Preserve failed drafts and use one actionable error.

### 30 · Medium · Display IDs are used as permanent database keys

**Source** · `src/utils/idGenerator.ts:22-29`, `src/context/TMSContext.tsx:741,1976,2397,2657`, `src/services/firestoreService.ts:145-151,612-623`. The first eight hexadecimal UUID characters provide 32 bits. For 10,000 independent creations in one collection the probability of at least one repeated ID is approximately 1.16% using the birthday calculation. A merge on a reused ID can combine unrelated records. This is a modeled risk, not an observed collision.

**Fix** · Keep the short value for display. Use full IDs for primary keys and create-only preconditions for new entities.

### 31 · Medium · Hosting protections and user-facing error details

**Source** · `firebase.json:15-49`, `src/components/ErrorBoundary.tsx:212-225,311-335`, `src/context/TMSContext.tsx:2672-2676,2731-2735`, `src/services/firestoreService.ts:153-162`. Hosting declares cache headers only. Immutable caching covers assets regardless of whether their names contain a content hash. Error details can expose raw exceptions and stack context. Expense saves can trigger both service notification and a raw alert.

**Fix** · Configure a tested content security policy including framing restrictions, MIME sniffing protection, referrer policy and suitable HSTS. Check response headers on deep routes and restrict immutable caching to fingerprinted assets. Display one plain error and a reference ID. Keep diagnostic details in restricted, scrubbed logs.

### 32 · Low · Build targets and warning budget differ

**CI and source** · `package.json:92-94`, `Dockerfile:2`, `package-lock.json:9124-9126,10952`, `.github/workflows/checks.yml:17-26`. The Docker builder uses Node 18 while CI uses 22 and installed tooling has newer engine requirements. The main bundle was 963.98 kB minified, 257.35 kB compressed. The build completed with a chunk warning.

**Fix** · Pin a consistent supported Node 22 patch at or above 22.12 and Java 21. Measure first load on a phone connection and defer heavy nonessential modules.


## Checks and evidence

### Verified automated results

The first project document reviewed was `READY-REPORT.md`. The clone and PR had the same head, `e38349d`, which includes later changes than the report's counts section. I checked the [push job](https://github.com/Abdihaliim1/tmsv3/actions/runs/48885647744/job/150338608847) and [PR job](https://github.com/Abdihaliim1/tmsv3/actions/runs/48885655529/job/150338636705) for this commit. Both succeeded. These are independently checked CI results, not a fresh local run.

| Command | Observed CI result |
|---|---|
| `npm ci` | Passed. 57 advisories across the installation. |
| `npx vitest run` | 745 passed in 228 files. |
| `npx tsc --noEmit` | Passed with no type errors. |
| `npm run build` | Passed twice. Push build 7.16 seconds, PR build 9.50 seconds. No release startup or delivered bundle inspection. |
| `npm run test:rules` | 38 passed in 5 files using demo Auth and Firestore. No Storage emulator in this job. |

### Independent read-only replay

I ran the [replay source](QA-EVIDENCE/codex/replay.mjs.txt) under Node 22.20.0 from the requested clone. It uses the exact checked-out TypeScript and extracts named calculation blocks by line number. React memoization callbacks are evaluated directly. The expense sink collects rows in memory. Write-failure checks use simulated refusals. Payroll inputs are calculation fixtures. No settlement was created outside Generate, and no actual settlement was created during this review.

The three complete transcripts are [New York](QA-EVIDENCE/codex/new-york.txt), [UTC](QA-EVIDENCE/codex/utc.txt) and [Tokyo](QA-EVIDENCE/codex/tokyo.txt). To repeat at the audited revision, run the following from the repository root containing the evidence. The script is pinned to the line layout of `e38349d`.

```sh
TZ=America/New_York node --disable-warning=ExperimentalWarning --input-type=module - < QA-EVIDENCE/codex/replay.mjs.txt
```

| Requested check | Result and limits |
|---|---|
| Load lifecycle | Admin transition helper accepted Available through Dispatched, In transit, Delivered, Delivered with BOL, Invoiced and Paid. Revenue stayed $0 until delivery, then $1,200. In-transit miles used December 31 pickup and delivered miles used January 1. No browser, attachment or reload result is inferred. |
| Owner-operator week | $250 less $276.92 prompted carry of $26.92 in the calculation. $1,760 next gross produced $1,456.16 net. Appending to a week failed finding 07. |
| W-2 and owner tax | All 1,000,001 gross-cent inputs from $0 to $10,000 agreed with the specified 1,715-basis-point single rounding. At $350, tax was $60.03. Owner driver and owner-operator examples gave $0. This checks the requested formula only. |
| TONU | Of six starting statuses checked, only Dispatched allowed TONU. Source requires a positive fee on status change. $250 plus $50 and $40 billed $340, dispatcher $0, driver $340 or $90 according to the switch. Without a fee the legacy bill was $2,090. Findings 09, 11 and 23 remain. |
| Month close | Replayed a simulated failed save and a later settlement link. Reviewed note omission, reopen and the closed-fields predicate. The actual close with and without note, single refusal, reopen and reload sequence remains unverified. |
| Imports | All 12 fuel CSVs produced 902 purchases, 127,467.543 gallons and $488,412.51. The parser skipped 120 DEF lines. Repeat with stored keys yielded 902 duplicates and zero new rows. Annual expense import repeated all 466 rows. These are handler and parser results. |
| Reports | January control net $1,893.75 across the three calculations. Q1 control gave 600 miles, 100 gallons, 6 MPG and $0.50 due at test rates. It excluded 180 owner-operator and 100 cancelled miles plus out-of-quarter data. The panel counted an approved driver row once and excluded pending and rejected rows. See findings 11, 17, 18, 22 and 28. |
| Source and export review | Tracked environment files contain demo or placeholder values. No direct `dangerouslySetInnerHTML`, HTML assignment or `document.write` match was found in active `src`. The shared CSV helper quotes text, guards leading formula characters and preserves numbers (`src/services/dataSafety.ts:5-14`). Reviewed jsPDF text paths. No dynamic hostile-file or PDF rendering test was performed. |

### Roles and unverified runtime coverage

| Account | Evidence in the existing Firestore emulator suite | Remaining live-browser or policy check on demo data |
|---|---|---|
| Admin | Delivered cancellation permitted. Closed rate edit refused. | Full lifecycle, BOL/POD, real funding date, both payees, processed then paid, close and reopen with reload. |
| Dispatcher | Direct Delivered cancellation refused, employee list allowed, driver settlement switch tested. | Pay switch across all data sources, Board buttons, past delivery warning, prohibited billing transitions. |
| Accountant | Billing transitions, rate and driver denials and settlement links tested. | Funding across month close, simultaneous payment sessions, final snapshots and receipts. |
| Driver | Own employee and settlement allowed. Another employee refused. Own pending fuel accepted, self-approval refused. | Assignment-scoped reads, truck and values, document access, approval, 390 px Dashboard, fuel form, Loads and Trips. |
| Viewer | Load and expense creation and sensitive employee or settlement access refused in sampled cases. | Board money and buttons, financial collections and file access. |
| Other admin | The other company's tenant, load, employee and settlement reads refused. | Global directory and privilege boundaries, complete file isolation, cross-company mutations. |

**Local limitation.** The first command, `git checkout -b audit/codex`, could not create the ref in the read-only clone. The [access check](QA-EVIDENCE/codex/access.txt) records the failure. The remote audit branch was created from the identical SHA. No second checkout was used. This prevented a local install, build, emulator startup, seed, new direct rules checks, six-role real-browser testing, 390 px checks and screenshots. Existing screenshots were not reused. No production login, deployment, data deletion, merge or application change took place.

### Release gates for the owner

1. Resolve findings 01 through 10 and the affected high-severity financial workflows. Reconcile private fields and allowed operations with the owner. Add a failing regression for each defect and require it to pass on the fix. Keep the reviewed branch intact.
2. On a writable checkout, repeat all five checks above. Stop the interactive emulator session before the independent rules suite. Include Storage and end-to-end demo tests in CI. Run all six roles with separate sessions, two-tab conflicts, injected save failures, and the 390 px checks. Verify persisted state after reload on Loads, Trips, Dispatch Board, Invoices, A/R, Settlements, Dashboard and P&L. Generate all new settlements from the button. Capture fresh evidence.
3. Resolve or explicitly disposition the install advisories, verify reused credential retirement, pin tool versions and choose Hosting or the separately configured Cloud Run workflow. Check target IDs, authorized domains, bucket, monitoring and required indexes. Validate the six web settings and non-emulator release flags without printing values. Inspect the exact release bundle and source maps for private material. Verify startup with external data requests blocked, headers, deep links and caching.
4. Rehearse a scoped backup and restore, record totals and file counts, retain the last known-good artifact and both policies, and document rollback responsibilities. The client export alone is insufficient. Check company setup, opening balances and each quarter's rate table.
5. After review and owner approval, release the corrected Firestore and Storage policies in coordination with the matching client. The manual GCP job alone cannot do this. Verify the prior defects with demo fixtures before any owner-run production smoke check. Monitor access denials, failed links, duplicate payments and financial reconciliation. Hold on any discrepancy.

Policy and build semantics were checked against the official documentation on [overlapping Storage rules](https://firebase.google.com/docs/storage/security/core-syntax#overlapping_match_statements), [Firestore field access](https://firebase.google.com/docs/firestore/security/rules-fields), [overlapping Firebase rules](https://firebase.google.com/docs/rules/rules-behavior) and [Vite build-time environment variables](https://vite.dev/guide/env-and-mode).

Ready to deploy: no. Blockers 01-10 cover identity, company file and payroll isolation, immutable financial records, month close, settlement concurrency and carry, payments and funding, TONU invoicing and release configuration. The browser and Storage verification gates are also open.
