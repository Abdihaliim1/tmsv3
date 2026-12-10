# Legacy invoice dates: primary emulator audit after the code merge

**Scope:** Read-only, signed-in Test Company at http://localhost:4442/ (TEST MODE), December 10, 2026. This checks legacy persistence and presentation, not a new funding action. No invoice, load, transaction or other business record was written. No production access or Git operation.

## Results

- Exact QA override reason and the 220 numbers in the prior invoice ledger identify the same 220 invoices (1,039 distinct linked loads). All 220 factoring advances match invoice date +2 calendar days. None of those advances was paid on the same date shown by A/R: A/R shows Dec 10, 2026 for every one, consistent with saved paidAt. No display-only A/R day shift was found.
- **162 explicit Funded operations, 743 loads:** all 162 saved invoice factorFundedDate, transaction fundedDate and invoice paidAt calendar days are Dec 10, not the expected funding day. Every one of the 743 loads has both paymentReceivedDate and fundedAt on Dec 10, also different from the expected day. No legacy repair is evident. All 162 are paid/funded; the payment history contains the correctly dated advance.
- **58 submitted invoices paid via ACH remainder, 296 loads:** no invoice factorFundedDate, no transaction fundedDate, and no load fundedAt. All 58 invoice paidAt and all 296 load paymentReceivedDate values are Dec 10, which is the ACH remainder date. These differ from the advance benchmark, but the payoff dates agree with the final ACH; they are not evidence of a bad explicit funding operation. A/R Factored Loads nevertheless displays FUNDED for all 296.
- **25 earlier invoices, 82 linked loads:** 15 funded (67 linked loads), 1 factored/submitted closed by ACH, 9 not factored and closed by ACH. Ten earlier factoring advances match +2; the remaining 15 have no Factoring-method payment in the exported history. None of the 25 paidAt dates equals the arithmetic +2 reference; all 25 A/R dates agree with saved paidAt. The 15 funded invoices have populated invoice and transaction funded dates different from +2; all 67 linked fundedAt days differ from +2. The other 15 links have no fundedAt. All 82 linked paymentReceivedDate days differ from +2. This is a reference comparison only: the 25 were not subject to the later override batch's universal +2 assumption.
- Compared with the earlier authorized export, the checked financial/date fields did **not** change across 245 invoices, 1,121 linked loads, or 236 factoring transactions. Separately, 150 linked loads changed workflow status between exports (76 paid → invoiced, 74 paid → delivered). This is an observation, not attribution to the merge. The individual changes are marked in the load ledger.

## Method and interpretation

1. Fresh **Full Backup (JSON)** through signed-in Settings UI, exported 2026-12-10T19:49:34.324Z; SHA-256 68470504b6fe9b61b3c1e20b5244b75f9c041862579477c98d283e426ec129e6. Prior authorized snapshot 2026-12-10T19:42:45.012Z; SHA-256 fef244b91a862542157267f4e933f8928ad8c538479174b2d35fbf74843a2c33. Financial data stayed local.
2. Read all 25 A/R pages and joined all 245 actual displayed invoice/paid dates by invoice number; 220/220 and 25/25 match the respective saved paidAt calendar day. In Factored Loads read all 1,107 visible data rows; all 1,039 override and 68 earlier links have a matching UI row; 14 earlier links not listed. All 1,107 displayed **Factored Date** values match the saved load.factoredDate. This is the submission/factoring date, **not** the funded or received date. This UI does not show load paymentReceivedDate/fundedAt columns. These were read from the authenticated export, not inferred from UI status.
3. Union of invoice.loadId and invoice.loadIds; all references resolved, no repeated linked load across invoices and no additional reverse-only invoiceId/factoringInvoiceId/invoiceNumber links. For all 236 exported transactions matched by transaction/invoice ID, the transaction was unique. Date-only comparisons use calendar days; timestamp fields are compared on America/New_York dates. Raw timestamps are retained below.
4. **Merged contract, not a retroactive migration:** Invoices.tsx:1913–1948 requests the actual factor funding day; services/factoringFunding.ts:217–239 puts it into load.paymentReceivedDate and fundedAt (local noon converted to ISO); lines 321–333 derive invoice factorFundedDate and paidAt from funded siblings. TMSContext.tsx:2199–2206 preserves a supplied paid date on transition. ACH/full-pay is a separate path: services/invoiceGenerator.ts:370 and context/TMSContext.tsx:2257–2276 use the last payment date. +2 is the QA scenario’s expected advance day, not an unconditional app rule for all payments.
5. Financial comparison fields: invoice date, amount, paidAmount, netFundedAmount, paidAt, fundingStatus, factorFundedDate, status and payments; load paymentReceivedDate, fundedAt, actualReceived, paymentAmount and factoringStatus (status checked separately); transaction fundedDate, fundingStatus, netFundedAmount, feeAmount and grossAmount.

**UI evidence:** [legacy-ar-page-1.jpg](legacy-ar-page-1.jpg); [legacy-ar-page-25.jpg](legacy-ar-page-25.jpg); [legacy-load-row-1047.jpg](legacy-load-row-1047.jpg).


## 220 override invoices: invoice ledger

The load ID list is exhaustive for that invoice; full per-load values follow. The +2 result column compares invoice advance / factorFundedDate / paidAt, respectively. A missing date is not a contradictory date.

| Invoice | Invoice ID | Invoice date | Expected +2 | Payment history (method, saved date) | Invoice funding status | Invoice factorFundedDate | Tx fundedDate | Invoice paidAt (raw) | A/R invoice date; paid date (page) | +2: advance / funded / paid | Linked load IDs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| INV-2026-1047 | cdb3cb9d | 2026-01-04 | 2026-01-06 | Factoring 2026-01-06; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Jan 4, 2026; Dec 10, 2026 (p22) | match / missing / different | cd493cec, f23af678 |
| INV-2026-1049 | a5f95835 | 2026-02-08 | 2026-02-10 | Factoring 2026-02-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 8, 2026; Dec 10, 2026 (p22) | match / missing / different | fd1d1530, 68cb7dee, cabf0bf6, 103a6334, 4b8cffa5, 0ebd03a7 |
| INV-2026-1051 | cc8ea83c | 2026-02-08 | 2026-02-10 | Factoring 2026-02-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 8, 2026; Dec 10, 2026 (p22) | match / missing / different | 1e2a618d, d01b93d1, b9162fcd, ba6b7c5f, 0fa0d623, b13f41c2 |
| INV-2026-1053 | 33408290 | 2026-02-08 | 2026-02-10 | Factoring 2026-02-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 8, 2026; Dec 10, 2026 (p22) | match / missing / different | 6f682928, 09ffa96e, 1f675036, ebe809dc, afb95b9e, 439b01d8 |
| INV-2026-1055 | 002dcbeb | 2026-02-08 | 2026-02-10 | Factoring 2026-02-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 8, 2026; Dec 10, 2026 (p22) | match / missing / different | 7aac1e97, 4b4287c3, 7ad86f8b, c2706fd6, aab9d069, fba73632 |
| INV-2026-1057 | 5550d02f | 2026-01-11 | 2026-01-13 | Factoring 2026-01-13; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Jan 11, 2026; Dec 10, 2026 (p22) | match / missing / different | 36adf937, f9c84d0f, 8438838a, 05d4ad83, ff2bf3a0, 2f121775, 1a403b82, a4239aad, 3ac01f6f, 992ec209 |
| INV-2026-1059 | ef4e44e4 | 2026-02-15 | 2026-02-17 | Factoring 2026-02-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 15, 2026; Dec 10, 2026 (p22) | match / missing / different | 4e8d6097, 45069b96, ece50490, d37e6745 |
| INV-2026-1061 | 47efa3ee | 2026-02-15 | 2026-02-17 | Factoring 2026-02-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 15, 2026; Dec 10, 2026 (p22) | match / missing / different | 4f049a48, cbd11f3c, 884ce1a9, d61f9108 |
| INV-2026-1063 | 7ca4377f | 2026-02-15 | 2026-02-17 | Factoring 2026-02-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 15, 2026; Dec 10, 2026 (p22) | match / missing / different | ad38c681, d7f5a497, 4b747e88, d3183592 |
| INV-2026-1065 | 1edc318e | 2026-02-15 | 2026-02-17 | Factoring 2026-02-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 15, 2026; Dec 10, 2026 (p22) | match / missing / different | 82180230, 1533df26, 760db016, 5bbdbd83 |
| INV-2026-1067 | 9a430f8f | 2026-01-18 | 2026-01-20 | Factoring 2026-01-20; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Jan 18, 2026; Dec 10, 2026 (p21) | match / missing / different | 42645534, a98a0c44, 27c1e90f, 05939026, 18172e89, e44afc9c, 77e5a688, 8af83852, a6d767b5, a7574eee, 07dde765, 78e36250, 91412dd4 |
| INV-2026-1069 | c03207d5 | 2026-02-22 | 2026-02-24 | Factoring 2026-02-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 22, 2026; Dec 10, 2026 (p21) | match / missing / different | e799ffcd, 42b76122, 61bc23e9, 7b954994 |
| INV-2026-1071 | a242b3a7 | 2026-02-22 | 2026-02-24 | Factoring 2026-02-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 22, 2026; Dec 10, 2026 (p21) | match / missing / different | f939ac28, f63d83b2, daa3dd34, 659e218e |
| INV-2026-1073 | 241b85b2 | 2026-02-22 | 2026-02-24 | Factoring 2026-02-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 22, 2026; Dec 10, 2026 (p21) | match / missing / different | 9279ae01, 557c2161, 14f6c822, 61ff8e51 |
| INV-2026-1075 | 2faa4ce7 | 2026-02-22 | 2026-02-24 | Factoring 2026-02-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 22, 2026; Dec 10, 2026 (p21) | match / missing / different | a67967cf, a1b66c65, d5f314ff, 66ff3090 |
| INV-2026-1077 | d0e3d0f8 | 2026-01-25 | 2026-01-27 | Factoring 2026-01-27; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Jan 25, 2026; Dec 10, 2026 (p21) | match / missing / different | 0222f9d9, 3ca7f572, 779d3396, dd14199c, 4c2f3c75, b8004071, 704351c7, 241fd104, 70de945d, 41346528, 7267386b |
| INV-2026-1079 | 463aaec8 | 2026-03-01 | 2026-03-03 | Factoring 2026-03-03; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 1, 2026; Dec 10, 2026 (p21) | match / missing / different | 0a834b1a, dc6198ae, 019171f4, 34ed2b4a, 7f2a0d39, 21057496 |
| INV-2026-1081 | bed5b350 | 2026-03-01 | 2026-03-03 | Factoring 2026-03-03; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 1, 2026; Dec 10, 2026 (p21) | match / missing / different | d2ae5b5c, b400849d, aeffcf3d, 4d86c0b0, f75fad64, d1983bd6 |
| INV-2026-1083 | 4526e2a7 | 2026-03-01 | 2026-03-03 | Factoring 2026-03-03; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 1, 2026; Dec 10, 2026 (p21) | match / missing / different | 0c376d9a, 98a6aefa, 949e0d0f, 5be3840c, c5d23b2d, 0416f02f |
| INV-2026-1085 | 55f412d6 | 2026-03-01 | 2026-03-03 | Factoring 2026-03-03; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 1, 2026; Dec 10, 2026 (p21) | match / missing / different | 51fa592b, 0b572baa, aa7b94aa, 88e3f0cf, 5efd8a04, 40c9340b |
| INV-2026-1087 | 5a3a8051 | 2026-02-01 | 2026-02-03 | Factoring 2026-02-03; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 1, 2026; Dec 10, 2026 (p20) | match / missing / different | f7bfcbc0, a738f298, 5e5bbf07, a8ddd710, 2c009d2f, 344f2318 |
| INV-2026-1089 | 92002288 | 2026-03-08 | 2026-03-10 | Factoring 2026-03-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 8, 2026; Dec 10, 2026 (p20) | match / missing / different | b982cc69, 8334be96, 571a2a58, ede3c909, 92fe13ea, b399b603 |
| INV-2026-1091 | 98d9e998 | 2026-03-08 | 2026-03-10 | Factoring 2026-03-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 8, 2026; Dec 10, 2026 (p20) | match / missing / different | 078e172a, 987b153d, 0bd4c047, 44600951, 16885e28, 26b54939 |
| INV-2026-1093 | ae9cb6e8 | 2026-03-08 | 2026-03-10 | Factoring 2026-03-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 8, 2026; Dec 10, 2026 (p20) | match / missing / different | ccaf66eb, 95ba45c5, 1c602d8d, 6b0d3fce, 69248a36, d104f63c |
| INV-2026-1095 | cbb4f42a | 2026-03-08 | 2026-03-10 | Factoring 2026-03-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 8, 2026; Dec 10, 2026 (p20) | match / missing / different | d193a6f2, 7d2519d3, 28e71085, ef63ab34, 38caf997, 7da0bcf0 |
| INV-2026-1097 | d2e0a438 | 2026-02-08 | 2026-02-10 | Factoring 2026-02-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 8, 2026; Dec 10, 2026 (p20) | match / missing / different | 69547cca, 9fc00af8, c605c3e3, 551252b3, 64944e4e, 6ba3b338 |
| INV-2026-1099 | f75f14cd | 2026-03-15 | 2026-03-17 | Factoring 2026-03-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 15, 2026; Dec 10, 2026 (p20) | match / missing / different | ae12042a, 9a2c5c1d, 99f03b62, 53a766ec |
| INV-2026-1101 | 6d5aadf0 | 2026-03-15 | 2026-03-17 | Factoring 2026-03-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 15, 2026; Dec 10, 2026 (p20) | match / missing / different | dfaac4f4, 4cdef516, 1b340c70, 0368cfcf |
| INV-2026-1103 | 153bf5b2 | 2026-03-15 | 2026-03-17 | Factoring 2026-03-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 15, 2026; Dec 10, 2026 (p20) | match / missing / different | 47ffee97, 77de75a2, 1ad7f92d, 2cef3575 |
| INV-2026-1105 | 77357867 | 2026-03-15 | 2026-03-17 | Factoring 2026-03-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 15, 2026; Dec 10, 2026 (p20) | match / missing / different | 7feae65a, 00ca5151, a228eb63, 35a2e6d6 |
| INV-2026-1107 | b831c3ca | 2026-02-15 | 2026-02-17 | Factoring 2026-02-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 15, 2026; Dec 10, 2026 (p19) | match / missing / different | 2ef3688c, e6dc918e, 99437b89, 4d04d577 |
| INV-2026-1109 | 89130065 | 2026-03-22 | 2026-03-24 | Factoring 2026-03-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 22, 2026; Dec 10, 2026 (p19) | match / missing / different | 0369b29b, 003151d5, 8d65db05, 2bfd35fa |
| INV-2026-1111 | 302b600d | 2026-03-22 | 2026-03-24 | Factoring 2026-03-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 22, 2026; Dec 10, 2026 (p19) | match / missing / different | 3f5d0b89, 77878c11, 5e63b41e, 36233dcc |
| INV-2026-1113 | ccca3722 | 2026-03-22 | 2026-03-24 | Factoring 2026-03-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 22, 2026; Dec 10, 2026 (p19) | match / missing / different | 29c07099, e288bf87, 3e00bfce, e0fb1192 |
| INV-2026-1115 | df8acdd8 | 2026-03-22 | 2026-03-24 | Factoring 2026-03-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 22, 2026; Dec 10, 2026 (p19) | match / missing / different | 9a8fab35, d14a57de, 0994412e, 47b4b6e9 |
| INV-2026-1117 | ad1d176e | 2026-02-22 | 2026-02-24 | Factoring 2026-02-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Feb 22, 2026; Dec 10, 2026 (p19) | match / missing / different | fd32b906, 31c2e151, 3983781c, 57746bdb |
| INV-2026-1119 | 2af147bb | 2026-03-29 | 2026-03-31 | Factoring 2026-03-31; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 29, 2026; Dec 10, 2026 (p19) | match / missing / different | 983bfde6, 82ea8d09, 952fbd82, 1b72492c, 8d9f78ab, 38fc6195 |
| INV-2026-1121 | d3f79fa3 | 2026-03-29 | 2026-03-31 | Factoring 2026-03-31; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 29, 2026; Dec 10, 2026 (p19) | match / missing / different | 9811a44a, b7e840c3, 88d5af2f, 22bf1fb1, a59bbfd8, f7ed97e8 |
| INV-2026-1123 | a670afde | 2026-03-29 | 2026-03-31 | Factoring 2026-03-31; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 29, 2026; Dec 10, 2026 (p19) | match / missing / different | d79135d8, 444a999c, 50ed4944, 8b278c8f, 4b7d2f42, 88a3ef26 |
| INV-2026-1125 | e91ce8d2 | 2026-03-29 | 2026-03-31 | Factoring 2026-03-31; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 29, 2026; Dec 10, 2026 (p19) | match / missing / different | 11551976, d6ac9339, 839c5d30, a691ea90, f147f904, 1b8412c0 |
| INV-2026-1127 | fe1aca75 | 2026-03-01 | 2026-03-03 | Factoring 2026-03-03; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 1, 2026; Dec 10, 2026 (p18) | match / missing / different | f69f7d08, 7d9ac97b, 39236b64, 818bb275, 21de6d7b, 0e87c37e |
| INV-2026-1129 | 6dcf4789 | 2026-04-05 | 2026-04-07 | Factoring 2026-04-07; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 5, 2026; Dec 10, 2026 (p18) | match / missing / different | 3c4700e5, 062b335c, 04bf2fea, f5d8aa0d |
| INV-2026-1131 | 63c07482 | 2026-04-05 | 2026-04-07 | Factoring 2026-04-07; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 5, 2026; Dec 10, 2026 (p18) | match / missing / different | caebf3cb, 9fe92581, 1a35bc50, c748a9d7 |
| INV-2026-1133 | 0d070485 | 2026-04-05 | 2026-04-07 | Factoring 2026-04-07; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 5, 2026; Dec 10, 2026 (p18) | match / missing / different | fccf497c, c6fe6fe3, e7d12e62, 71e0d722 |
| INV-2026-1135 | b3513dfb | 2026-04-05 | 2026-04-07 | Factoring 2026-04-07; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 5, 2026; Dec 10, 2026 (p18) | match / missing / different | e94153fa, dfdf1d17, a467e169, fb4f9992 |
| INV-2026-1137 | d06917bd | 2026-03-08 | 2026-03-10 | Factoring 2026-03-10; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 8, 2026; Dec 10, 2026 (p18) | match / missing / different | 88d32fda, f2568bd6, 14f73bab, 172f5d9b, eca9f2e8, d1e7cbf5 |
| INV-2026-1139 | 498d8429 | 2026-04-12 | 2026-04-14 | Factoring 2026-04-14; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 12, 2026; Dec 10, 2026 (p18) | match / missing / different | 7b4f9129, b3fe82d9, 5cfb9593, d2432b27 |
| INV-2026-1141 | 32dc31c9 | 2026-04-12 | 2026-04-14 | Factoring 2026-04-14; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 12, 2026; Dec 10, 2026 (p18) | match / missing / different | 85bc6cda, 41aec0ef, 18b584f6, ad0398e1 |
| INV-2026-1143 | 17cdf4ae | 2026-04-12 | 2026-04-14 | Factoring 2026-04-14; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 12, 2026; Dec 10, 2026 (p18) | match / missing / different | ec13ba87, cac3533b, d16c0f70, 1b1b50be |
| INV-2026-1145 | a1565c52 | 2026-04-12 | 2026-04-14 | Factoring 2026-04-14; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 12, 2026; Dec 10, 2026 (p18) | match / missing / different | 29c0ca93, cb6f85e0, c447d40c, 4ee755b0 |
| INV-2026-1147 | dd67cc5d | 2026-03-15 | 2026-03-17 | Factoring 2026-03-17; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 15, 2026; Dec 10, 2026 (p17) | match / missing / different | 64cfc666, 2ee0802f, bf3e5fd8, dd8ea322 |
| INV-2026-1149 | ec82de07 | 2026-04-19 | 2026-04-21 | Factoring 2026-04-21; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 19, 2026; Dec 10, 2026 (p17) | match / missing / different | e895e7f5, 60c4a283, 7c597a89, 02306cc9 |
| INV-2026-1151 | fab66c83 | 2026-04-19 | 2026-04-21 | Factoring 2026-04-21; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 19, 2026; Dec 10, 2026 (p17) | match / missing / different | dfc3a26b, 21bd8295, 7840d6a1, 91d9bfc2 |
| INV-2026-1153 | f0985721 | 2026-04-19 | 2026-04-21 | Factoring 2026-04-21; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 19, 2026; Dec 10, 2026 (p17) | match / missing / different | dbc89c40, 6f7bb6b9, 18c15b0e, 3bc53d51 |
| INV-2026-1155 | dd684f9a | 2026-04-19 | 2026-04-21 | Factoring 2026-04-21; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 19, 2026; Dec 10, 2026 (p17) | match / missing / different | a5d37f55, 19b75fbf, 22c25df0, 23752fad |
| INV-2026-1157 | 1eb951ef | 2026-03-22 | 2026-03-24 | Factoring 2026-03-24; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Mar 22, 2026; Dec 10, 2026 (p17) | match / missing / different | fae1de39, 1eefa114, c2f6c764, 0c9c57bc |
| INV-2026-1159 | f76498c9 | 2026-04-26 | 2026-04-28 | Factoring 2026-04-28; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 26, 2026; Dec 10, 2026 (p17) | match / missing / different | 89420db3, 2422376b, 1d8dc236, 4c4ebd8a, 73cd780b, b67e0ae4 |
| INV-2026-1161 | 45a53e94 | 2026-04-26 | 2026-04-28 | Factoring 2026-04-28; ACH 2026-12-10 | submitted | not set | not set | 2026-12-10 | Apr 26, 2026; Dec 10, 2026 (p17) | match / missing / different | 32a91a1e, 83822d65, 64c61ef0, 3f925363, 8a8f1880, 41f11fd5 |
| INV-2026-1163 | 193b9a92 | 2026-04-26 | 2026-04-28 | Factoring 2026-04-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:10.956Z | Apr 26, 2026; Dec 10, 2026 (p17) | match / different / different | 3399b6f7, b5a0eae8, be7de040, ff706582, 47a525fa, d8d21b9c |
| INV-2026-1165 | 4b34c447 | 2026-04-26 | 2026-04-28 | Factoring 2026-04-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:36.561Z | Apr 26, 2026; Dec 10, 2026 (p17) | match / different / different | f19388e3, ed942887, 25c64f47, ebfb1ec2, 65d2591a, 579f64c4 |
| INV-2026-1167 | 684e407d | 2026-03-29 | 2026-03-31 | Factoring 2026-03-31 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:37.666Z | Mar 29, 2026; Dec 10, 2026 (p16) | match / different / different | 3fe7c35b, 3a157023, 26315db4, c8f6da83, 64076ac4, 3b8f9d7b |
| INV-2026-1169 | 007f36bb | 2026-05-03 | 2026-05-05 | Factoring 2026-05-05 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:38.521Z | May 3, 2026; Dec 10, 2026 (p16) | match / different / different | 91680d60, 7f7f75ee, d1bf4fc1, c1fc07f3 |
| INV-2026-1171 | 7630ce23 | 2026-05-03 | 2026-05-05 | Factoring 2026-05-05 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:39.285Z | May 3, 2026; Dec 10, 2026 (p16) | match / different / different | 6b93b216, c7c6cc16, e0cd48a4, 68f4fe41 |
| INV-2026-1173 | 6b201dd9 | 2026-05-03 | 2026-05-05 | Factoring 2026-05-05 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:40.038Z | May 3, 2026; Dec 10, 2026 (p16) | match / different / different | 3109b461, ff637ff7, a261c2c0, 8421706b |
| INV-2026-1175 | 0578eb86 | 2026-05-03 | 2026-05-05 | Factoring 2026-05-05 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:40.820Z | May 3, 2026; Dec 10, 2026 (p16) | match / different / different | 7992e93b, 0d4aad4a, 9ea58fcd, b3790383 |
| INV-2026-1177 | e5abca41 | 2026-04-05 | 2026-04-07 | Factoring 2026-04-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:41.665Z | Apr 5, 2026; Dec 10, 2026 (p16) | match / different / different | 02ce4967, f6c7bbcc, 07e2e08e, 0f92ead3 |
| INV-2026-1179 | 73049fc2 | 2026-05-10 | 2026-05-12 | Factoring 2026-05-12 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:42.638Z | May 10, 2026; Dec 10, 2026 (p16) | match / different / different | 4b2c6f14, 6dd4d4bd, 004798aa, 1bb3e7ae |
| INV-2026-1181 | b45692a9 | 2026-05-10 | 2026-05-12 | Factoring 2026-05-12 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:43.520Z | May 10, 2026; Dec 10, 2026 (p16) | match / different / different | 40bf02e2, b2fae6f9, 43ef0672, a3d8fc04 |
| INV-2026-1183 | 3884ff57 | 2026-05-10 | 2026-05-12 | Factoring 2026-05-12 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:44.381Z | May 10, 2026; Dec 10, 2026 (p16) | match / different / different | 1fce234a, 52121bf4, 5aa0a251, 5f13c03e |
| INV-2026-1185 | 2a5bda66 | 2026-05-10 | 2026-05-12 | Factoring 2026-05-12 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:45.110Z | May 10, 2026; Dec 10, 2026 (p16) | match / different / different | d2e4dac4, 9130bd0b, dce15add, d9f6c5d1 |
| INV-2026-1187 | de68b11f | 2026-04-12 | 2026-04-14 | Factoring 2026-04-14 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:45.898Z | Apr 12, 2026; Dec 10, 2026 (p15) | match / different / different | 732bab18, cbf2a932, 1878887a, 10ee137e |
| INV-2026-1189 | cfdbb333 | 2026-05-17 | 2026-05-19 | Factoring 2026-05-19 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:46.870Z | May 17, 2026; Dec 10, 2026 (p15) | match / different / different | 933c3963, fb8495be, 76336c48, 1aea6402, db4bf031, 5d5798a1 |
| INV-2026-1191 | 5773d16b | 2026-05-17 | 2026-05-19 | Factoring 2026-05-19 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:47.768Z | May 17, 2026; Dec 10, 2026 (p15) | match / different / different | 5e0e403b, 361cb3db, 0fa2c4ae, 1a020f9c, 32e1aa1e, 8af8bbf4 |
| INV-2026-1193 | dd2731b2 | 2026-05-17 | 2026-05-19 | Factoring 2026-05-19 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:48.633Z | May 17, 2026; Dec 10, 2026 (p15) | match / different / different | 023ffb4d, ebe5a890, 523ece5b, e47685ca, 1b07104a, 2074b123 |
| INV-2026-1195 | e4473b31 | 2026-05-17 | 2026-05-19 | Factoring 2026-05-19 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:35:49.507Z | May 17, 2026; Dec 10, 2026 (p15) | match / different / different | 8028be4e, 32630fa7, b8471f92, 65f32af9, 0659a32d, a7899f3f |
| INV-2026-1197 | 8c040734 | 2026-04-19 | 2026-04-21 | Factoring 2026-04-21 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:31.094Z | Apr 19, 2026; Dec 10, 2026 (p15) | match / different / different | 23eea7be, 15c94323, f67334bb |
| INV-2026-1199 | 0b5b3d8a | 2026-05-24 | 2026-05-26 | Factoring 2026-05-26 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:48.737Z | May 24, 2026; Dec 10, 2026 (p15) | match / different / different | 2c2beb9c, f4745b42, 348b7a5e, 201acadd |
| INV-2026-1201 | a82df1f1 | 2026-05-24 | 2026-05-26 | Factoring 2026-05-26 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:49.448Z | May 24, 2026; Dec 10, 2026 (p15) | match / different / different | de0c3732, 363de388, 48de409f, d81a0f56 |
| INV-2026-1203 | 1931e5ae | 2026-05-24 | 2026-05-26 | Factoring 2026-05-26 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:50.126Z | May 24, 2026; Dec 10, 2026 (p15) | match / different / different | 80caebb5, 7ab0dba0, 0f582a28, ac048b6e |
| INV-2026-1205 | 3e554b3a | 2026-05-24 | 2026-05-26 | Factoring 2026-05-26 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:50.782Z | May 24, 2026; Dec 10, 2026 (p15) | match / different / different | 97c3a0ad, 358aa527, a88d96e5, 6072bb61 |
| INV-2026-1207 | c1c643d2 | 2026-04-26 | 2026-04-28 | Factoring 2026-04-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:51.621Z | Apr 26, 2026; Dec 10, 2026 (p14) | match / different / different | 7c61811e, 71934f98, 6fb8c3de, 21f591d4, 860ffb64, 17c2a5b0 |
| INV-2026-1209 | edaf4430 | 2026-05-31 | 2026-06-02 | Factoring 2026-06-02 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:52.382Z | May 31, 2026; Dec 10, 2026 (p14) | match / different / different | 44500baa, 5d48eea7, f9291d17, 0f636c48 |
| INV-2026-1211 | 9165d0d4 | 2026-05-31 | 2026-06-02 | Factoring 2026-06-02 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:53.116Z | May 31, 2026; Dec 10, 2026 (p14) | match / different / different | 27d43c86, fa6d40c4, a70c31cf, a262caa1 |
| INV-2026-1213 | 0f38b0fc | 2026-05-31 | 2026-06-02 | Factoring 2026-06-02 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:53.845Z | May 31, 2026; Dec 10, 2026 (p14) | match / different / different | 5f6baa68, 340115d2, 36176de2, d81f8184 |
| INV-2026-1215 | 37162764 | 2026-05-31 | 2026-06-02 | Factoring 2026-06-02 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:54.545Z | May 31, 2026; Dec 10, 2026 (p14) | match / different / different | 4496ebef, b69afc7a, d5123ec7, fe0b5442 |
| INV-2026-1217 | 364e3bee | 2026-05-03 | 2026-05-05 | Factoring 2026-05-05 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:55.317Z | May 3, 2026; Dec 10, 2026 (p14) | match / different / different | 05d724c0, da83aef3, 798cfecf, b230f9a3 |
| INV-2026-1219 | 70907dc8 | 2026-06-07 | 2026-06-09 | Factoring 2026-06-09 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:55.950Z | Jun 7, 2026; Dec 10, 2026 (p14) | match / different / different | a16b1f80, e4c82ede, 9b0e25db, 7a31dfad |
| INV-2026-1221 | d2556dab | 2026-06-07 | 2026-06-09 | Factoring 2026-06-09 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:56.591Z | Jun 7, 2026; Dec 10, 2026 (p14) | match / different / different | c14bc72d, 6547c950, fc04c92d, 54d7d13c |
| INV-2026-1223 | 6fbf4e84 | 2026-06-07 | 2026-06-09 | Factoring 2026-06-09 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:57.224Z | Jun 7, 2026; Dec 10, 2026 (p14) | match / different / different | 993840aa, 0ed8354e, 8cbcc350, b2bf646f |
| INV-2026-1225 | 290985c3 | 2026-06-07 | 2026-06-09 | Factoring 2026-06-09 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:57.892Z | Jun 7, 2026; Dec 10, 2026 (p14) | match / different / different | 46cdbc46, 49122895, 5da8a3af, f84c0f37 |
| INV-2026-1227 | 56318dad | 2026-05-10 | 2026-05-12 | Factoring 2026-05-12 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:58.614Z | May 10, 2026; Dec 10, 2026 (p13) | match / different / different | 63195f01, 10b98eba, 62e0a034, 3d5f8894 |
| INV-2026-1229 | 60fac34e | 2026-06-14 | 2026-06-16 | Factoring 2026-06-16 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:36:59.377Z | Jun 14, 2026; Dec 10, 2026 (p13) | match / different / different | f0cf52b4, a928d910, d501264b, ac0fbeac, 48ebc38d, 71db3464 |
| INV-2026-1231 | 39615726 | 2026-06-14 | 2026-06-16 | Factoring 2026-06-16 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:00.100Z | Jun 14, 2026; Dec 10, 2026 (p13) | match / different / different | f90710b5, a620eb5c, 10b52ec9, ada5ea9a, 726a9335, 5945873e |
| INV-2026-1233 | cc2e292d | 2026-06-14 | 2026-06-16 | Factoring 2026-06-16 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:00.984Z | Jun 14, 2026; Dec 10, 2026 (p13) | match / different / different | 6ce6342e, bc52ad7e, 5ba988c8, 47a98c71, 4bae0ab0, 15815b02 |
| INV-2026-1235 | 0677f6ee | 2026-06-14 | 2026-06-16 | Factoring 2026-06-16 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:01.784Z | Jun 14, 2026; Dec 10, 2026 (p13) | match / different / different | 1ded5ac9, d19bc4ea, 7a7b9c9f, 4a5b5412, bf638783, 2308da41 |
| INV-2026-1237 | ac0dba28 | 2026-05-17 | 2026-05-19 | Factoring 2026-05-19 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:02.590Z | May 17, 2026; Dec 10, 2026 (p13) | match / different / different | 383ec491, 9e67bc4e, 76ed5f2a, 7b1cb349, cc083ccf, 387ebd92 |
| INV-2026-1239 | ee7d1a66 | 2026-06-21 | 2026-06-23 | Factoring 2026-06-23 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:03.268Z | Jun 21, 2026; Dec 10, 2026 (p13) | match / different / different | 1b317eb3, 32d6e77d, c37e817f, 178f2915 |
| INV-2026-1241 | 76117299 | 2026-06-21 | 2026-06-23 | Factoring 2026-06-23 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:03.928Z | Jun 21, 2026; Dec 10, 2026 (p13) | match / different / different | 46a3d283, 857b88c1, 7c2072c8, 35746d3d |
| INV-2026-1243 | 7142479f | 2026-06-21 | 2026-06-23 | Factoring 2026-06-23 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:04.566Z | Jun 21, 2026; Dec 10, 2026 (p13) | match / different / different | 28a52ddc, 785f4861, 6bf36694, b0cb7054 |
| INV-2026-1245 | ca9779b4 | 2026-06-21 | 2026-06-23 | Factoring 2026-06-23 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:05.221Z | Jun 21, 2026; Dec 10, 2026 (p13) | match / different / different | 61dcd698, 895b69cf, f0db44ba, 7932df95 |
| INV-2026-1247 | 029e83ff | 2026-05-24 | 2026-05-26 | Factoring 2026-05-26 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:05.894Z | May 24, 2026; Dec 10, 2026 (p12) | match / different / different | 5f6d6c70, 375dc9fa, aea00345, b6dd0557 |
| INV-2026-1249 | 8691ca7a | 2026-06-28 | 2026-06-30 | Factoring 2026-06-30 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:06.531Z | Jun 28, 2026; Dec 10, 2026 (p12) | match / different / different | 883820ae, 7494a492, 21975615, b25312fa |
| INV-2026-1251 | 8bf51461 | 2026-06-28 | 2026-06-30 | Factoring 2026-06-30 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:07.135Z | Jun 28, 2026; Dec 10, 2026 (p12) | match / different / different | 48027abb, 25f51200, 7cbcb2ae, 898704da |
| INV-2026-1253 | 2633d8e0 | 2026-06-28 | 2026-06-30 | Factoring 2026-06-30 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:07.779Z | Jun 28, 2026; Dec 10, 2026 (p12) | match / different / different | 45ab1703, 029e7ddb, 6d0736d4, 28108b0c |
| INV-2026-1255 | 79c1f5c4 | 2026-06-28 | 2026-06-30 | Factoring 2026-06-30 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:08.388Z | Jun 28, 2026; Dec 10, 2026 (p12) | match / different / different | 3ddc38ef, ca9b3bdb, 6fce2ecd, f58af129 |
| INV-2026-1257 | 9896b41a | 2026-05-31 | 2026-06-02 | Factoring 2026-06-02 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:09.051Z | May 31, 2026; Dec 10, 2026 (p12) | match / different / different | 70bd15e7, affc8ee8, 8a2f8743, 868563c3 |
| INV-2026-1259 | a6069f3f | 2026-07-05 | 2026-07-07 | Factoring 2026-07-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:09.796Z | Jul 5, 2026; Dec 10, 2026 (p12) | match / different / different | ff2c72a3, 9351e183, f8d7fcd2, 37f0274d, d3305c5a, a0470a99 |
| INV-2026-1261 | 7bc1eebb | 2026-07-05 | 2026-07-07 | Factoring 2026-07-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:10.540Z | Jul 5, 2026; Dec 10, 2026 (p12) | match / different / different | 17f12451, f5ec3737, 31982234, 13e0a5a0, 419af9d5, 433c8a5f |
| INV-2026-1263 | 834e9967 | 2026-07-05 | 2026-07-07 | Factoring 2026-07-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:11.258Z | Jul 5, 2026; Dec 10, 2026 (p12) | match / different / different | 763a5072, b691a71a, 1f8ed5ea, 7169755b, 5aa9c8f3, f4ec670e |
| INV-2026-1265 | 4eaa3358 | 2026-07-05 | 2026-07-07 | Factoring 2026-07-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:11.948Z | Jul 5, 2026; Dec 10, 2026 (p12) | match / different / different | 12607b2d, b1de920d, 238be793, e5214547, 3b56ce20, a5059fc3 |
| INV-2026-1267 | 2ac2ee94 | 2026-06-07 | 2026-06-09 | Factoring 2026-06-09 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:12.633Z | Jun 7, 2026; Dec 10, 2026 (p11) | match / different / different | ef1ac03f, 0836ff01, 81c4cf4f, 0e2c171b |
| INV-2026-1269 | 15b4a063 | 2026-07-12 | 2026-07-14 | Factoring 2026-07-14 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:13.242Z | Jul 12, 2026; Dec 10, 2026 (p11) | match / different / different | 5110dcab, 7cad28ab, d941d1ba, 20cd60a8 |
| INV-2026-1271 | c33eeaa1 | 2026-07-12 | 2026-07-14 | Factoring 2026-07-14 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:13.881Z | Jul 12, 2026; Dec 10, 2026 (p11) | match / different / different | 5c4f5788, b394898b, e1bd418e, 8d4df91a |
| INV-2026-1273 | 196409fc | 2026-07-12 | 2026-07-14 | Factoring 2026-07-14 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:14.608Z | Jul 12, 2026; Dec 10, 2026 (p11) | match / different / different | ffd1c87a, 80ddd01c, 92618df1, c23729e0 |
| INV-2026-1275 | 879600d1 | 2026-07-12 | 2026-07-14 | Factoring 2026-07-14 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:15.390Z | Jul 12, 2026; Dec 10, 2026 (p11) | match / different / different | 2146d0fc, 25fd781e, 009d1415, 25c2b8f4 |
| INV-2026-1277 | ed618bf0 | 2026-06-14 | 2026-06-16 | Factoring 2026-06-16 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:16.186Z | Jun 14, 2026; Dec 10, 2026 (p11) | match / different / different | 85c42230, 351c1781, 142f8dd3, 1a55127f, 07568504, a10f010b |
| INV-2026-1279 | b5a326ee | 2026-07-19 | 2026-07-21 | Factoring 2026-07-21 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:23.380Z | Jul 19, 2026; Dec 10, 2026 (p11) | match / different / different | f6faa3dc, b51223b0, 4b609a1a, e1aa1867 |
| INV-2026-1281 | 974dd22f | 2026-07-19 | 2026-07-21 | Factoring 2026-07-21 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:24.146Z | Jul 19, 2026; Dec 10, 2026 (p11) | match / different / different | 1d053132, 870d5336, 158921a4, 9e306f36 |
| INV-2026-1283 | 40538d06 | 2026-07-19 | 2026-07-21 | Factoring 2026-07-21 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:24.909Z | Jul 19, 2026; Dec 10, 2026 (p11) | match / different / different | a7a26c7a, b7f24b98, b8df66ee, eb7a1d5e |
| INV-2026-1285 | 62cd46b2 | 2026-07-19 | 2026-07-21 | Factoring 2026-07-21 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:25.912Z | Jul 19, 2026; Dec 10, 2026 (p11) | match / different / different | 135d9012, ec50ce74, 6320b8e1, e396619f |
| INV-2026-1287 | 31f19c55 | 2026-06-21 | 2026-06-23 | Factoring 2026-06-23 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:26.713Z | Jun 21, 2026; Dec 10, 2026 (p10) | match / different / different | 987181af, 4ce8e1f7, 77dcf8a3, 87338088 |
| INV-2026-1289 | 5ac066cc | 2026-07-26 | 2026-07-28 | Factoring 2026-07-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:27.481Z | Jul 26, 2026; Dec 10, 2026 (p10) | match / different / different | 9d1500e8, 45ceabe5, 4bc33a61, 5af86dbb, a17410c1, 6bf3ce24 |
| INV-2026-1291 | 8af54968 | 2026-07-26 | 2026-07-28 | Factoring 2026-07-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:28.238Z | Jul 26, 2026; Dec 10, 2026 (p10) | match / different / different | da9fd7cf, 0667601e, d786a10d, 08ba846c, 80315145, ad452cb4 |
| INV-2026-1293 | e8c44744 | 2026-07-26 | 2026-07-28 | Factoring 2026-07-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:28.945Z | Jul 26, 2026; Dec 10, 2026 (p10) | match / different / different | 44abf9d2, 3661fd89, 074df7dc, 460f941b, 06926b45, cd8a5300 |
| INV-2026-1295 | 0a5f83e3 | 2026-07-26 | 2026-07-28 | Factoring 2026-07-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:29.642Z | Jul 26, 2026; Dec 10, 2026 (p10) | match / different / different | 2b610d1c, 9601ec73, 7a1827f1, c16de528, 21b5f71c, 40b4cf87 |
| INV-2026-1297 | d992eb23 | 2026-06-28 | 2026-06-30 | Factoring 2026-06-30 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:30.267Z | Jun 28, 2026; Dec 10, 2026 (p10) | match / different / different | cbe1fa52, fb5fce16, 683677a1, e8ce2433 |
| INV-2026-1299 | f806e71b | 2026-08-02 | 2026-08-04 | Factoring 2026-08-04 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:31.063Z | Aug 2, 2026; Dec 10, 2026 (p10) | match / different / different | cc4b722e, e26f7fcd, 87f91021, 8acc3f4b |
| INV-2026-1301 | 475da800 | 2026-08-02 | 2026-08-04 | Factoring 2026-08-04 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:31.876Z | Aug 2, 2026; Dec 10, 2026 (p10) | match / different / different | 57f4a3d8, 96c1e61e, 37e78696, 9caa246b |
| INV-2026-1303 | a749a7a8 | 2026-08-02 | 2026-08-04 | Factoring 2026-08-04 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:32.473Z | Aug 2, 2026; Dec 10, 2026 (p10) | match / different / different | f5ea29fc, 3b4fd22a, efeac4e6, 4f1a5f23 |
| INV-2026-1305 | 75f877af | 2026-08-02 | 2026-08-04 | Factoring 2026-08-04 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:33.065Z | Aug 2, 2026; Dec 10, 2026 (p10) | match / different / different | 9bb99d99, af160324, 5da62cfb, c78a134d |
| INV-2026-1307 | 99631e37 | 2026-07-05 | 2026-07-07 | Factoring 2026-07-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:33.765Z | Jul 5, 2026; Dec 10, 2026 (p9) | match / different / different | 6cf3bce4, 858d3907, 024478f9, 8e7c5f76, c701edd3, 5db94833 |
| INV-2026-1309 | 6efa1bf3 | 2026-08-09 | 2026-08-11 | Factoring 2026-08-11 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:34.354Z | Aug 9, 2026; Dec 10, 2026 (p9) | match / different / different | d4336f7c, 2596240c, 05a41f2f, 7bd7501c |
| INV-2026-1311 | c0d0c752 | 2026-08-09 | 2026-08-11 | Factoring 2026-08-11 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:34.994Z | Aug 9, 2026; Dec 10, 2026 (p9) | match / different / different | 03727458, 1eb03161, 2695c579, 5e1886f4 |
| INV-2026-1313 | 933575c9 | 2026-08-09 | 2026-08-11 | Factoring 2026-08-11 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:35.573Z | Aug 9, 2026; Dec 10, 2026 (p9) | match / different / different | 3a423f94, f879509e, f5a7ca35, 4fbbfef5 |
| INV-2026-1315 | fb726b69 | 2026-08-09 | 2026-08-11 | Factoring 2026-08-11 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:36.125Z | Aug 9, 2026; Dec 10, 2026 (p9) | match / different / different | e054d6c6, 9ab893f8, 0ce8877b, bae7b8d9 |
| INV-2026-1317 | da9352ae | 2026-07-12 | 2026-07-14 | Factoring 2026-07-14 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:36.743Z | Jul 12, 2026; Dec 10, 2026 (p9) | match / different / different | 14a13a94, 913440f2, a8bd9fb1, 84795e8b |
| INV-2026-1319 | 740f05d6 | 2026-08-16 | 2026-08-18 | Factoring 2026-08-18 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:37.335Z | Aug 16, 2026; Dec 10, 2026 (p9) | match / different / different | 6e6054f4, 2ec34ea1, 01471f27, 07217fc0 |
| INV-2026-1321 | f82b6d37 | 2026-08-16 | 2026-08-18 | Factoring 2026-08-18 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:37.921Z | Aug 16, 2026; Dec 10, 2026 (p9) | match / different / different | fb0a7920, 76a3a6c5, d4c50bfd, 7689b578 |
| INV-2026-1323 | 20b8872b | 2026-08-16 | 2026-08-18 | Factoring 2026-08-18 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:38.529Z | Aug 16, 2026; Dec 10, 2026 (p9) | match / different / different | 52b838c6, dd755887, ebd09fdc, b28c4922 |
| INV-2026-1325 | 8ad0bfd4 | 2026-08-16 | 2026-08-18 | Factoring 2026-08-18 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:39.066Z | Aug 16, 2026; Dec 10, 2026 (p9) | match / different / different | d95f9f4c, 4e75e27f, 72ff689f |
| INV-2026-1327 | e4c02207 | 2026-07-19 | 2026-07-21 | Factoring 2026-07-21 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:39.827Z | Jul 19, 2026; Dec 10, 2026 (p8) | match / different / different | 38d49cba, 98db3ab6, 443851e7, eef3ad3d |
| INV-2026-1329 | e93b3fdb | 2026-08-23 | 2026-08-25 | Factoring 2026-08-25 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:40.506Z | Aug 23, 2026; Dec 10, 2026 (p8) | match / different / different | 20210bd0, c46553bb, 740b4ef5, eeb3b7f6, d25caf3a, 0b933b3d |
| INV-2026-1331 | 3e50f2c9 | 2026-08-23 | 2026-08-25 | Factoring 2026-08-25 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:41.233Z | Aug 23, 2026; Dec 10, 2026 (p8) | match / different / different | dee47dd3, 93a28f03, 79ca1d48, 1600fa78, 218c50fd, e7abfbc0 |
| INV-2026-1333 | a5126833 | 2026-08-23 | 2026-08-25 | Factoring 2026-08-25 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:41.882Z | Aug 23, 2026; Dec 10, 2026 (p8) | match / different / different | 1ba443c6, e8fb1797, b1684df6, 1a8f4084, 7de9b31b, 5a12bbec |
| INV-2026-1335 | 03b5ad3f | 2026-08-23 | 2026-08-25 | Factoring 2026-08-25 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:42.555Z | Aug 23, 2026; Dec 10, 2026 (p8) | match / different / different | 7e4ca2bc, 2a3a343e, 6411fb45, 2de540d2, bcbc3abf, d26d5f7e |
| INV-2026-1337 | c75211a9 | 2026-07-26 | 2026-07-28 | Factoring 2026-07-28 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:43.290Z | Jul 26, 2026; Dec 10, 2026 (p8) | match / different / different | 3eab0150, e794fa16, 64eb9f95, 929eab7e, 5032da5f, 641451bb |
| INV-2026-1339 | fec4bdf7 | 2026-08-30 | 2026-09-01 | Factoring 2026-09-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:43.908Z | Aug 30, 2026; Dec 10, 2026 (p8) | match / different / different | 6ec51fd7, 21dc6216, 85f8f851, 8c37d63c |
| INV-2026-1341 | 16e22047 | 2026-08-30 | 2026-09-01 | Factoring 2026-09-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:44.477Z | Aug 30, 2026; Dec 10, 2026 (p8) | match / different / different | 2cbda031, b03a19a6, ccdf332e, 45f6135a |
| INV-2026-1343 | 18839377 | 2026-08-30 | 2026-09-01 | Factoring 2026-09-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:45.025Z | Aug 30, 2026; Dec 10, 2026 (p8) | match / different / different | 7ea2cada, 6586fdf1, da4cfc5c, c2671b2b |
| INV-2026-1345 | a6ace1a6 | 2026-08-30 | 2026-09-01 | Factoring 2026-09-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:45.596Z | Aug 30, 2026; Dec 10, 2026 (p8) | match / different / different | 1e3997d0, e944dadf, e9caaa5d, 2f554f95 |
| INV-2026-1347 | 2d4d57c9 | 2026-08-02 | 2026-08-04 | Factoring 2026-08-04 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:46.161Z | Aug 2, 2026; Dec 10, 2026 (p7) | match / different / different | a9da8b36, 273ebb47, bb62f550, f87a4ef8 |
| INV-2026-1349 | 00c46940 | 2026-09-06 | 2026-09-08 | Factoring 2026-09-08 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:46.759Z | Sep 6, 2026; Dec 10, 2026 (p7) | match / different / different | 225d3b15, 37694590, ec059ecb, c1da2730 |
| INV-2026-1351 | c6662197 | 2026-09-06 | 2026-09-08 | Factoring 2026-09-08 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:47.275Z | Sep 6, 2026; Dec 10, 2026 (p7) | match / different / different | 2bdc20ff, b924be1a, f2ada783, 31467c74 |
| INV-2026-1353 | d672e6e9 | 2026-09-06 | 2026-09-08 | Factoring 2026-09-08 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:47.824Z | Sep 6, 2026; Dec 10, 2026 (p7) | match / different / different | 25038f6c, 11435c81, c137aac1, 109a9679 |
| INV-2026-1355 | 5e641ad0 | 2026-09-06 | 2026-09-08 | Factoring 2026-09-08 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:48.359Z | Sep 6, 2026; Dec 10, 2026 (p7) | match / different / different | 1fbcf93e, db2ca06e, 497861a2, 8fb84d67 |
| INV-2026-1357 | 46a21a16 | 2026-08-09 | 2026-08-11 | Factoring 2026-08-11 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:37:48.922Z | Aug 9, 2026; Dec 10, 2026 (p7) | match / different / different | 9a623d36, 5c12f115, bb4dc41f, 31e02cf2 |
| INV-2026-1359 | b9f1f5cc | 2026-09-13 | 2026-09-15 | Factoring 2026-09-15 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:07.779Z | Sep 13, 2026; Dec 10, 2026 (p7) | match / different / different | 1e9206c7, 9ad75f54, c3a147ac, 5ea1ea6c |
| INV-2026-1361 | 3af6cec1 | 2026-09-13 | 2026-09-15 | Factoring 2026-09-15 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:08.319Z | Sep 13, 2026; Dec 10, 2026 (p7) | match / different / different | ab3dc429, b0229f77, 2e04b6c4, 035815db |
| INV-2026-1363 | 106d1b6b | 2026-09-13 | 2026-09-15 | Factoring 2026-09-15 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:08.828Z | Sep 13, 2026; Dec 10, 2026 (p7) | match / different / different | 73ee11b0, 7de2216f, b34f98fd, 453cf64b |
| INV-2026-1365 | 8e85b87b | 2026-09-13 | 2026-09-15 | Factoring 2026-09-15 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:09.450Z | Sep 13, 2026; Dec 10, 2026 (p7) | match / different / different | f592e1ac, 75f59c9d, e827ce66, 5ed68d19 |
| INV-2026-1367 | 4ef3ed3a | 2026-08-16 | 2026-08-18 | Factoring 2026-08-18 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:10.007Z | Aug 16, 2026; Dec 10, 2026 (p6) | match / different / different | 9a35b001, baae4beb, 47e851c6, 31b62ee8 |
| INV-2026-1369 | a5eebc3c | 2026-09-20 | 2026-09-22 | Factoring 2026-09-22 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:10.559Z | Sep 20, 2026; Dec 10, 2026 (p6) | match / different / different | 31770aff, 3ba4fc63, 5390542d, fda8cb91, ee4ba598, 474453ab |
| INV-2026-1371 | 92521084 | 2026-09-20 | 2026-09-22 | Factoring 2026-09-22 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:11.141Z | Sep 20, 2026; Dec 10, 2026 (p6) | match / different / different | c36cadbf, 6b4090ec, f93667f3, 64948ee7, cb04c5ee, 74127b8e |
| INV-2026-1373 | f243dae9 | 2026-09-20 | 2026-09-22 | Factoring 2026-09-22 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:11.742Z | Sep 20, 2026; Dec 10, 2026 (p6) | match / different / different | 10e7fa07, d1b0c1d4, 85429f14, 6ee8f715, ac7c08ad, c722173e |
| INV-2026-1375 | 536dae55 | 2026-09-20 | 2026-09-22 | Factoring 2026-09-22 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:12.290Z | Sep 20, 2026; Dec 10, 2026 (p6) | match / different / different | 8ca55b66, 5c9ec27d, 76ec6e05, 1a441831, eb152337, d78a5e15 |
| INV-2026-1377 | f771d997 | 2026-08-23 | 2026-08-25 | Factoring 2026-08-25 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:12.883Z | Aug 23, 2026; Dec 10, 2026 (p6) | match / different / different | 11adc1ca, 0b8887ca, 3855a70b, 364dbdee, dd8daa94, 55754cae |
| INV-2026-1379 | f59f5703 | 2026-09-27 | 2026-09-29 | Factoring 2026-09-29 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:13.405Z | Sep 27, 2026; Dec 10, 2026 (p6) | match / different / different | 7ec3b151, 341ccab2, 2506ec23, 46641eb4 |
| INV-2026-1381 | 20f775a9 | 2026-09-27 | 2026-09-29 | Factoring 2026-09-29 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:13.901Z | Sep 27, 2026; Dec 10, 2026 (p6) | match / different / different | 89730db3, 7fdea39f, c0f562ea, 47f5e261 |
| INV-2026-1383 | b156b348 | 2026-09-27 | 2026-09-29 | Factoring 2026-09-29 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:14.422Z | Sep 27, 2026; Dec 10, 2026 (p6) | match / different / different | 57f9cee1, db077bf5, 88633323, 52257fb7 |
| INV-2026-1385 | c4c43c1b | 2026-09-27 | 2026-09-29 | Factoring 2026-09-29 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:14.932Z | Sep 27, 2026; Dec 10, 2026 (p6) | match / different / different | 0a5fc64c, 25355a6e, fda959da, 0b772e0f |
| INV-2026-1387 | bf097321 | 2026-08-30 | 2026-09-01 | Factoring 2026-09-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:15.543Z | Aug 30, 2026; Dec 10, 2026 (p5) | match / different / different | 94770253, 4a48ab38, bafa2e0c, ecdc8109 |
| INV-2026-1389 | c4200300 | 2026-10-04 | 2026-10-06 | Factoring 2026-10-06 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:16.044Z | Oct 4, 2026; Dec 10, 2026 (p5) | match / different / different | a35b8607, 0f116f8a, b07b7c13, 3978f4a6 |
| INV-2026-1391 | ffdf68db | 2026-10-04 | 2026-10-06 | Factoring 2026-10-06 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:16.523Z | Oct 4, 2026; Dec 10, 2026 (p5) | match / different / different | 5fad52ee, ee2da6df, bd2b07ec, d573f759 |
| INV-2026-1393 | c2623fff | 2026-10-04 | 2026-10-06 | Factoring 2026-10-06 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:17.185Z | Oct 4, 2026; Dec 10, 2026 (p5) | match / different / different | 4d0166b6, d33a1e5f, 51f82ed7, ea943f5e |
| INV-2026-1395 | f82f9116 | 2026-10-04 | 2026-10-06 | Factoring 2026-10-06 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:17.676Z | Oct 4, 2026; Dec 10, 2026 (p5) | match / different / different | 0c25e38e, b3c9e635, 8554a057, 12fd7fb5 |
| INV-2026-1397 | 4ac65ef6 | 2026-09-06 | 2026-09-08 | Factoring 2026-09-08 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:18.227Z | Sep 6, 2026; Dec 10, 2026 (p5) | match / different / different | c61ada7b, 358aaaa7, 9d6e1977, f3fcf54c |
| INV-2026-1399 | 506316c0 | 2026-10-11 | 2026-10-13 | Factoring 2026-10-13 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:18.786Z | Oct 11, 2026; Dec 10, 2026 (p5) | match / different / different | 0037ca01, 86557c86, 2a541f03, 6c73e5bc, 6e4eb9b8, 008c09d6 |
| INV-2026-1401 | 8c72b655 | 2026-10-11 | 2026-10-13 | Factoring 2026-10-13 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:19.306Z | Oct 11, 2026; Dec 10, 2026 (p5) | match / different / different | a0221958, 07ebe97e, f7a5f5fd, ded6c810, ae8f20ef, 7af37d90 |
| INV-2026-1403 | ff9f3efa | 2026-10-11 | 2026-10-13 | Factoring 2026-10-13 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:19.890Z | Oct 11, 2026; Dec 10, 2026 (p5) | match / different / different | 8db072c2, 8667791f, 1f19c29c, 1096a98d, 6bd8f751, 2df97c9b |
| INV-2026-1405 | 9b3722ab | 2026-10-11 | 2026-10-13 | Factoring 2026-10-13 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:20.444Z | Oct 11, 2026; Dec 10, 2026 (p5) | match / different / different | fe5858a3, 5fd36c83, fda9e757, 293881a2, e60f5a8f, d04a8aaf |
| INV-2026-1407 | 00f0d70c | 2026-09-13 | 2026-09-15 | Factoring 2026-09-15 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:21.066Z | Sep 13, 2026; Dec 10, 2026 (p4) | match / different / different | 63008e3c, a5e4227d, f23656ce, f218fad0 |
| INV-2026-1409 | 4a5e6359 | 2026-10-18 | 2026-10-20 | Factoring 2026-10-20 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:21.539Z | Oct 18, 2026; Dec 10, 2026 (p4) | match / different / different | c143a379, 355533de, 7cd15e94, 2686702a |
| INV-2026-1411 | 4c45807c | 2026-10-18 | 2026-10-20 | Factoring 2026-10-20 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:22.006Z | Oct 18, 2026; Dec 10, 2026 (p4) | match / different / different | 4bf7a384, 95163b50, cc2a7b2e, 699b21d5 |
| INV-2026-1413 | 0a15efeb | 2026-10-18 | 2026-10-20 | Factoring 2026-10-20 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:22.528Z | Oct 18, 2026; Dec 10, 2026 (p4) | match / different / different | 41acd4b6, 2f3a6c8d, fba7ccf2, 3266cd05 |
| INV-2026-1415 | d48437dd | 2026-10-18 | 2026-10-20 | Factoring 2026-10-20 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:23.044Z | Oct 18, 2026; Dec 10, 2026 (p4) | match / different / different | fb553460, 4f096b94, 14d2ab23, a3136ab3 |
| INV-2026-1417 | 7ca99fb1 | 2026-09-20 | 2026-09-22 | Factoring 2026-09-22 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:23.631Z | Sep 20, 2026; Dec 10, 2026 (p4) | match / different / different | 7992d1ee, 95e717a6, de8c76db, ed2c71fc, 844ce5c0, 38069ffc |
| INV-2026-1419 | 3c0cc304 | 2026-10-25 | 2026-10-27 | Factoring 2026-10-27 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:24.410Z | Oct 25, 2026; Dec 10, 2026 (p4) | match / different / different | 87a84914, 11e00e3a, 513fcdcc, 5007dcbb |
| INV-2026-1421 | f7d221c9 | 2026-10-25 | 2026-10-27 | Factoring 2026-10-27 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:25.160Z | Oct 25, 2026; Dec 10, 2026 (p4) | match / different / different | 9075f88d, 35020648, 3901c1c1, 30753367 |
| INV-2026-1423 | 8cc029a6 | 2026-10-25 | 2026-10-27 | Factoring 2026-10-27 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:25.867Z | Oct 25, 2026; Dec 10, 2026 (p4) | match / different / different | bec5fea6, e9c0f49d, 7f2a7022, 84181c20 |
| INV-2026-1425 | 751bbdc7 | 2026-10-25 | 2026-10-27 | Factoring 2026-10-27 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:26.478Z | Oct 25, 2026; Dec 10, 2026 (p4) | match / different / different | ef7a128e, 7af1c6f4, 1d5d5793, dd60dba0 |
| INV-2026-1427 | 50542c32 | 2026-09-27 | 2026-09-29 | Factoring 2026-09-29 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:27.038Z | Sep 27, 2026; Dec 10, 2026 (p3) | match / different / different | a63a94db, 4fd719b1, bee125ed, f47a10c1 |
| INV-2026-1429 | 0b843d57 | 2026-11-01 | 2026-11-03 | Factoring 2026-11-03 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:27.549Z | Nov 1, 2026; Dec 10, 2026 (p3) | match / different / different | 726dfa63, b1aba39d, 0544ac84, 9f065326 |
| INV-2026-1431 | dddd47d0 | 2026-11-01 | 2026-11-03 | Factoring 2026-11-03 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:28.029Z | Nov 1, 2026; Dec 10, 2026 (p3) | match / different / different | 8b0e28b2, 103a8a67, 059bdca5, 0461424c |
| INV-2026-1433 | f6b26a6d | 2026-11-01 | 2026-11-03 | Factoring 2026-11-03 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:28.533Z | Nov 1, 2026; Dec 10, 2026 (p3) | match / different / different | b6e0f168, 77edb040, a9eb076e, 69f866a4 |
| INV-2026-1435 | f34b5e5c | 2026-11-01 | 2026-11-03 | Factoring 2026-11-03 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:29.015Z | Nov 1, 2026; Dec 10, 2026 (p3) | match / different / different | 4518aa78, 7116d52b, 3e0e4695, 6454d823 |
| INV-2026-1437 | 33bbc71d | 2026-10-04 | 2026-10-06 | Factoring 2026-10-06 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:29.551Z | Oct 4, 2026; Dec 10, 2026 (p3) | match / different / different | c048afda, c0f374c2, 288c381b, f3f418a8 |
| INV-2026-1439 | 29279fb1 | 2026-11-08 | 2026-11-10 | Factoring 2026-11-10 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:30.094Z | Nov 8, 2026; Dec 10, 2026 (p3) | match / different / different | 665dc89d, 174d5b00, b62555af, c2e3ea76, c35a796b, 5e026e99 |
| INV-2026-1441 | 8009ced5 | 2026-11-08 | 2026-11-10 | Factoring 2026-11-10 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:30.597Z | Nov 8, 2026; Dec 10, 2026 (p3) | match / different / different | 9f6b70a7, 44d5ba95, f3bd724e, b1f8528b, 685d5085 |
| INV-2026-1443 | 2cdf2968 | 2026-11-08 | 2026-11-10 | Factoring 2026-11-10 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:31.277Z | Nov 8, 2026; Dec 10, 2026 (p3) | match / different / different | 2779f81e, 9e7f6516, b63dadfb, cee3ae21, 2d787f71, cf026830 |
| INV-2026-1445 | e4425056 | 2026-11-08 | 2026-11-10 | Factoring 2026-11-10 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:31.859Z | Nov 8, 2026; Dec 10, 2026 (p3) | match / different / different | 1e861be5, 4f0e5b10, cb45b269, 62220fa9, 058e72c4, 07127c96 |
| INV-2026-1447 | 9a23bdec | 2026-10-11 | 2026-10-13 | Factoring 2026-10-13 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:32.403Z | Oct 11, 2026; Dec 10, 2026 (p2) | match / different / different | bf79e461, 32588ca0, 7d6d30fb, 27704c5f, 26e3cd3b, f7a7a181 |
| INV-2026-1449 | e9828b09 | 2026-11-15 | 2026-11-17 | Factoring 2026-11-17 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:32.888Z | Nov 15, 2026; Dec 10, 2026 (p2) | match / different / different | 16ffd1cf, 341d11d3, 73334f8c, 039ef177 |
| INV-2026-1451 | 2624556c | 2026-11-15 | 2026-11-17 | Factoring 2026-11-17 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:33.644Z | Nov 15, 2026; Dec 10, 2026 (p2) | match / different / different | 3ce25c1d, 315a6b17, 9b601361, 4dac5f91 |
| INV-2026-1453 | 4460e941 | 2026-11-15 | 2026-11-17 | Factoring 2026-11-17 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:38:34.096Z | Nov 15, 2026; Dec 10, 2026 (p2) | match / different / different | ef96b930, a25970bc, e3de2ce9, 0b22cb97 |
| INV-2026-1465 | 81aa2bb2 | 2026-10-18 | 2026-10-20 | Factoring 2026-10-20 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:21.160Z | Oct 18, 2026; Dec 10, 2026 (p2) | match / different / different | 44f23a24, 352465e7, c3134a2b, 09ae4753 |
| INV-2026-1467 | 1d5abd65 | 2026-10-25 | 2026-10-27 | Factoring 2026-10-27 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:21.597Z | Oct 25, 2026; Dec 10, 2026 (p2) | match / different / different | 2beeca5f, e206f74a, b1640ba8, 5d485d6b |
| INV-2026-1469 | 23ecde6a | 2026-11-01 | 2026-11-03 | Factoring 2026-11-03 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:22.046Z | Nov 1, 2026; Dec 10, 2026 (p2) | match / different / different | c63bbdfd, 564d9bb5, 01c858d9, 367a7cb0 |
| INV-2026-1471 | ce439028 | 2026-11-08 | 2026-11-10 | Factoring 2026-11-10 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:22.519Z | Nov 8, 2026; Dec 10, 2026 (p2) | match / different / different | a3677173, d3a0d8ea, 1b7202d9, a2cd5d72, e34975b6, 18573340 |
| INV-2026-1473 | 23443985 | 2026-11-15 | 2026-11-17 | Factoring 2026-11-17 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:22.937Z | Nov 15, 2026; Dec 10, 2026 (p2) | match / different / different | 61496b3f, a4778844, 9595f65f, c8af9980 |
| INV-2026-1475 | 84ca7491 | 2026-11-15 | 2026-11-17 | Factoring 2026-11-17 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:23.345Z | Nov 15, 2026; Dec 10, 2026 (p2) | match / different / different | 6f87d513, 8a2d2755, 051ed6e0, ed9e3cfa |
| INV-2026-1477 | e74ae9b1 | 2026-11-22 | 2026-11-24 | Factoring 2026-11-24 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:23.714Z | Nov 22, 2026; Dec 10, 2026 (p1) | match / different / different | 6a7c66eb, 3a66cf07, 6df7bc67, 68772b0d |
| INV-2026-1479 | bf4472aa | 2026-11-22 | 2026-11-24 | Factoring 2026-11-24 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:24.102Z | Nov 22, 2026; Dec 10, 2026 (p1) | match / different / different | 269126f7, 9c444367, 2d74e41b, 0da997f9 |
| INV-2026-1481 | fe024b76 | 2026-11-22 | 2026-11-24 | Factoring 2026-11-24 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:24.506Z | Nov 22, 2026; Dec 10, 2026 (p1) | match / different / different | ae3df4e7, f9d14ecb, 10593367, e7d7b7f8 |
| INV-2026-1483 | e070056f | 2026-11-22 | 2026-11-24 | Factoring 2026-11-24 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:24.906Z | Nov 22, 2026; Dec 10, 2026 (p1) | match / different / different | 95385da5, ffccfa32, ee07683e, 8aefdcec |
| INV-2026-1485 | 080d6fb7 | 2026-11-22 | 2026-11-24 | Factoring 2026-11-24 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:25.289Z | Nov 22, 2026; Dec 10, 2026 (p1) | match / different / different | 6d983cfe, d61d546f, 1382eca5, 0d70d102 |
| INV-2026-1487 | 99f8692b | 2026-11-29 | 2026-12-01 | Factoring 2026-12-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:25.733Z | Nov 29, 2026; Dec 10, 2026 (p1) | match / different / different | fb65d84a, 38cc8ff8, f68588fa, e239f4f2, ce7bf9b9, 80ccb02c |
| INV-2026-1489 | ff86bcdf | 2026-11-29 | 2026-12-01 | Factoring 2026-12-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:33.209Z | Nov 29, 2026; Dec 10, 2026 (p1) | match / different / different | 12db638c, a072092e, 5452bc7f, de4189af, 94db9219, 00c54f0f |
| INV-2026-1491 | ebf3f7fd | 2026-11-29 | 2026-12-01 | Factoring 2026-12-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:33.590Z | Nov 29, 2026; Dec 10, 2026 (p1) | match / different / different | 10873502, ddfd80bf, 18cd74d8, 17b36913, 89e6b08e, 8633e4cf |
| INV-2026-1493 | fa20317b | 2026-11-29 | 2026-12-01 | Factoring 2026-12-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:34.082Z | Nov 29, 2026; Dec 10, 2026 (p1) | match / different / different | 64e8de2f, 643cb902, 6c6e290c, e4bdd109, 5413dc44, e978b312 |
| INV-2026-1495 | a987f8f4 | 2026-11-29 | 2026-12-01 | Factoring 2026-12-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T19:41:34.503Z | Nov 29, 2026; Dec 10, 2026 (p1) | match / different / different | bf8734fd, c036d969, 52e09052, 0a533e7b, 26e7197f, 2ccde4c2 |

### 220 override invoices: linked-load ledger

| Invoice | Load ID | Load number | Expected +2 | paymentReceivedDate (raw) | fundedAt (raw) | +2: received / funded | Stored factoring status | A/R Factored Date; UI status | Load workflow status (prior → now if changed) |
|---|---|---|---|---|---|---|---|---|---|
| INV-2026-1047 | cd493cec | O3-01-02 | 2026-01-06 | 2026-12-10 | not set | different / missing | not set | Jan 4, 2026; FUNDED | paid |
| INV-2026-1047 | f23af678 | O1-01-05 | 2026-01-06 | 2026-12-10 | not set | different / missing | not set | Jan 4, 2026; FUNDED | paid |
| INV-2026-1049 | fd1d1530 | O4-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1049 | 68cb7dee | O3-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1049 | cabf0bf6 | O2-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1049 | 103a6334 | C4-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1049 | 4b8cffa5 | C3-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1049 | 0ebd03a7 | C2-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1051 | 1e2a618d | OD-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1051 | d01b93d1 | O4-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1051 | b9162fcd | O3-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1051 | ba6b7c5f | C5-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1051 | 0fa0d623 | C4-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1051 | b13f41c2 | C3-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1053 | 6f682928 | OD-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1053 | 09ffa96e | O4-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1053 | 1f675036 | O1-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1053 | ebe809dc | C5-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1053 | afb95b9e | C4-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1053 | 439b01d8 | C1-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1055 | 7aac1e97 | OD-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1055 | 4b4287c3 | O2-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1055 | 7ad86f8b | O1-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1055 | c2706fd6 | C5-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1055 | aab9d069 | C2-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1055 | fba73632 | C1-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1057 | 36adf937 | O4-01-03 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | f9c84d0f | O4-01-02 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | 8438838a | O3-01-05 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | 05d4ad83 | O3-01-04 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | ff2bf3a0 | O3-01-03 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | 2f121775 | O2-01-05 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | 1a403b82 | O2-01-04 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | a4239aad | C4-01-10 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | 3ac01f6f | C3-01-10 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1057 | 992ec209 | C2-01-02 | 2026-01-13 | 2026-12-10 | not set | different / missing | not set | Jan 11, 2026; FUNDED | paid |
| INV-2026-1059 | 4e8d6097 | OD-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1059 | 45069b96 | O1-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1059 | ece50490 | C5-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1059 | d37e6745 | C1-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1061 | 4f049a48 | O2-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1061 | cbd11f3c | O1-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1061 | 884ce1a9 | C2-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1061 | d61f9108 | C1-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1063 | ad38c681 | O3-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1063 | d7f5a497 | O2-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1063 | 4b747e88 | C3-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1063 | d3183592 | C2-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1065 | 82180230 | O4-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1065 | 1533df26 | O3-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1065 | 760db016 | C4-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1065 | 5bbdbd83 | C3-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1067 | 42645534 | OD-01-05 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | a98a0c44 | OD-01-04 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 27c1e90f | OD-01-03 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 05939026 | O4-01-05 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 18172e89 | O2-01-10 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | e44afc9c | O1-01-10 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 77e5a688 | C4-01-02 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 8af83852 | C3-01-04 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | a6d767b5 | C3-01-03 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | a7574eee | C3-01-02 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 07dde765 | C2-01-05 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 78e36250 | C2-01-04 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1067 | 91412dd4 | C2-01-03 | 2026-01-20 | 2026-12-10 | not set | different / missing | not set | Jan 18, 2026; FUNDED | paid |
| INV-2026-1069 | e799ffcd | O4-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1069 | 42b76122 | O3-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1069 | 61bc23e9 | C4-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1069 | 7b954994 | C3-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1071 | f939ac28 | OD-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1071 | f63d83b2 | O4-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1071 | daa3dd34 | C5-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1071 | 659e218e | C4-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1073 | 9279ae01 | OD-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1073 | 557c2161 | O1-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1073 | 14f6c822 | C5-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1073 | 61ff8e51 | C1-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1075 | a67967cf | O2-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1075 | a1b66c65 | O1-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1075 | d5f314ff | C2-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1075 | 66ff3090 | C1-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1077 | 0222f9d9 | O4-01-10 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 3ca7f572 | O3-01-10 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 779d3396 | O1-01-03 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | dd14199c | O1-01-02 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 4c2f3c75 | C5-01-04 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | b8004071 | C5-01-03 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 704351c7 | C5-01-02 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 241fd104 | C4-01-05 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 70de945d | C4-01-04 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 41346528 | C4-01-03 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1077 | 7267386b | C3-01-05 | 2026-01-27 | 2026-12-10 | not set | different / missing | not set | Jan 25, 2026; FUNDED | paid |
| INV-2026-1079 | 0a834b1a | OD-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | delivered |
| INV-2026-1079 | dc6198ae | O2-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1079 | 019171f4 | O1-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1079 | 34ed2b4a | C5-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1079 | 7f2a0d39 | C2-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1079 | 21057496 | C1-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1081 | d2ae5b5c | O3-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1081 | b400849d | O2-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1081 | aeffcf3d | O1-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1081 | 4d86c0b0 | C3-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1081 | f75fad64 | C2-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1081 | d1983bd6 | C1-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1083 | 0c376d9a | O4-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | delivered |
| INV-2026-1083 | 98a6aefa | O3-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1083 | 949e0d0f | O2-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1083 | 5be3840c | C4-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1083 | c5d23b2d | C3-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1083 | 0416f02f | C2-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1085 | 51fa592b | OD-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | delivered |
| INV-2026-1085 | 0b572baa | O4-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | delivered |
| INV-2026-1085 | aa7b94aa | O3-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1085 | 88e3f0cf | C5-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1085 | 5efd8a04 | C4-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1085 | 40c9340b | C3-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1087 | f7bfcbc0 | OD-01-10 | 2026-02-03 | 2026-12-10 | not set | different / missing | not set | Feb 1, 2026; FUNDED | paid |
| INV-2026-1087 | a738f298 | O2-01-03 | 2026-02-03 | 2026-12-10 | not set | different / missing | not set | Feb 1, 2026; FUNDED | paid |
| INV-2026-1087 | 5e5bbf07 | O2-01-02 | 2026-02-03 | 2026-12-10 | not set | different / missing | not set | Feb 1, 2026; FUNDED | paid |
| INV-2026-1087 | a8ddd710 | O1-01-04 | 2026-02-03 | 2026-12-10 | not set | different / missing | not set | Feb 1, 2026; FUNDED | paid |
| INV-2026-1087 | 2c009d2f | C5-01-05 | 2026-02-03 | 2026-12-10 | not set | different / missing | not set | Feb 1, 2026; FUNDED | paid |
| INV-2026-1087 | 344f2318 | C2-01-10 | 2026-02-03 | 2026-12-10 | not set | different / missing | not set | Feb 1, 2026; FUNDED | paid |
| INV-2026-1089 | b982cc69 | O3-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1089 | 8334be96 | O2-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1089 | 571a2a58 | O1-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1089 | ede3c909 | C3-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1089 | 92fe13ea | C2-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1089 | b399b603 | C1-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1091 | 078e172a | O4-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1091 | 987b153d | O3-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1091 | 0bd4c047 | O2-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1091 | 44600951 | C4-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1091 | 16885e28 | C3-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1091 | 26b54939 | C2-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1093 | ccaf66eb | OD-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1093 | 95ba45c5 | O4-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1093 | 1c602d8d | O3-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1093 | 6b0d3fce | C5-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1093 | 69248a36 | C4-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1093 | d104f63c | C3-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1095 | d193a6f2 | OD-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1095 | 7d2519d3 | O4-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1095 | 28e71085 | O1-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1095 | ef63ab34 | C5-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1095 | 38caf997 | C4-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1095 | 7da0bcf0 | C1-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1097 | 69547cca | O3-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1097 | 9fc00af8 | O2-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1097 | c605c3e3 | O1-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1097 | 551252b3 | C3-02-01 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1097 | 64944e4e | C2-02-02 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1097 | 6ba3b338 | C1-02-03 | 2026-02-10 | 2026-12-10 | not set | different / missing | not set | Feb 8, 2026; FUNDED | delivered |
| INV-2026-1099 | ae12042a | OD-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1099 | 9a2c5c1d | O4-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1099 | 99f03b62 | C5-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1099 | 53a766ec | C4-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1101 | dfaac4f4 | OD-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1101 | 4cdef516 | O1-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1101 | 1b340c70 | C5-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1101 | 0368cfcf | C1-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1103 | 47ffee97 | O2-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1103 | 77de75a2 | O1-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1103 | 1ad7f92d | C2-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1103 | 2cef3575 | C1-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1105 | 7feae65a | O3-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1105 | 00ca5151 | O2-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1105 | a228eb63 | C3-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1105 | 35a2e6d6 | C2-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1107 | 2ef3688c | OD-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1107 | e6dc918e | O4-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1107 | 99437b89 | C5-02-04 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1107 | 4d04d577 | C4-02-05 | 2026-02-17 | 2026-12-10 | not set | different / missing | not set | Feb 15, 2026; FUNDED | delivered |
| INV-2026-1109 | 0369b29b | O3-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1109 | 003151d5 | O2-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1109 | 8d65db05 | C3-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1109 | 2bfd35fa | C2-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1111 | 3f5d0b89 | O4-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1111 | 77878c11 | O3-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1111 | 5e63b41e | C4-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1111 | 36233dcc | C3-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1113 | 29c07099 | OD-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1113 | e288bf87 | O4-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1113 | 3e00bfce | C5-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1113 | e0fb1192 | C4-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1115 | 9a8fab35 | OD-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1115 | d14a57de | O1-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1115 | 0994412e | C5-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1115 | 47b4b6e9 | C1-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1117 | fd32b906 | O3-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1117 | 31c2e151 | O2-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1117 | 3983781c | C3-02-06 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1117 | 57746bdb | C2-02-07 | 2026-02-24 | 2026-12-10 | not set | different / missing | not set | Feb 22, 2026; FUNDED | delivered |
| INV-2026-1119 | 983bfde6 | OD-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1119 | 82ea8d09 | O4-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1119 | 952fbd82 | O1-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1119 | 1b72492c | C5-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1119 | 8d9f78ab | C4-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1119 | 38fc6195 | C1-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1121 | 9811a44a | OD-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1121 | b7e840c3 | O2-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1121 | 88d5af2f | O1-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1121 | 22bf1fb1 | C5-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1121 | a59bbfd8 | C2-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1121 | f7ed97e8 | C1-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1123 | d79135d8 | O3-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1123 | 444a999c | O2-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1123 | 50ed4944 | O1-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1123 | 8b278c8f | C3-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1123 | 4b7d2f42 | C2-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1123 | 88a3ef26 | C1-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1125 | 11551976 | O4-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1125 | d6ac9339 | O3-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1125 | 839c5d30 | O2-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1125 | a691ea90 | C4-03-08 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1125 | f147f904 | C3-03-09 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1125 | 1b8412c0 | C2-03-10 | 2026-03-31 | 2026-12-10 | not set | different / missing | not set | Mar 29, 2026; FUNDED | paid |
| INV-2026-1127 | f69f7d08 | OD-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | delivered |
| INV-2026-1127 | 7d9ac97b | O4-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | delivered |
| INV-2026-1127 | 39236b64 | O1-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1127 | 818bb275 | C5-02-09 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1127 | 21de6d7b | C4-02-10 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1127 | 0e87c37e | C1-02-08 | 2026-03-03 | 2026-12-10 | not set | different / missing | not set | Mar 1, 2026; FUNDED | paid → delivered |
| INV-2026-1129 | 3c4700e5 | O2-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1129 | 062b335c | O1-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1129 | 04bf2fea | C2-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1129 | f5d8aa0d | C1-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1131 | caebf3cb | O3-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1131 | 9fe92581 | O2-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1131 | 1a35bc50 | C3-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1131 | c748a9d7 | C2-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1133 | fccf497c | O4-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1133 | c6fe6fe3 | O3-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1133 | e7d12e62 | C4-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1133 | 71e0d722 | C3-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1135 | e94153fa | OD-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1135 | dfdf1d17 | O4-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1135 | a467e169 | C5-04-01 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1135 | fb4f9992 | C4-04-02 | 2026-04-07 | 2026-12-10 | not set | different / missing | not set | Apr 5, 2026; FUNDED | paid |
| INV-2026-1137 | 88d32fda | OD-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1137 | f2568bd6 | O2-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1137 | 14f73bab | O1-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1137 | 172f5d9b | C5-03-03 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1137 | eca9f2e8 | C2-03-01 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1137 | d1e7cbf5 | C1-03-02 | 2026-03-10 | 2026-12-10 | not set | different / missing | not set | Mar 8, 2026; FUNDED | paid → delivered |
| INV-2026-1139 | 7b4f9129 | OD-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1139 | b3fe82d9 | O4-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1139 | 5cfb9593 | C5-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1139 | d2432b27 | C4-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1141 | 85bc6cda | OD-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1141 | 41aec0ef | O1-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1141 | 18b584f6 | C5-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1141 | ad0398e1 | C1-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1143 | ec13ba87 | O2-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1143 | cac3533b | O1-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1143 | d16c0f70 | C2-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1143 | 1b1b50be | C1-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1145 | 29c0ca93 | O3-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1145 | cb6f85e0 | O2-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1145 | c447d40c | C3-04-03 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1145 | 4ee755b0 | C2-04-04 | 2026-04-14 | 2026-12-10 | not set | different / missing | not set | Apr 12, 2026; FUNDED | paid |
| INV-2026-1147 | 64cfc666 | O4-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1147 | 2ee0802f | O3-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1147 | bf3e5fd8 | C4-03-04 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1147 | dd8ea322 | C3-03-05 | 2026-03-17 | 2026-12-10 | not set | different / missing | not set | Mar 15, 2026; FUNDED | paid → delivered |
| INV-2026-1149 | e895e7f5 | O3-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1149 | 60c4a283 | O2-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1149 | 7c597a89 | C3-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1149 | 02306cc9 | C2-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1151 | dfc3a26b | O4-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1151 | 21bd8295 | O3-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1151 | 7840d6a1 | C4-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1151 | 91d9bfc2 | C3-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1153 | dbc89c40 | OD-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1153 | 6f7bb6b9 | O4-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1153 | 18c15b0e | C5-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1153 | 3bc53d51 | C4-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1155 | a5d37f55 | OD-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1155 | 19b75fbf | O1-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1155 | 22c25df0 | C5-04-06 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1155 | 23752fad | C1-04-05 | 2026-04-21 | 2026-12-10 | not set | different / missing | not set | Apr 19, 2026; FUNDED | paid |
| INV-2026-1157 | fae1de39 | O2-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1157 | 1eefa114 | O1-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1157 | c2f6c764 | C2-03-06 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1157 | 0c9c57bc | C1-03-07 | 2026-03-24 | 2026-12-10 | not set | different / missing | not set | Mar 22, 2026; FUNDED | paid |
| INV-2026-1159 | 89420db3 | OD-04-08 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1159 | 2422376b | O4-04-09 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1159 | 1d8dc236 | O1-04-07 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1159 | 4c4ebd8a | C5-04-08 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1159 | 73cd780b | C4-04-09 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1159 | b67e0ae4 | C1-04-07 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1161 | 32a91a1e | OD-04-09 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1161 | 83822d65 | O2-04-07 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1161 | 64c61ef0 | O1-04-08 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1161 | 3f925363 | C5-04-09 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1161 | 8a8f1880 | C2-04-07 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1161 | 41f11fd5 | C1-04-08 | 2026-04-28 | 2026-12-10 | not set | different / missing | not set | Apr 26, 2026; FUNDED | paid |
| INV-2026-1163 | 3399b6f7 | O3-04-07 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:10.824Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1163 | b5a0eae8 | O2-04-08 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:10.866Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1163 | be7de040 | O1-04-09 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:10.888Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1163 | ff706582 | C3-04-07 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:10.910Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1163 | 47a525fa | C2-04-08 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:10.931Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1163 | d8d21b9c | C1-04-09 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:10.956Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1165 | f19388e3 | O4-04-07 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:36.435Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1165 | ed942887 | O3-04-08 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:36.472Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1165 | 25c64f47 | O2-04-09 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:36.495Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1165 | ebfb1ec2 | C4-04-07 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:36.519Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1165 | 65d2591a | C3-04-08 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:36.540Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1165 | 579f64c4 | C2-04-09 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:35:36.561Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1167 | 3fe7c35b | OD-03-08 | 2026-03-31 | 2026-12-10 | 2026-12-10T19:35:37.489Z | different / different | funded | Mar 29, 2026; FUNDED | invoiced |
| INV-2026-1167 | 3a157023 | O4-03-09 | 2026-03-31 | 2026-12-10 | 2026-12-10T19:35:37.544Z | different / different | funded | Mar 29, 2026; FUNDED | invoiced |
| INV-2026-1167 | 26315db4 | O3-03-10 | 2026-03-31 | 2026-12-10 | 2026-12-10T19:35:37.577Z | different / different | funded | Mar 29, 2026; FUNDED | invoiced |
| INV-2026-1167 | c8f6da83 | C5-03-08 | 2026-03-31 | 2026-12-10 | 2026-12-10T19:35:37.613Z | different / different | funded | Mar 29, 2026; FUNDED | invoiced |
| INV-2026-1167 | 64076ac4 | C4-03-09 | 2026-03-31 | 2026-12-10 | 2026-12-10T19:35:37.641Z | different / different | funded | Mar 29, 2026; FUNDED | invoiced |
| INV-2026-1167 | 3b8f9d7b | C3-03-10 | 2026-03-31 | 2026-12-10 | 2026-12-10T19:35:37.666Z | different / different | funded | Mar 29, 2026; FUNDED | invoiced |
| INV-2026-1169 | 91680d60 | O1-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:38.452Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1169 | 7f7f75ee | C1-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:38.483Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1169 | d1bf4fc1 | O3-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:38.502Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1169 | c1fc07f3 | C3-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:38.521Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1171 | 6b93b216 | O2-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:39.209Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1171 | c7c6cc16 | C2-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:39.243Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1171 | e0cd48a4 | O4-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:39.262Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1171 | 68f4fe41 | C4-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:39.285Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1173 | 3109b461 | O3-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:39.966Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1173 | ff637ff7 | C3-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.000Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1173 | a261c2c0 | OD-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.019Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1173 | 8421706b | C5-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.038Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1175 | 7992e93b | O4-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.734Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1175 | 0d4aad4a | C4-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.769Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1175 | 9ea58fcd | O1-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.796Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1175 | b3790383 | C1-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:35:40.820Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1177 | 02ce4967 | OD-04-02 | 2026-04-07 | 2026-12-10 | 2026-12-10T19:35:41.579Z | different / different | funded | Apr 5, 2026; FUNDED | invoiced |
| INV-2026-1177 | f6c7bbcc | O1-04-01 | 2026-04-07 | 2026-12-10 | 2026-12-10T19:35:41.617Z | different / different | funded | Apr 5, 2026; FUNDED | invoiced |
| INV-2026-1177 | 07e2e08e | C5-04-02 | 2026-04-07 | 2026-12-10 | 2026-12-10T19:35:41.645Z | different / different | funded | Apr 5, 2026; FUNDED | invoiced |
| INV-2026-1177 | 0f92ead3 | C1-04-01 | 2026-04-07 | 2026-12-10 | 2026-12-10T19:35:41.665Z | different / different | funded | Apr 5, 2026; FUNDED | invoiced |
| INV-2026-1179 | 4b2c6f14 | OD-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:42.544Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1179 | 6dd4d4bd | O4-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:42.593Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1179 | 004798aa | C5-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:42.619Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1179 | 1bb3e7ae | C4-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:42.638Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1181 | 40bf02e2 | OD-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:43.420Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1181 | b2fae6f9 | O1-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:43.470Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1181 | 43ef0672 | C5-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:43.498Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1181 | a3d8fc04 | C1-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:43.520Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1183 | 1fce234a | O2-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:44.306Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1183 | 52121bf4 | O1-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:44.340Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1183 | 5aa0a251 | C2-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:44.363Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1183 | 5f13c03e | C1-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:44.381Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1185 | d2e4dac4 | O3-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:45.037Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1185 | 9130bd0b | O2-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:45.071Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1185 | dce15add | C3-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:45.094Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1185 | d9f6c5d1 | C2-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:35:45.110Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1187 | 732bab18 | O4-04-03 | 2026-04-14 | 2026-12-10 | 2026-12-10T19:35:45.832Z | different / different | funded | Apr 12, 2026; FUNDED | invoiced |
| INV-2026-1187 | cbf2a932 | O3-04-04 | 2026-04-14 | 2026-12-10 | 2026-12-10T19:35:45.861Z | different / different | funded | Apr 12, 2026; FUNDED | invoiced |
| INV-2026-1187 | 1878887a | C4-04-03 | 2026-04-14 | 2026-12-10 | 2026-12-10T19:35:45.880Z | different / different | funded | Apr 12, 2026; FUNDED | invoiced |
| INV-2026-1187 | 10ee137e | C3-04-04 | 2026-04-14 | 2026-12-10 | 2026-12-10T19:35:45.898Z | different / different | funded | Apr 12, 2026; FUNDED | invoiced |
| INV-2026-1189 | 933c3963 | O3-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:46.676Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1189 | fb8495be | O2-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:46.707Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1189 | 76336c48 | O1-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:46.729Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1189 | 1aea6402 | C3-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:46.754Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1189 | db4bf031 | C2-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:46.835Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1189 | 5d5798a1 | C1-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:46.870Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1191 | 5e0e403b | O4-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:47.641Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1191 | 361cb3db | O3-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:47.672Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1191 | 0fa2c4ae | O2-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:47.695Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1191 | 1a020f9c | C4-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:47.719Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1191 | 32e1aa1e | C3-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:47.742Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1191 | 8af8bbf4 | C2-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:47.768Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1193 | 023ffb4d | OD-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:48.513Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1193 | ebe5a890 | O4-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:48.546Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1193 | 523ece5b | O3-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:48.572Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1193 | e47685ca | C5-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:48.591Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1193 | 1b07104a | C4-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:48.609Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1193 | 2074b123 | C3-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:48.633Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1195 | 8028be4e | OD-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:49.364Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1195 | 32630fa7 | O4-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:49.395Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1195 | b8471f92 | O1-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:49.419Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1195 | 65f32af9 | C5-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:49.455Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1195 | 0659a32d | C4-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:49.482Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1195 | a7899f3f | C1-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:35:49.507Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1197 | 23eea7be | O2-04-05 | 2026-04-21 | 2026-12-10 | 2026-12-10T19:36:31.032Z | different / different | funded | Apr 19, 2026; FUNDED | invoiced |
| INV-2026-1197 | 15c94323 | O1-04-06 | 2026-04-21 | 2026-12-10 | 2026-12-10T19:36:31.066Z | different / different | funded | Apr 19, 2026; FUNDED | invoiced |
| INV-2026-1197 | f67334bb | C1-04-06 | 2026-04-21 | 2026-12-10 | 2026-12-10T19:36:31.094Z | different / different | funded | Apr 19, 2026; FUNDED | invoiced |
| INV-2026-1199 | 2c2beb9c | OD-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:48.667Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1199 | f4745b42 | O4-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:48.701Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1199 | 348b7a5e | C5-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:48.719Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1199 | 201acadd | C4-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:48.737Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1201 | de0c3732 | OD-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:49.351Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1201 | 363de388 | O1-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:49.385Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1201 | 48de409f | C5-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:49.410Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1201 | d81a0f56 | C1-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:49.448Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1203 | 80caebb5 | O2-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.048Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1203 | 7ab0dba0 | O1-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.082Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1203 | 0f582a28 | C2-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.105Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1203 | ac048b6e | C1-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.126Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1205 | 97c3a0ad | O3-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.717Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1205 | 358aa527 | O2-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.747Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1205 | a88d96e5 | C3-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.764Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1205 | 6072bb61 | C2-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:36:50.782Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1207 | 7c61811e | OD-04-07 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:36:51.515Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1207 | 71934f98 | O4-04-08 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:36:51.545Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1207 | 6fb8c3de | O3-04-09 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:36:51.565Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1207 | 21f591d4 | C5-04-07 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:36:51.584Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1207 | 860ffb64 | C4-04-08 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:36:51.603Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1207 | 17c2a5b0 | C3-04-09 | 2026-04-28 | 2026-12-10 | 2026-12-10T19:36:51.621Z | different / different | funded | Apr 26, 2026; FUNDED | invoiced |
| INV-2026-1209 | 44500baa | O3-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:52.318Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1209 | 5d48eea7 | O2-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:52.346Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1209 | f9291d17 | C3-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:52.365Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1209 | 0f636c48 | C2-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:52.382Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1211 | 27d43c86 | O4-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.025Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1211 | fa6d40c4 | O3-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.058Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1211 | a70c31cf | C4-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.090Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1211 | a262caa1 | C3-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.116Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1213 | 5f6baa68 | OD-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.769Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1213 | 340115d2 | O4-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.801Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1213 | 36176de2 | C5-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.827Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1213 | d81f8184 | C4-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:53.845Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1215 | 4496ebef | OD-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:54.459Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1215 | b69afc7a | O1-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:54.503Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1215 | d5123ec7 | C5-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:54.527Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1215 | fe0b5442 | C1-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:36:54.545Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1217 | 05d724c0 | OD-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:36:55.235Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1217 | da83aef3 | C5-05-01 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:36:55.270Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1217 | 798cfecf | O2-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:36:55.294Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1217 | b230f9a3 | C2-04-10 | 2026-05-05 | 2026-12-10 | 2026-12-10T19:36:55.317Z | different / different | funded | May 3, 2026; FUNDED | invoiced |
| INV-2026-1219 | a16b1f80 | OD-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:55.879Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1219 | e4c82ede | O4-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:55.910Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1219 | 9b0e25db | C5-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:55.927Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1219 | 7a31dfad | C4-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:55.950Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1221 | c14bc72d | OD-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:56.533Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1221 | 6547c950 | O1-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:56.561Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1221 | fc04c92d | C5-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:56.577Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1221 | 54d7d13c | C1-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:56.591Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1223 | 993840aa | O2-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.158Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1223 | 0ed8354e | O1-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.188Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1223 | 8cbcc350 | C2-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.207Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1223 | b2bf646f | C1-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.224Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1225 | 46cdbc46 | O3-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.829Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1225 | 49122895 | O2-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.856Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1225 | 5da8a3af | C3-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.876Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1225 | f84c0f37 | C2-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:36:57.892Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1227 | 63195f01 | O4-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:36:58.537Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1227 | 10b98eba | O3-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:36:58.577Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1227 | 62e0a034 | C4-05-02 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:36:58.595Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1227 | 3d5f8894 | C3-05-03 | 2026-05-12 | 2026-12-10 | 2026-12-10T19:36:58.614Z | different / different | funded | May 10, 2026; FUNDED | invoiced |
| INV-2026-1229 | f0cf52b4 | O3-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:36:59.247Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1229 | a928d910 | O2-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:36:59.283Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1229 | d501264b | O1-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:36:59.308Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1229 | ac0fbeac | C3-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:36:59.330Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1229 | 48ebc38d | C2-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:36:59.354Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1229 | 71db3464 | C1-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:36:59.377Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1231 | f90710b5 | O4-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.005Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1231 | a620eb5c | O3-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.033Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1231 | 10b52ec9 | O2-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.051Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1231 | ada5ea9a | C4-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.069Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1231 | 726a9335 | C3-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.084Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1231 | 5945873e | C2-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.100Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1233 | 6ce6342e | OD-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.889Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1233 | bc52ad7e | O4-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.918Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1233 | 5ba988c8 | O3-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.935Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1233 | 47a98c71 | C5-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.953Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1233 | 4bae0ab0 | C4-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.968Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1233 | 15815b02 | C3-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:00.984Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1235 | 1ded5ac9 | OD-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:01.671Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1235 | d19bc4ea | O4-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:01.704Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1235 | 7a7b9c9f | O1-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:01.730Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1235 | 4a5b5412 | C5-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:01.749Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1235 | bf638783 | C4-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:01.766Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1235 | 2308da41 | C1-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:01.784Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1237 | 383ec491 | OD-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:37:02.465Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1237 | 9e67bc4e | O2-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:37:02.499Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1237 | 76ed5f2a | O1-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:37:02.524Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1237 | 7b1cb349 | C5-05-06 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:37:02.547Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1237 | cc083ccf | C2-05-04 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:37:02.568Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1237 | 387ebd92 | C1-05-05 | 2026-05-19 | 2026-12-10 | 2026-12-10T19:37:02.590Z | different / different | funded | May 17, 2026; FUNDED | invoiced |
| INV-2026-1239 | 1b317eb3 | OD-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.184Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1239 | 32d6e77d | O4-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.216Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1239 | c37e817f | C5-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.242Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1239 | 178f2915 | C4-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.268Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1241 | 46a3d283 | OD-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.843Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1241 | 857b88c1 | O1-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.874Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1241 | 7c2072c8 | C5-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.900Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1241 | 35746d3d | C1-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:03.928Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1243 | 28a52ddc | O2-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:04.476Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1243 | 785f4861 | O1-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:04.510Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1243 | 6bf36694 | C2-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:04.539Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1243 | b0cb7054 | C1-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:04.566Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1245 | 61dcd698 | O3-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:05.138Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1245 | 895b69cf | O2-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:05.171Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1245 | f0db44ba | C3-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:05.196Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1245 | 7932df95 | C2-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:05.221Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1247 | 5f6d6c70 | O4-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:37:05.811Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1247 | 375dc9fa | O3-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:37:05.844Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1247 | aea00345 | C4-05-07 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:37:05.870Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1247 | b6dd0557 | C3-05-08 | 2026-05-26 | 2026-12-10 | 2026-12-10T19:37:05.894Z | different / different | funded | May 24, 2026; FUNDED | invoiced |
| INV-2026-1249 | 883820ae | O3-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:06.444Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1249 | 7494a492 | O2-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:06.475Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1249 | 21975615 | C3-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:06.504Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1249 | b25312fa | C2-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:06.531Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1251 | 48027abb | O4-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.076Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1251 | 25f51200 | O3-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.101Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1251 | 7cbcb2ae | C4-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.118Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1251 | 898704da | C3-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.135Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1253 | 45ab1703 | OD-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.668Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1253 | 029e7ddb | O4-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.700Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1253 | 6d0736d4 | C5-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.724Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1253 | 28108b0c | C4-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:07.779Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1255 | 3ddc38ef | OD-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:08.324Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1255 | ca9b3bdb | O1-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:08.350Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1255 | 6fce2ecd | C5-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:08.370Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1255 | f58af129 | C1-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:08.388Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1257 | 70bd15e7 | O2-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:37:08.989Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1257 | affc8ee8 | O1-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:37:09.016Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1257 | 8a2f8743 | C2-05-09 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:37:09.034Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1257 | 868563c3 | C1-05-10 | 2026-06-02 | 2026-12-10 | 2026-12-10T19:37:09.051Z | different / different | funded | May 31, 2026; FUNDED | invoiced |
| INV-2026-1259 | ff2c72a3 | O4-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:09.689Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1259 | 9351e183 | O3-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:09.719Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1259 | f8d7fcd2 | C4-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:09.737Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1259 | 37f0274d | C3-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:09.758Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1259 | d3305c5a | O1-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:09.776Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1259 | a0470a99 | C1-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:09.796Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1261 | 17f12451 | OD-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:10.387Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1261 | f5ec3737 | O4-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:10.445Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1261 | 31982234 | C5-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:10.472Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1261 | 13e0a5a0 | C4-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:10.501Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1261 | 419af9d5 | O2-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:10.520Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1261 | 433c8a5f | C2-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:10.540Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1263 | 763a5072 | OD-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.142Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1263 | b691a71a | O1-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.175Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1263 | 1f8ed5ea | C5-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.200Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1263 | 7169755b | C1-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.220Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1263 | 5aa9c8f3 | O3-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.237Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1263 | f4ec670e | C3-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.258Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1265 | 12607b2d | O2-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.827Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1265 | b1de920d | O1-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.858Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1265 | 238be793 | C2-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.880Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1265 | e5214547 | C1-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.903Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1265 | 3b56ce20 | O4-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.925Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1265 | a5059fc3 | C4-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:11.948Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1267 | ef1ac03f | O4-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:37:12.548Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1267 | 0836ff01 | O3-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:37:12.583Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1267 | 81c4cf4f | C4-06-01 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:37:12.609Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1267 | 0e2c171b | C3-06-02 | 2026-06-09 | 2026-12-10 | 2026-12-10T19:37:12.633Z | different / different | funded | Jun 7, 2026; FUNDED | invoiced |
| INV-2026-1269 | 5110dcab | O2-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.165Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1269 | 7cad28ab | O1-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.199Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1269 | d941d1ba | C2-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.221Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1269 | 20cd60a8 | C1-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.242Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1271 | 5c4f5788 | O3-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.807Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1271 | b394898b | O2-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.844Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1271 | e1bd418e | C3-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.864Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1271 | 8d4df91a | C2-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:13.881Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1273 | ffd1c87a | O4-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:14.532Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1273 | 80ddd01c | O3-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:14.568Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1273 | 92618df1 | C4-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:14.588Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1273 | c23729e0 | C3-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:14.608Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1275 | 2146d0fc | OD-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:15.326Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1275 | 25fd781e | O4-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:15.353Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1275 | 009d1415 | C5-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:15.368Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1275 | 25c2b8f4 | C4-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:15.390Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1277 | 85c42230 | OD-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:16.080Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1277 | 351c1781 | O2-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:16.109Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1277 | 142f8dd3 | O1-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:16.127Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1277 | 1a55127f | C5-06-05 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:16.152Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1277 | 07568504 | C2-06-03 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:16.171Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1277 | a10f010b | C1-06-04 | 2026-06-16 | 2026-12-10 | 2026-12-10T19:37:16.186Z | different / different | funded | Jun 14, 2026; FUNDED | invoiced |
| INV-2026-1279 | f6faa3dc | OD-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:23.250Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1279 | b51223b0 | O4-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:23.336Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1279 | 4b609a1a | C5-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:23.359Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1279 | e1aa1867 | C4-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:23.380Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1281 | 1d053132 | OD-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.054Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1281 | 870d5336 | O1-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.096Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1281 | 158921a4 | C5-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.116Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1281 | 9e306f36 | C1-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.146Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1283 | a7a26c7a | O2-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.832Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1283 | b7f24b98 | O1-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.861Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1283 | b8df66ee | C2-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.880Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1283 | eb7a1d5e | C1-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:24.909Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1285 | 135d9012 | O3-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:25.827Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1285 | ec50ce74 | O2-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:25.861Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1285 | 6320b8e1 | C3-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:25.885Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1285 | e396619f | C2-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:25.912Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1287 | 987181af | O4-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:26.636Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1287 | 4ce8e1f7 | O3-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:26.672Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1287 | 77dcf8a3 | C4-06-06 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:26.697Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1287 | 87338088 | C3-06-07 | 2026-06-23 | 2026-12-10 | 2026-12-10T19:37:26.713Z | different / different | funded | Jun 21, 2026; FUNDED | invoiced |
| INV-2026-1289 | 9d1500e8 | O3-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:27.338Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1289 | 45ceabe5 | O2-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:27.376Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1289 | 4bc33a61 | O1-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:27.405Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1289 | 5af86dbb | C3-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:27.434Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1289 | a17410c1 | C2-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:27.459Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1289 | 6bf3ce24 | C1-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:27.481Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1291 | da9fd7cf | O4-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.122Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1291 | 0667601e | O3-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.151Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1291 | d786a10d | O2-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.177Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1291 | 08ba846c | C4-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.197Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1291 | 80315145 | C3-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.216Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1291 | ad452cb4 | C2-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.238Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1293 | 44abf9d2 | OD-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.833Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1293 | 3661fd89 | O4-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.861Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1293 | 074df7dc | O3-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.882Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1293 | 460f941b | C5-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.903Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1293 | 06926b45 | C4-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.923Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1293 | cd8a5300 | C3-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:28.945Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1295 | 2b610d1c | OD-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:29.538Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1295 | 9601ec73 | O4-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:29.565Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1295 | 7a1827f1 | O1-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:29.581Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1295 | c16de528 | C5-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:29.607Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1295 | 21b5f71c | C4-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:29.623Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1295 | 40b4cf87 | C1-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:29.642Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1297 | cbe1fa52 | O2-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:30.214Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1297 | fb5fce16 | O1-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:30.239Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1297 | 683677a1 | C2-06-08 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:30.253Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1297 | e8ce2433 | C1-06-09 | 2026-06-30 | 2026-12-10 | 2026-12-10T19:37:30.267Z | different / different | funded | Jun 28, 2026; FUNDED | invoiced |
| INV-2026-1299 | cc4b722e | O3-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:30.864Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1299 | e26f7fcd | C3-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:30.989Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1299 | 87f91021 | OD-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:31.019Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1299 | 8acc3f4b | C5-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:31.063Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1301 | 57f4a3d8 | O4-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:31.797Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1301 | 96c1e61e | C4-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:31.830Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1301 | 37e78696 | O1-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:31.853Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1301 | 9caa246b | C1-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:31.876Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1303 | f5ea29fc | OD-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:32.390Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1303 | 3b4fd22a | C5-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:32.420Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1303 | efeac4e6 | O2-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:32.448Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1303 | 4f1a5f23 | C2-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:32.473Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1305 | 9bb99d99 | O1-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:32.981Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1305 | af160324 | C1-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:33.013Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1305 | 5da62cfb | O3-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:33.039Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1305 | c78a134d | C3-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:33.065Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1307 | 6cf3bce4 | O3-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:33.664Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1307 | 858d3907 | O2-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:33.691Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1307 | 024478f9 | C3-07-01 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:33.709Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1307 | 8e7c5f76 | C2-07-02 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:33.728Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1307 | c701edd3 | OD-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:33.748Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1307 | 5db94833 | C5-06-10 | 2026-07-07 | 2026-12-10 | 2026-12-10T19:37:33.765Z | different / different | funded | Jul 5, 2026; FUNDED | invoiced |
| INV-2026-1309 | d4336f7c | O2-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.268Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1309 | 2596240c | O1-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.297Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1309 | 05a41f2f | C2-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.327Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1309 | 7bd7501c | C1-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.354Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1311 | 03727458 | O3-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.848Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1311 | 1eb03161 | O2-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.880Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1311 | 2695c579 | C3-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.977Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1311 | 5e1886f4 | C2-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:34.994Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1313 | 3a423f94 | O4-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:35.488Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1313 | f879509e | O3-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:35.518Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1313 | f5a7ca35 | C4-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:35.555Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1313 | 4fbbfef5 | C3-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:35.573Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1315 | e054d6c6 | OD-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:36.054Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1315 | 9ab893f8 | O4-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:36.083Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1315 | 0ce8877b | C5-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:36.105Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1315 | bae7b8d9 | C4-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:36.125Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1317 | 14a13a94 | OD-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:36.655Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1317 | 913440f2 | O1-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:36.689Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1317 | a8bd9fb1 | C5-07-04 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:36.715Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1317 | 84795e8b | C1-07-03 | 2026-07-14 | 2026-12-10 | 2026-12-10T19:37:36.743Z | different / different | funded | Jul 12, 2026; FUNDED | invoiced |
| INV-2026-1319 | 6e6054f4 | OD-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.269Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1319 | 2ec34ea1 | O4-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.296Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1319 | 01471f27 | C5-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.315Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1319 | 07217fc0 | C4-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.335Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1321 | fb0a7920 | OD-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.838Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1321 | 76a3a6c5 | O1-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.870Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1321 | d4c50bfd | C5-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.895Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1321 | 7689b578 | C1-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:37.921Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1323 | 52b838c6 | O2-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:38.448Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1323 | dd755887 | O1-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:38.480Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1323 | ebd09fdc | C2-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:38.504Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1323 | b28c4922 | C1-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:38.529Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1325 | d95f9f4c | O2-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:39.005Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1325 | 4e75e27f | C3-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:39.040Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1325 | 72ff689f | C2-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:37:39.066Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1327 | 38d49cba | O4-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:39.753Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1327 | 98db3ab6 | O3-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:39.783Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1327 | 443851e7 | C4-07-05 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:39.805Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1327 | eef3ad3d | C3-07-06 | 2026-07-21 | 2026-12-10 | 2026-12-10T19:37:39.827Z | different / different | funded | Jul 19, 2026; FUNDED | invoiced |
| INV-2026-1329 | 20210bd0 | O3-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:40.393Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1329 | c46553bb | O2-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:40.426Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1329 | 740b4ef5 | O1-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:40.446Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1329 | eeb3b7f6 | C3-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:40.465Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1329 | d25caf3a | C2-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:40.487Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1329 | 0b933b3d | C1-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:40.506Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1331 | dee47dd3 | O4-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.092Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1331 | 93a28f03 | O3-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.125Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1331 | 79ca1d48 | O2-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.153Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1331 | 1600fa78 | C4-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.184Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1331 | 218c50fd | C3-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.209Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1331 | e7abfbc0 | C2-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.233Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1333 | 1ba443c6 | OD-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.785Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1333 | e8fb1797 | O4-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.813Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1333 | b1684df6 | O3-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.830Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1333 | 1a8f4084 | C5-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.845Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1333 | 7de9b31b | C4-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.865Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1333 | 5a12bbec | C3-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:41.882Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1335 | 7e4ca2bc | OD-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:42.418Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1335 | 2a3a343e | O4-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:42.451Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1335 | 6411fb45 | O1-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:42.480Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1335 | 2de540d2 | C5-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:42.504Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1335 | bcbc3abf | C4-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:42.530Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1335 | d26d5f7e | C1-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:37:42.555Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1337 | 3eab0150 | OD-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:43.155Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1337 | e794fa16 | O2-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:43.187Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1337 | 64eb9f95 | O1-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:43.211Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1337 | 929eab7e | C5-07-09 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:43.235Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1337 | 5032da5f | C2-07-07 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:43.262Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1337 | 641451bb | C1-07-08 | 2026-07-28 | 2026-12-10 | 2026-12-10T19:37:43.290Z | different / different | funded | Jul 26, 2026; FUNDED | invoiced |
| INV-2026-1339 | 6ec51fd7 | OD-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:43.848Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1339 | 21dc6216 | O4-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:43.874Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1339 | 85f8f851 | C5-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:43.890Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1339 | 8c37d63c | C4-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:43.908Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1341 | 2cbda031 | OD-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:44.391Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1341 | b03a19a6 | O1-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:44.424Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1341 | ccdf332e | C5-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:44.451Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1341 | 45f6135a | C1-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:44.477Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1343 | 7ea2cada | O2-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:44.969Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1343 | 6586fdf1 | O1-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:44.994Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1343 | da4cfc5c | C2-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:45.009Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1343 | c2671b2b | C1-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:45.025Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1345 | 1e3997d0 | O3-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:45.511Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1345 | e944dadf | O2-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:45.545Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1345 | e9caaa5d | C3-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:45.570Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1345 | 2f554f95 | C2-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:37:45.596Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1347 | a9da8b36 | O2-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:46.090Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1347 | 273ebb47 | C2-08-01 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:46.121Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1347 | bb62f550 | O4-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:46.143Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1347 | f87a4ef8 | C4-07-10 | 2026-08-04 | 2026-12-10 | 2026-12-10T19:37:46.161Z | different / different | funded | Aug 2, 2026; FUNDED | invoiced |
| INV-2026-1349 | 225d3b15 | O2-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:46.673Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1349 | 37694590 | O1-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:46.703Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1349 | ec059ecb | C2-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:46.726Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1349 | c1da2730 | C1-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:46.759Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1351 | 2bdc20ff | O3-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.208Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1351 | b924be1a | O2-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.238Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1351 | f2ada783 | C3-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.257Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1351 | 31467c74 | C2-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.275Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1353 | 25038f6c | O4-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.743Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1353 | 11435c81 | O3-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.790Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1353 | c137aac1 | C4-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.807Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1353 | 109a9679 | C3-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:47.824Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1355 | 1fbcf93e | OD-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:48.277Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1355 | db2ca06e | O4-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:48.308Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1355 | 497861a2 | C5-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:48.334Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1355 | 8fb84d67 | C4-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:37:48.359Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1357 | 9a623d36 | OD-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:48.853Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1357 | 5c12f115 | O1-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:48.881Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1357 | bb4dc41f | C5-08-03 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:48.902Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1357 | 31e02cf2 | C1-08-02 | 2026-08-11 | 2026-12-10 | 2026-12-10T19:37:48.922Z | different / different | funded | Aug 9, 2026; FUNDED | invoiced |
| INV-2026-1359 | 1e9206c7 | OD-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:07.706Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1359 | 9ad75f54 | O4-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:07.739Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1359 | c3a147ac | C5-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:07.760Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1359 | 5ea1ea6c | C4-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:07.779Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1361 | ab3dc429 | OD-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.240Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1361 | b0229f77 | O1-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.271Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1361 | 2e04b6c4 | C5-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.294Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1361 | 035815db | C1-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.319Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1363 | 73ee11b0 | O2-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.743Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1363 | 7de2216f | O1-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.779Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1363 | b34f98fd | C2-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.804Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1363 | 453cf64b | C1-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:08.828Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1365 | f592e1ac | O3-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:09.370Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1365 | 75f59c9d | O2-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:09.401Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1365 | e827ce66 | C3-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:09.418Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1365 | 5ed68d19 | C2-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:09.450Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1367 | 9a35b001 | O4-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:38:09.926Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1367 | baae4beb | O3-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:38:09.960Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1367 | 47e851c6 | C4-08-04 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:38:09.983Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1367 | 31b62ee8 | C3-08-05 | 2026-08-18 | 2026-12-10 | 2026-12-10T19:38:10.007Z | different / different | funded | Aug 16, 2026; FUNDED | invoiced |
| INV-2026-1369 | 31770aff | O3-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:10.459Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1369 | 3ba4fc63 | O2-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:10.490Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1369 | 5390542d | O1-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:10.505Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1369 | fda8cb91 | C3-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:10.520Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1369 | ee4ba598 | C2-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:10.537Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1369 | 474453ab | C1-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:10.559Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1371 | c36cadbf | O4-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.010Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1371 | 6b4090ec | O3-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.040Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1371 | f93667f3 | O2-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.064Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1371 | 64948ee7 | C4-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.091Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1371 | cb04c5ee | C3-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.116Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1371 | 74127b8e | C2-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.141Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1373 | 10e7fa07 | OD-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.648Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1373 | d1b0c1d4 | O4-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.678Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1373 | 85429f14 | O3-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.694Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1373 | 6ee8f715 | C5-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.710Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1373 | ac7c08ad | C4-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.727Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1373 | c722173e | C3-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:11.742Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1375 | 8ca55b66 | OD-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:12.198Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1375 | 5c9ec27d | O4-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:12.224Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1375 | 76ec6e05 | O1-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:12.239Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1375 | 1a441831 | C5-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:12.254Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1375 | eb152337 | C4-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:12.270Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1375 | d78a5e15 | C1-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:12.290Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1377 | 11adc1ca | OD-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:38:12.780Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1377 | 0b8887ca | O2-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:38:12.809Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1377 | 3855a70b | O1-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:38:12.824Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1377 | 364dbdee | C5-08-08 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:38:12.846Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1377 | dd8daa94 | C2-08-06 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:38:12.864Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1377 | 55754cae | C1-08-07 | 2026-08-25 | 2026-12-10 | 2026-12-10T19:38:12.883Z | different / different | funded | Aug 23, 2026; FUNDED | invoiced |
| INV-2026-1379 | 7ec3b151 | OD-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.320Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1379 | 341ccab2 | O4-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.355Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1379 | 2506ec23 | C5-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.381Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1379 | 46641eb4 | C4-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.405Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1381 | 89730db3 | OD-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.817Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1381 | 7fdea39f | O1-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.848Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1381 | c0f562ea | C5-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.876Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1381 | 47f5e261 | C1-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:13.901Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1383 | 57f9cee1 | O2-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.341Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1383 | db077bf5 | O1-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.373Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1383 | 88633323 | C2-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.396Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1383 | 52257fb7 | C1-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.422Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1385 | 0a5fc64c | O3-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.853Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1385 | 25355a6e | O2-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.884Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1385 | fda959da | C3-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.908Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1385 | 0b772e0f | C2-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:14.932Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1387 | 94770253 | O4-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:38:15.407Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1387 | 4a48ab38 | O3-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:38:15.437Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1387 | bafa2e0c | C4-08-09 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:38:15.522Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1387 | ecdc8109 | C3-08-10 | 2026-09-01 | 2026-12-10 | 2026-12-10T19:38:15.543Z | different / different | funded | Aug 30, 2026; FUNDED | invoiced |
| INV-2026-1389 | a35b8607 | O1-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:15.960Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1389 | 0f116f8a | C1-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:15.998Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1389 | b07b7c13 | O3-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:16.022Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1389 | 3978f4a6 | C3-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:16.044Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1391 | 5fad52ee | O2-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:16.451Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1391 | ee2da6df | C2-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:16.482Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1391 | bd2b07ec | O4-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:16.502Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1391 | d573f759 | C4-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:16.523Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1393 | 4d0166b6 | O3-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.102Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1393 | d33a1e5f | C3-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.149Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1393 | 51f82ed7 | OD-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.167Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1393 | ea943f5e | C5-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.185Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1395 | 0c25e38e | O4-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.591Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1395 | b3c9e635 | C4-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.624Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1395 | 8554a057 | O1-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.652Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1395 | 12fd7fb5 | C1-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:17.676Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1397 | c61ada7b | OD-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:38:18.145Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1397 | 358aaaa7 | O1-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:38:18.178Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1397 | 9d6e1977 | C5-09-02 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:38:18.202Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1397 | f3fcf54c | C1-09-01 | 2026-09-08 | 2026-12-10 | 2026-12-10T19:38:18.227Z | different / different | funded | Sep 6, 2026; FUNDED | invoiced |
| INV-2026-1399 | 0037ca01 | OD-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:18.666Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1399 | 86557c86 | O4-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:18.698Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1399 | 2a541f03 | O3-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:18.720Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1399 | 6c73e5bc | C5-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:18.749Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1399 | 6e4eb9b8 | C4-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:18.768Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1399 | 008c09d6 | C3-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:18.786Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1401 | a0221958 | OD-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.204Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1401 | 07ebe97e | O4-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.234Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1401 | f7a5f5fd | O1-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.251Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1401 | ded6c810 | C5-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.267Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1401 | ae8f20ef | C4-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.284Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1401 | 7af37d90 | C1-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.306Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1403 | 8db072c2 | OD-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.762Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1403 | 8667791f | O2-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.794Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1403 | 1f19c29c | O1-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.818Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1403 | 1096a98d | C5-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.843Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1403 | 6bd8f751 | C2-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.868Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1403 | 2df97c9b | C1-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:19.890Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1405 | fe5858a3 | O3-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:20.352Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1405 | 5fd36c83 | O2-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:20.379Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1405 | fda9e757 | O1-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:20.394Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1405 | 293881a2 | C3-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:20.410Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1405 | e60f5a8f | C2-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:20.426Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1405 | d04a8aaf | C1-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:20.444Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1407 | 63008e3c | O4-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:20.979Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1407 | a5e4227d | O3-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:21.013Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1407 | f23656ce | C4-09-03 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:21.039Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1407 | f218fad0 | C3-09-04 | 2026-09-15 | 2026-12-10 | 2026-12-10T19:38:21.066Z | different / different | funded | Sep 13, 2026; FUNDED | invoiced |
| INV-2026-1409 | c143a379 | O2-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.470Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1409 | 355533de | O1-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.499Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1409 | 7cd15e94 | C2-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.519Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1409 | 2686702a | C1-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.539Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1411 | 4bf7a384 | O3-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.942Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1411 | 95163b50 | O2-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.970Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1411 | cc2a7b2e | C3-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:21.989Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1411 | 699b21d5 | C2-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.006Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1413 | 41acd4b6 | O4-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.446Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1413 | 2f3a6c8d | O3-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.479Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1413 | fba7ccf2 | C4-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.505Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1413 | 3266cd05 | C3-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.528Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1415 | fb553460 | OD-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.919Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1415 | 4f096b94 | O4-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:22.947Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1415 | 14d2ab23 | C5-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:23.030Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1415 | a3136ab3 | C4-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:38:23.044Z | different / different | funded | Oct 18, 2026; FUNDED | invoiced |
| INV-2026-1417 | 7992d1ee | OD-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:23.516Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1417 | 95e717a6 | O2-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:23.548Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1417 | de8c76db | O1-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:23.571Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1417 | ed2c71fc | C5-09-07 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:23.597Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1417 | 844ce5c0 | C2-09-05 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:23.614Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1417 | 38069ffc | C1-09-06 | 2026-09-22 | 2026-12-10 | 2026-12-10T19:38:23.631Z | different / different | funded | Sep 20, 2026; FUNDED | invoiced |
| INV-2026-1419 | 87a84914 | OD-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:24.194Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1419 | 11e00e3a | O4-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:24.240Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1419 | 513fcdcc | C5-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:24.289Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1419 | 5007dcbb | C4-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:24.410Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1421 | 9075f88d | OD-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.028Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1421 | 35020648 | O1-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.099Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1421 | 3901c1c1 | C5-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.128Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1421 | 30753367 | C1-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.160Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1423 | bec5fea6 | O2-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.758Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1423 | e9c0f49d | O1-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.796Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1423 | 7f2a7022 | C2-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.836Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1423 | 84181c20 | C1-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:25.867Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1425 | ef7a128e | O3-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:26.370Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1425 | 7af1c6f4 | O2-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:26.408Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1425 | 1d5d5793 | C3-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:26.446Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1425 | dd60dba0 | C2-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:38:26.478Z | different / different | funded | Oct 25, 2026; FUNDED | invoiced |
| INV-2026-1427 | a63a94db | O4-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:26.948Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1427 | 4fd719b1 | O3-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:26.985Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1427 | bee125ed | C4-09-08 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:27.015Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1427 | f47a10c1 | C3-09-09 | 2026-09-29 | 2026-12-10 | 2026-12-10T19:38:27.038Z | different / different | funded | Sep 27, 2026; FUNDED | invoiced |
| INV-2026-1429 | 726dfa63 | O3-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:27.472Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1429 | b1aba39d | O2-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:27.504Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1429 | 0544ac84 | C3-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:27.526Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1429 | 9f065326 | C2-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:27.549Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1431 | 8b0e28b2 | O4-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:27.943Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1431 | 103a8a67 | O3-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:27.979Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1431 | 059bdca5 | C4-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.004Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1431 | 0461424c | C3-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.029Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1433 | b6e0f168 | OD-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.458Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1433 | 77edb040 | O4-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.493Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1433 | a9eb076e | C5-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.515Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1433 | 69f866a4 | C4-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.533Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1435 | 4518aa78 | OD-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.922Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1435 | 7116d52b | O1-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.980Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1435 | 3e0e4695 | C5-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:28.997Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1435 | 6454d823 | C1-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:38:29.015Z | different / different | funded | Nov 1, 2026; FUNDED | invoiced |
| INV-2026-1437 | c048afda | OD-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:29.464Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1437 | c0f374c2 | C5-10-01 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:29.506Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1437 | 288c381b | O2-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:29.530Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1437 | f3f418a8 | C2-09-10 | 2026-10-06 | 2026-12-10 | 2026-12-10T19:38:29.551Z | different / different | funded | Oct 4, 2026; FUNDED | invoiced |
| INV-2026-1439 | 665dc89d | OD-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:29.966Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1439 | 174d5b00 | O4-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.000Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1439 | b62555af | O3-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.024Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1439 | c2e3ea76 | C5-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.049Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1439 | c35a796b | C4-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.072Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1439 | 5e026e99 | C3-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.094Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1441 | 9f6b70a7 | OD-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.502Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1441 | 44d5ba95 | O4-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.537Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1441 | f3bd724e | O1-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.556Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1441 | b1f8528b | C4-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.577Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1441 | 685d5085 | C1-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:30.597Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1443 | 2779f81e | OD-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.059Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1443 | 9e7f6516 | O2-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.109Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1443 | b63dadfb | O1-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.149Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1443 | cee3ae21 | C5-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.194Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1443 | 2d787f71 | C2-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.246Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1443 | cf026830 | C1-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.277Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1445 | 1e861be5 | O3-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.714Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1445 | 4f0e5b10 | O2-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.754Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1445 | cb45b269 | O1-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.781Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1445 | 62220fa9 | C3-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.805Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1445 | 058e72c4 | C2-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.833Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1445 | 07127c96 | C1-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:38:31.859Z | different / different | funded | Nov 8, 2026; FUNDED | invoiced |
| INV-2026-1447 | bf79e461 | O4-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:32.300Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1447 | 32588ca0 | O3-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:32.333Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1447 | 7d6d30fb | O2-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:32.350Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1447 | 27704c5f | C4-10-02 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:32.366Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1447 | 26e3cd3b | C3-10-03 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:32.387Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1447 | f7a7a181 | C2-10-04 | 2026-10-13 | 2026-12-10 | 2026-12-10T19:38:32.403Z | different / different | funded | Oct 11, 2026; FUNDED | invoiced |
| INV-2026-1449 | 16ffd1cf | O2-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:32.815Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1449 | 341d11d3 | O1-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:32.848Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1449 | 73334f8c | C2-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:32.870Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1449 | 039ef177 | C1-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:32.888Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1451 | 3ce25c1d | O3-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:33.298Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1451 | 315a6b17 | O2-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:33.406Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1451 | 9b601361 | C3-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:33.539Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1451 | 4dac5f91 | C2-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:33.644Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1453 | ef96b930 | O4-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:34.025Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1453 | a25970bc | O3-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:34.058Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1453 | e3de2ce9 | C4-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:34.078Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1453 | 0b22cb97 | C3-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:38:34.096Z | different / different | funded | Nov 15, 2026; FUNDED | invoiced |
| INV-2026-1465 | 44f23a24 | OD-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:41:21.087Z | different / different | funded | Oct 18, 2026; FUNDED | paid → invoiced |
| INV-2026-1465 | 352465e7 | O1-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:41:21.120Z | different / different | funded | Oct 18, 2026; FUNDED | paid → invoiced |
| INV-2026-1465 | c3134a2b | C5-10-06 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:41:21.141Z | different / different | funded | Oct 18, 2026; FUNDED | paid → invoiced |
| INV-2026-1465 | 09ae4753 | C1-10-05 | 2026-10-20 | 2026-12-10 | 2026-12-10T19:41:21.160Z | different / different | funded | Oct 18, 2026; FUNDED | paid → invoiced |
| INV-2026-1467 | 2beeca5f | O4-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:41:21.521Z | different / different | funded | Oct 25, 2026; FUNDED | paid → invoiced |
| INV-2026-1467 | e206f74a | O3-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:41:21.552Z | different / different | funded | Oct 25, 2026; FUNDED | paid → invoiced |
| INV-2026-1467 | b1640ba8 | C4-10-07 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:41:21.575Z | different / different | funded | Oct 25, 2026; FUNDED | paid → invoiced |
| INV-2026-1467 | 5d485d6b | C3-10-08 | 2026-10-27 | 2026-12-10 | 2026-12-10T19:41:21.597Z | different / different | funded | Oct 25, 2026; FUNDED | paid → invoiced |
| INV-2026-1469 | c63bbdfd | O2-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:41:21.962Z | different / different | funded | Nov 1, 2026; FUNDED | paid → invoiced |
| INV-2026-1469 | 564d9bb5 | O1-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:41:21.996Z | different / different | funded | Nov 1, 2026; FUNDED | paid → invoiced |
| INV-2026-1469 | 01c858d9 | C2-10-09 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:41:22.021Z | different / different | funded | Nov 1, 2026; FUNDED | paid → invoiced |
| INV-2026-1469 | 367a7cb0 | C1-10-10 | 2026-11-03 | 2026-12-10 | 2026-12-10T19:41:22.046Z | different / different | funded | Nov 1, 2026; FUNDED | paid → invoiced |
| INV-2026-1471 | a3677173 | O4-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:41:22.389Z | different / different | funded | Nov 8, 2026; FUNDED | paid → invoiced |
| INV-2026-1471 | d3a0d8ea | O3-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:41:22.422Z | different / different | funded | Nov 8, 2026; FUNDED | paid → invoiced |
| INV-2026-1471 | 1b7202d9 | O2-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:41:22.446Z | different / different | funded | Nov 8, 2026; FUNDED | paid → invoiced |
| INV-2026-1471 | a2cd5d72 | C4-11-01 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:41:22.470Z | different / different | funded | Nov 8, 2026; FUNDED | paid → invoiced |
| INV-2026-1471 | e34975b6 | C3-11-02 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:41:22.494Z | different / different | funded | Nov 8, 2026; FUNDED | paid → invoiced |
| INV-2026-1471 | 18573340 | C2-11-03 | 2026-11-10 | 2026-12-10 | 2026-12-10T19:41:22.519Z | different / different | funded | Nov 8, 2026; FUNDED | paid → invoiced |
| INV-2026-1473 | 61496b3f | OD-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:22.858Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1473 | a4778844 | O1-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:22.891Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1473 | 9595f65f | C5-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:22.916Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1473 | c8af9980 | C1-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:22.937Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1475 | 6f87d513 | OD-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:23.259Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1475 | 8a2d2755 | O4-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:23.296Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1475 | 051ed6e0 | C5-11-04 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:23.319Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1475 | ed9e3cfa | C4-11-05 | 2026-11-17 | 2026-12-10 | 2026-12-10T19:41:23.345Z | different / different | funded | Nov 15, 2026; FUNDED | paid → invoiced |
| INV-2026-1477 | 6a7c66eb | O4-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:23.644Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1477 | 3a66cf07 | O3-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:23.676Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1477 | 6df7bc67 | C4-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:23.700Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1477 | 68772b0d | C3-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:23.714Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1479 | 269126f7 | OD-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.018Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1479 | 9c444367 | O4-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.053Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1479 | 2d74e41b | C5-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.077Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1479 | 0da997f9 | C4-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.102Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1481 | ae3df4e7 | OD-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.427Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1481 | f9d14ecb | O1-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.456Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1481 | 10593367 | C5-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.482Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1481 | e7d7b7f8 | C1-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.506Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1483 | 95385da5 | O2-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.831Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1483 | ffccfa32 | O1-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.861Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1483 | ee07683e | C2-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.885Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1483 | 8aefdcec | C1-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:24.906Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1485 | 6d983cfe | O3-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:25.225Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1485 | d61d546f | O2-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:25.253Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1485 | 1382eca5 | C3-11-06 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:25.271Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1485 | 0d70d102 | C2-11-07 | 2026-11-24 | 2026-12-10 | 2026-12-10T19:41:25.289Z | different / different | funded | Nov 22, 2026; FUNDED | paid → invoiced |
| INV-2026-1487 | fb65d84a | OD-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:25.616Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1487 | 38cc8ff8 | O2-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:25.647Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1487 | f68588fa | O1-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:25.671Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1487 | e239f4f2 | C5-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:25.692Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1487 | ce7bf9b9 | C2-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:25.711Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1487 | 80ccb02c | C1-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:25.733Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1489 | 12db638c | O3-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.080Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1489 | a072092e | O2-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.115Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1489 | 5452bc7f | O1-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.139Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1489 | de4189af | C3-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.166Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1489 | 94db9219 | C2-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.192Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1489 | 00c54f0f | C1-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.209Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1491 | 10873502 | O4-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.502Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1491 | ddfd80bf | O3-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.528Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1491 | 18cd74d8 | O2-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.543Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1491 | 17b36913 | C4-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.557Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1491 | 89e6b08e | C3-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.575Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1491 | 8633e4cf | C2-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.590Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1493 | 64e8de2f | OD-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:33.976Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1493 | 643cb902 | O4-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.009Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1493 | 6c6e290c | O3-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.027Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1493 | e4bdd109 | C5-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.047Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1493 | 5413dc44 | C4-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.066Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1493 | e978b312 | C3-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.082Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1495 | bf8734fd | OD-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.412Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1495 | c036d969 | O4-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.439Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1495 | 52e09052 | O1-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.454Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1495 | 0a533e7b | C5-11-09 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.470Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1495 | 26e7197f | C4-11-10 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.486Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |
| INV-2026-1495 | 2ccde4c2 | C1-11-08 | 2026-12-01 | 2026-12-10 | 2026-12-10T19:41:34.503Z | different / different | funded | Nov 29, 2026; FUNDED | paid → invoiced |

## 25 earlier invoices (separate reference cohort): invoice ledger

The load ID list is exhaustive for that invoice; full per-load values follow. The +2 result column compares invoice advance / factorFundedDate / paidAt, respectively. A missing date is not a contradictory date.

| Invoice | Invoice ID | Invoice date | Expected +2 | Payment history (method, saved date) | Invoice funding status | Invoice factorFundedDate | Tx fundedDate | Invoice paidAt (raw) | A/R invoice date; paid date (page) | +2: advance / funded / paid | Linked load IDs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| INV-2026-1001 | 11460175 | 2026-12-08 | 2026-12-10 | ACH 2026-12-08; ACH 2026-12-08; ACH 2026-12-08 | submitted | not set | not set | 2026-12-08 | Dec 8, 2026; Dec 8, 2026 (p25) | missing / missing / different | 8577cd15 |
| INV-2026-1007 | a00225d9 | 2026-01-10 | 2026-01-12 | none | funded | 2026-12-08 | 2026-12-08 | 2026-12-08T18:03:49.588Z | Jan 10, 2026; Dec 8, 2026 (p25) | missing / different / different | 8e17f6d3 |
| INV-2026-1008 | b015164f | 2026-12-08 | 2026-12-10 | ACH 2026-01-15; ACH 2026-01-20; ACH 2026-01-31 | not set | not set | no transaction | 2026-01-31 | Dec 8, 2026; Jan 31, 2026 (p25) | missing / missing / different | 4e1eeb5f |
| INV-2026-1009 | e71a8e68 | 2026-12-08 | 2026-12-10 | none | funded | 2026-12-08 | 2026-12-08 | 2026-12-08T21:44:57.302Z | Dec 8, 2026; Dec 8, 2026 (p25) | missing / different / different | fc90e972 |
| INV-2026-1010 | 26620d83 | 2026-12-08 | 2026-12-10 | none | funded | 2026-12-08 | 2026-12-08 | 2026-12-08T21:47:24.492Z | Dec 8, 2026; Dec 8, 2026 (p25) | missing / different / different | aefbba8d |
| INV-2026-1011 | 9d130be0 | 2026-12-08 | 2026-12-10 | none | funded | 2026-12-08 | 2026-12-08 | 2026-12-08T21:48:30.152Z | Dec 8, 2026; Dec 8, 2026 (p24) | missing / different / different | 07a98001 |
| INV-2026-1012 | c1b0c669 | 2026-12-08 | 2026-12-10 | none | funded | 2026-12-08 | 2026-12-08 | 2026-12-08T21:49:33.115Z | Dec 8, 2026; Dec 8, 2026 (p24) | missing / different / different | 4ac8965f |
| INV-2026-1013 | 5302bfd1 | 2026-12-08 | 2026-12-10 | ACH 2026-12-08 | not set | not set | no transaction | 2026-12-08 | Dec 8, 2026; Dec 8, 2026 (p24) | missing / missing / different | 14e24bff |
| INV-2026-1014 | f7da0a14 | 2026-12-08 | 2026-12-10 | ACH 2026-12-08 | not set | not set | no transaction | 2026-12-08 | Dec 8, 2026; Dec 8, 2026 (p24) | missing / missing / different | 8ed4d950 |
| INV-2026-1015 | e6080dbe | 2026-12-08 | 2026-12-10 | ACH 2026-12-08 | not set | not set | no transaction | 2026-12-08 | Dec 8, 2026; Dec 8, 2026 (p24) | missing / missing / different | 6c2264e4 |
| INV-2026-1017 | 4b1fb79c | 2026-12-09 | 2026-12-11 | ACH 2026-12-09 | not set | not set | no transaction | 2026-12-09 | Dec 9, 2026; Dec 9, 2026 (p24) | missing / missing / different | 119c0027, 51b38f55 |
| INV-2026-1019 | ad9572f8 | 2026-12-09 | 2026-12-11 | ACH 2026-12-09 | not set | not set | no transaction | 2026-12-09 | Dec 9, 2026; Dec 9, 2026 (p24) | missing / missing / different | c62cf75d, 4c3c9d63 |
| INV-2026-1021 | 7f3fd4a7 | 2026-12-09 | 2026-12-11 | ACH 2026-12-09 | not set | not set | no transaction | 2026-12-09 | Dec 9, 2026; Dec 9, 2026 (p24) | missing / missing / different | 9e8cf223, 30d0cb41 |
| INV-2026-1023 | 021d0258 | 2026-12-09 | 2026-12-11 | ACH 2026-12-09 | not set | not set | no transaction | 2026-12-09 | Dec 9, 2026; Dec 9, 2026 (p24) | missing / missing / different | 4738c4ea, adb6b890 |
| INV-2026-1025 | 26c737b5 | 2026-12-09 | 2026-12-11 | ACH 2026-12-09 | not set | not set | no transaction | 2026-12-09 | Dec 9, 2026; Dec 9, 2026 (p24) | missing / missing / different | ef8f764a, d887e2a6 |
| INV-2026-1027 | 230bc386 | 2026-12-05 | 2026-12-07 | Factoring 2026-12-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:31:23.397Z | Dec 5, 2026; Dec 10, 2026 (p23) | match / different / different | 5659dee4, 18ec770d, c174fb77 |
| INV-2026-1029 | a9693f84 | 2026-01-11 | 2026-01-13 | Factoring 2026-01-13 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:34:15.697Z | Jan 11, 2026; Dec 10, 2026 (p23) | match / different / different | 3b6c3930, 9c5f421e, f105b805 |
| INV-2026-1031 | 85d5bc97 | 2026-12-05 | 2026-12-07 | Factoring 2026-12-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:36:04.805Z | Dec 5, 2026; Dec 10, 2026 (p23) | match / different / different | 0479decd, 5e20ea35, 3290857b, 66dd9243 |
| INV-2026-1033 | 8c87c886 | 2026-12-05 | 2026-12-07 | Factoring 2026-12-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:36:57.845Z | Dec 5, 2026; Dec 10, 2026 (p23) | match / different / different | 1cd142bf, 957fe8a8, 98a7ae4d, 67ac1e84 |
| INV-2026-1035 | 07939377 | 2026-12-05 | 2026-12-07 | Factoring 2026-12-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:37:38.263Z | Dec 5, 2026; Dec 10, 2026 (p23) | match / different / different | 588c843b, 3a76a014, 91642d0d |
| INV-2026-1037 | 2ddfc65b | 2026-12-05 | 2026-12-07 | Factoring 2026-12-07 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:38:34.708Z | Dec 5, 2026; Dec 10, 2026 (p23) | match / different / different | b39d9ba3, 6b77f043, 499abc6d |
| INV-2026-1039 | 2097cdfb | 2026-01-06 | 2026-01-08 | Factoring 2026-01-08 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:41:46.289Z | Jan 6, 2026; Dec 10, 2026 (p23) | match / different / different | 18a6b895, 1ed9b3e7, 00277102, feec9e4c, e27dca71, 7fcaf3b9, 69b68bee, a0474f77, 5ead6d9d |
| INV-2026-1041 | 0f5b0c9d | 2026-01-16 | 2026-01-18 | Factoring 2026-01-18 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:42:57.941Z | Jan 16, 2026; Dec 10, 2026 (p23) | match / different / different | 9965fce6, 568d3e2b, b594738e, 73e3f194, 8a1d36fe, 268d9760, 13635f6d, 124d2fcc, d9704a7e, 1ce1fad0, 29437edd, 95e57001, 5fdd092a, e3d5945c, c18c2c8e, eb4aae92, 69b47b63, 87b2629d, da8a799b, d171b472, 753208c6, fd6d1fbf, bf3e144f, eebe8d14, 5706d38a, 2726bbd2, 26132fb7 |
| INV-2026-1043 | d268baca | 2026-01-25 | 2026-01-27 | Factoring 2026-01-27 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:43:35.786Z | Jan 25, 2026; Dec 10, 2026 (p23) | match / different / different | ba656d8f, 56ffd8c4, 255d0352, 91230b56 |
| INV-2026-1045 | 01ce69b4 | 2026-01-30 | 2026-02-01 | Factoring 2026-02-01 | funded | 2026-12-10 | 2026-12-10 | 2026-12-10T16:43:46.618Z | Jan 30, 2026; Dec 10, 2026 (p23) | match / different / different | 94f7e220, 3fb19f43 |

### 25 earlier invoices (separate reference cohort): linked-load ledger

| Invoice | Load ID | Load number | Expected +2 | paymentReceivedDate (raw) | fundedAt (raw) | +2: received / funded | Stored factoring status | A/R Factored Date; UI status | Load workflow status (prior → now if changed) |
|---|---|---|---|---|---|---|---|---|---|
| INV-2026-1001 | 8577cd15 | C1-01-02 | 2026-12-10 | 2026-12-08 | not set | different / missing | not set | Dec 8, 2026; FUNDED | paid |
| INV-2026-1007 | 8e17f6d3 | C1-01-03 | 2026-01-12 | 2026-12-08 | 2026-12-08T18:03:49.588Z | different / different | funded | Jan 10, 2026; FUNDED | paid |
| INV-2026-1008 | 4e1eeb5f | C1-01-05 | 2026-12-10 | 2026-01-31 | not set | different / missing | not set | not listed | paid |
| INV-2026-1009 | fc90e972 | C1-01-01 | 2026-12-10 | 2026-12-08 | 2026-12-08T21:44:57.302Z | different / different | funded | Dec 8, 2026; FUNDED | invoiced |
| INV-2026-1010 | aefbba8d | C1-01-06 | 2026-12-10 | 2026-12-08 | 2026-12-08T21:47:24.492Z | different / different | funded | Dec 8, 2026; FUNDED | invoiced |
| INV-2026-1011 | 07a98001 | C1-01-07 | 2026-12-10 | 2026-12-08 | 2026-12-08T21:48:30.152Z | different / different | funded | Dec 8, 2026; FUNDED | invoiced |
| INV-2026-1012 | 4ac8965f | C1-01-08 | 2026-12-10 | 2026-12-08 | 2026-12-08T21:49:33.115Z | different / different | funded | Dec 8, 2026; FUNDED | invoiced |
| INV-2026-1013 | 14e24bff | C1-01-04 | 2026-12-10 | 2026-12-08 | not set | different / missing | not set | not listed | paid |
| INV-2026-1014 | 8ed4d950 | C1-01-10 | 2026-12-10 | 2026-12-08 | not set | different / missing | not set | not listed | paid |
| INV-2026-1015 | 6c2264e4 | C1-01-09 | 2026-12-10 | 2026-12-08 | not set | different / missing | not set | not listed | paid |
| INV-2026-1017 | 119c0027 | O1-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1017 | 51b38f55 | C1-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1019 | c62cf75d | O2-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1019 | 4c3c9d63 | C2-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1021 | 9e8cf223 | O3-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1021 | 30d0cb41 | C3-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1023 | 4738c4ea | O4-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1023 | adb6b890 | C4-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1025 | ef8f764a | OD-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1025 | d887e2a6 | C5-12-03 | 2026-12-11 | 2026-12-09 | not set | different / missing | not set | not listed | paid |
| INV-2026-1027 | 5659dee4 | O2-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:31:23.281Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1027 | 18ec770d | C3-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:31:23.365Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1027 | c174fb77 | C2-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:31:23.397Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1029 | 3b6c3930 | OD-01-02 | 2026-01-13 | 2026-12-10 | 2026-12-10T16:34:15.607Z | different / different | funded | Jan 11, 2026; FUNDED | invoiced |
| INV-2026-1029 | 9c5f421e | O4-01-04 | 2026-01-13 | 2026-12-10 | 2026-12-10T16:34:15.664Z | different / different | funded | Jan 11, 2026; FUNDED | invoiced |
| INV-2026-1029 | f105b805 | C5-01-10 | 2026-01-13 | 2026-12-10 | 2026-12-10T16:34:15.697Z | different / different | funded | Jan 11, 2026; FUNDED | invoiced |
| INV-2026-1031 | 0479decd | O4-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:04.695Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1031 | 5e20ea35 | O3-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:04.745Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1031 | 3290857b | C4-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:04.776Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1031 | 66dd9243 | C3-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:04.805Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1033 | 1cd142bf | OD-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:57.732Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1033 | 957fe8a8 | O4-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:57.798Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1033 | 98a7ae4d | C5-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:57.824Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1033 | 67ac1e84 | C4-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:36:57.845Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1035 | 588c843b | OD-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:37:38.181Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1035 | 3a76a014 | C5-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:37:38.235Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1035 | 91642d0d | C1-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:37:38.263Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1037 | b39d9ba3 | O1-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:38:34.630Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1037 | 6b77f043 | C2-12-01 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:38:34.679Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1037 | 499abc6d | C1-12-02 | 2026-12-07 | 2026-12-10 | 2026-12-10T16:38:34.708Z | different / different | funded | Dec 5, 2026; FUNDED | invoiced |
| INV-2026-1039 | 18a6b895 | OD-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.058Z | different / different | funded | Jan 6, 2026; FUNDED | paid |
| INV-2026-1039 | 1ed9b3e7 | O4-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.100Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | 00277102 | O3-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.130Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | feec9e4c | O2-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.168Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | e27dca71 | O1-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.191Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | 7fcaf3b9 | C5-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.218Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | 69b68bee | C4-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.240Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | a0474f77 | C3-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.263Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1039 | 5ead6d9d | C2-01-01 | 2026-01-08 | 2026-12-10 | 2026-12-10T16:41:46.289Z | different / different | funded | Jan 6, 2026; FUNDED | invoiced |
| INV-2026-1041 | 9965fce6 | OD-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.317Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 568d3e2b | OD-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.362Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | b594738e | OD-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.436Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 73e3f194 | O4-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.461Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 8a1d36fe | O4-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.484Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 268d9760 | O4-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.508Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 13635f6d | O3-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.533Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 124d2fcc | O3-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.562Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | d9704a7e | O3-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.589Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 1ce1fad0 | O2-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.611Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 29437edd | O2-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.637Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 95e57001 | O2-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.658Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 5fdd092a | O1-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.676Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | e3d5945c | O1-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.693Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | c18c2c8e | O1-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.712Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | eb4aae92 | C5-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.729Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 69b47b63 | C5-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.748Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 87b2629d | C5-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.767Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | da8a799b | C4-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.785Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | d171b472 | C4-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.803Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 753208c6 | C4-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.823Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | fd6d1fbf | C3-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.843Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | bf3e144f | C3-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.862Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | eebe8d14 | C3-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.883Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 5706d38a | C2-01-08 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.902Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 2726bbd2 | C2-01-07 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.921Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1041 | 26132fb7 | C2-01-06 | 2026-01-18 | 2026-12-10 | 2026-12-10T16:42:57.941Z | different / different | funded | Jan 16, 2026; FUNDED | invoiced |
| INV-2026-1043 | ba656d8f | C5-01-09 | 2026-01-27 | 2026-12-10 | 2026-12-10T16:43:35.700Z | different / different | funded | Jan 25, 2026; FUNDED | invoiced |
| INV-2026-1043 | 56ffd8c4 | C4-01-09 | 2026-01-27 | 2026-12-10 | 2026-12-10T16:43:35.738Z | different / different | funded | Jan 25, 2026; FUNDED | invoiced |
| INV-2026-1043 | 255d0352 | C3-01-09 | 2026-01-27 | 2026-12-10 | 2026-12-10T16:43:35.762Z | different / different | funded | Jan 25, 2026; FUNDED | invoiced |
| INV-2026-1043 | 91230b56 | C2-01-09 | 2026-01-27 | 2026-12-10 | 2026-12-10T16:43:35.786Z | different / different | funded | Jan 25, 2026; FUNDED | invoiced |
| INV-2026-1045 | 94f7e220 | OD-01-09 | 2026-02-01 | 2026-12-10 | 2026-12-10T16:43:46.580Z | different / different | funded | Jan 30, 2026; FUNDED | invoiced |
| INV-2026-1045 | 3fb19f43 | O1-01-09 | 2026-02-01 | 2026-12-10 | 2026-12-10T16:43:46.618Z | different / different | funded | Jan 30, 2026; FUNDED | invoiced |
