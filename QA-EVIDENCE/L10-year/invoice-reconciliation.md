# L10 emulator invoice closeout: through 2026-12-06

**Invoice and A/R inputs are final for the requested cutoff.** The 204-invoice checkpoint and this 16-invoice continuation together cover 1039 distinct loads on 220 new invoices ($2,385,390.50). All 220 are paid in the register. This continuation alone covered 76 distinct loads ($174,015.25) and none had another invoice reference. No production access, backend writes, post-cutoff load changes, deletes, or duplicate payments. No prior invoice was changed. No claim about settlement, IFTA or P&L completion.

**Queue verification:** Before continuation, 116 uninvoiced loads: 76 eligible plus 40 after cutoff. After continuation, all five broker forms were reopened and all 40 remaining delivery dates inspected. Each broker had eight loads dated Dec 20–29, 2026 and zero through Dec 6. Final register: 245 invoices, all PAID, including 25 pre-existing.

**Date and funding distinction:** All 220 new invoices used QA Factor - Lone Star Funding and the exact admin override reason: `QA year test, no paperwork files`. The saved advance date equals invoice date +2 days; the amount is 97.5% rounded to cents. A/R displayed Dec 10, 2026 for every new invoice. 162 were marked PAID / funded by the explicit Funded action; the app then offered no remainder payment, so none was added. On the other 58, a separate ACH remainder was entered and the register shows PAID / submitted; no additional funding action was taken. A/R final payment date is not the funding advance date.

**Evidence:** Dates and statuses were reconciled using the app's Invoice List, paginated Account Receivables view, and local Data Export > Full Backup (JSON). Screenshots under QA-EVIDENCE/L10-year/: invoice-1047-advance-history.jpg, invoice-1047-receivables-paid.jpg, invoice-1163-paid-funded.jpg, invoice-1163-ar-funded-date.jpg, invoice-final-queue.jpg, invoice-final-ar-date.jpg. The full tenant export is not part of the report.

## New weekly invoices (220)

|Invoice|Batch|Broker|Invoice date|Load numbers|Gross|97.5% advance|Entered / saved advance date|Explicit ACH remainder|A/R paid date displayed|Invoice / funding status|
|---|---|---|---|---|---:|---:|---|---:|---|---|
|INV-2026-1047|Checkpoint|Broker B1|2026-01-04|O3-01-02, O1-01-05|$5,737.75|$5,594.31|2026-01-06|$143.44 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1049|Checkpoint|Broker B2|2026-02-08|O4-02-01, O3-02-02, O2-02-03, C4-02-01, C3-02-02, C2-02-03|$15,390.00|$15,005.25|2026-02-10|$384.75 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1051|Checkpoint|Broker B3|2026-02-08|OD-02-01, O4-02-02, O3-02-03, C5-02-01, C4-02-02, C3-02-03|$12,977.50|$12,653.06|2026-02-10|$324.44 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1053|Checkpoint|Broker B4|2026-02-08|OD-02-02, O4-02-03, O1-02-01, C5-02-02, C4-02-03, C1-02-01|$12,384.75|$12,075.13|2026-02-10|$309.62 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1055|Checkpoint|Broker B5|2026-02-08|OD-02-03, O2-02-01, O1-02-02, C5-02-03, C2-02-01, C1-02-02|$13,593.00|$13,253.18|2026-02-10|$339.82 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1057|Checkpoint|Broker B1|2026-01-11|O4-01-03, O4-01-02, O3-01-05, O3-01-04, O3-01-03, O2-01-05, O2-01-04, C4-01-10, C3-01-10, C2-01-02|$20,765.25|$20,246.12|2026-01-13|$519.13 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1059|Checkpoint|Broker B2|2026-02-15|OD-02-05, O1-02-04, C5-02-05, C1-02-04|$9,436.50|$9,200.59|2026-02-17|$235.91 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1061|Checkpoint|Broker B3|2026-02-15|O2-02-04, O1-02-05, C2-02-04, C1-02-05|$10,048.00|$9,796.80|2026-02-17|$251.20 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1063|Checkpoint|Broker B4|2026-02-15|O3-02-04, O2-02-05, C3-02-04, C2-02-05|$10,841.00|$10,569.98|2026-02-17|$271.02 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1065|Checkpoint|Broker B5|2026-02-15|O4-02-04, O3-02-05, C4-02-04, C3-02-05|$8,032.00|$7,831.20|2026-02-17|$200.80 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1067|Checkpoint|Broker B1|2026-01-18|OD-01-05, OD-01-04, OD-01-03, O4-01-05, O2-01-10, O1-01-10, C4-01-02, C3-01-04, C3-01-03, C3-01-02, C2-01-05, C2-01-04, C2-01-03|$27,492.00|$26,804.70|2026-01-20|$687.30 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1069|Checkpoint|Broker B2|2026-02-22|O4-02-06, O3-02-07, C4-02-06, C3-02-07|$8,814.00|$8,593.65|2026-02-24|$220.35 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1071|Checkpoint|Broker B3|2026-02-22|OD-02-06, O4-02-07, C5-02-06, C4-02-07|$9,206.50|$8,976.34|2026-02-24|$230.16 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1073|Checkpoint|Broker B4|2026-02-22|OD-02-07, O1-02-06, C5-02-07, C1-02-06|$10,018.25|$9,767.79|2026-02-24|$250.46 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1075|Checkpoint|Broker B5|2026-02-22|O2-02-06, O1-02-07, C2-02-06, C1-02-07|$10,830.00|$10,559.25|2026-02-24|$270.75 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1077|Checkpoint|Broker B1|2026-01-25|O4-01-10, O3-01-10, O1-01-03, O1-01-02, C5-01-04, C5-01-03, C5-01-02, C4-01-05, C4-01-04, C4-01-03, C3-01-05|$27,071.25|$26,394.47|2026-01-27|$676.78 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1079|Checkpoint|Broker B2|2026-03-01|OD-02-10, O2-02-08, O1-02-09, C5-02-10, C2-02-08, C1-02-09|$13,495.75|$13,158.36|2026-03-03|$337.39 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1081|Checkpoint|Broker B3|2026-03-01|O3-02-08, O2-02-09, O1-02-10, C3-02-08, C2-02-09, C1-02-10|$12,903.00|$12,580.43|2026-03-03|$322.57 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1083|Checkpoint|Broker B4|2026-03-01|O4-02-08, O3-02-09, O2-02-10, C4-02-08, C3-02-09, C2-02-10|$13,692.00|$13,349.70|2026-03-03|$342.30 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1085|Checkpoint|Broker B5|2026-03-01|OD-02-08, O4-02-09, O3-02-10, C5-02-08, C4-02-09, C3-02-10|$14,681.25|$14,314.22|2026-03-03|$367.03 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1087|Checkpoint|Broker B1|2026-02-01|OD-01-10, O2-01-03, O2-01-02, O1-01-04, C5-01-05, C2-01-10|$16,102.25|$15,699.69|2026-02-03|$402.56 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1089|Checkpoint|Broker B2|2026-03-08|O3-03-01, O2-03-02, O1-03-03, C3-03-01, C2-03-02, C1-03-03|$15,033.00|$14,657.18|2026-03-10|$375.82 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1091|Checkpoint|Broker B3|2026-03-08|O4-03-01, O3-03-02, O2-03-03, C4-03-01, C3-03-02, C2-03-03|$14,421.50|$14,060.96|2026-03-10|$360.54 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1093|Checkpoint|Broker B4|2026-03-08|OD-03-01, O4-03-02, O3-03-03, C5-03-01, C4-03-02, C3-03-03|$12,009.00|$11,708.78|2026-03-10|$300.22 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1095|Checkpoint|Broker B5|2026-03-08|OD-03-02, O4-03-03, O1-03-01, C5-03-02, C4-03-03, C1-03-01|$13,217.25|$12,886.82|2026-03-10|$330.43 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1097|Checkpoint|Broker B1|2026-02-08|O3-02-01, O2-02-02, O1-02-03, C3-02-01, C2-02-02, C1-02-03|$14,400.75|$14,040.73|2026-02-10|$360.02 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1099|Checkpoint|Broker B2|2026-03-15|OD-03-04, O4-03-05, C5-03-04, C4-03-05|$9,380.00|$9,145.50|2026-03-17|$234.50 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1101|Checkpoint|Broker B3|2026-03-15|OD-03-05, O1-03-04, C5-03-05, C1-03-04|$9,791.25|$9,546.47|2026-03-17|$244.78 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1103|Checkpoint|Broker B4|2026-03-15|O2-03-04, O1-03-05, C2-03-04, C1-03-05|$10,603.00|$10,337.93|2026-03-17|$265.07 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1105|Checkpoint|Broker B5|2026-03-15|O3-03-04, O2-03-05, C3-03-04, C2-03-05|$7,794.00|$7,599.15|2026-03-17|$194.85 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1107|Checkpoint|Broker B1|2026-02-15|OD-02-04, O4-02-05, C5-02-04, C4-02-05|$8,825.00|$8,604.38|2026-02-17|$220.62 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1109|Checkpoint|Broker B2|2026-03-22|O3-03-06, O2-03-07, C3-03-06, C2-03-07|$8,576.00|$8,361.60|2026-03-24|$214.40 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1111|Checkpoint|Broker B3|2026-03-22|O4-03-06, O3-03-07, C4-03-06, C3-03-07|$9,369.00|$9,134.78|2026-03-24|$234.22 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1113|Checkpoint|Broker B4|2026-03-22|OD-03-06, O4-03-07, C5-03-06, C4-03-07|$9,761.50|$9,517.46|2026-03-24|$244.04 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1115|Checkpoint|Broker B5|2026-03-22|OD-03-07, O1-03-06, C5-03-07, C1-03-06|$10,573.25|$10,308.92|2026-03-24|$264.33 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1117|Checkpoint|Broker B1|2026-02-22|O3-02-06, O2-02-07, C3-02-06, C2-02-07|$8,021.00|$7,820.48|2026-02-24|$200.52 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1119|Checkpoint|Broker B2|2026-03-29|OD-03-09, O4-03-10, O1-03-08, C5-03-09, C4-03-10, C1-03-08|$13,120.00|$12,792.00|2026-03-31|$328.00 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1121|Checkpoint|Broker B3|2026-03-29|OD-03-10, O2-03-08, O1-03-09, C5-03-10, C2-03-08, C1-03-09|$12,327.00|$12,018.83|2026-03-31|$308.17 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1123|Checkpoint|Broker B4|2026-03-29|O3-03-08, O2-03-09, O1-03-10, C3-03-08, C2-03-09, C1-03-10|$13,535.25|$13,196.87|2026-03-31|$338.38 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1125|Checkpoint|Broker B5|2026-03-29|O4-03-08, O3-03-09, O2-03-10, C4-03-08, C3-03-09, C2-03-10|$14,324.25|$13,966.14|2026-03-31|$358.11 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1127|Checkpoint|Broker B1|2026-03-01|OD-02-09, O4-02-10, O1-02-08, C5-02-09, C4-02-10, C1-02-08|$15,889.50|$15,492.26|2026-03-03|$397.24 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1129|Checkpoint|Broker B2|2026-04-05|O2-04-01, O1-04-02, C2-04-01, C1-04-02|$9,985.00|$9,735.38|2026-04-07|$249.62 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1131|Checkpoint|Broker B3|2026-04-05|O3-04-01, O2-04-02, C3-04-01, C2-04-02|$8,977.00|$8,752.58|2026-04-07|$224.42 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1133|Checkpoint|Broker B4|2026-04-05|O4-04-01, O3-04-02, C4-04-01, C3-04-02|$7,969.00|$7,769.78|2026-04-07|$199.22 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1135|Checkpoint|Broker B5|2026-04-05|OD-04-01, O4-04-02, C5-04-01, C4-04-02|$8,762.00|$8,542.95|2026-04-07|$219.05 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1137|Checkpoint|Broker B1|2026-03-08|OD-03-03, O2-03-01, O1-03-02, C5-03-03, C2-03-01, C1-03-02|$14,225.25|$13,869.62|2026-03-10|$355.63 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1139|Checkpoint|Broker B2|2026-04-12|OD-04-03, O4-04-04, C5-04-03, C4-04-04|$9,544.00|$9,305.40|2026-04-14|$238.60 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1141|Checkpoint|Broker B3|2026-04-12|OD-04-04, O1-04-03, C5-04-04, C1-04-03|$9,955.25|$9,706.37|2026-04-14|$248.88 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1143|Checkpoint|Broker B4|2026-04-12|O2-04-03, O1-04-04, C2-04-03, C1-04-04|$10,767.00|$10,497.83|2026-04-14|$269.17 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1145|Checkpoint|Broker B5|2026-04-12|O3-04-03, O2-04-04, C3-04-03, C2-04-04|$7,958.00|$7,759.05|2026-04-14|$198.95 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1147|Checkpoint|Broker B1|2026-03-15|O4-03-04, O3-03-05, C4-03-04, C3-03-05|$8,587.00|$8,372.33|2026-03-17|$214.67 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1149|Checkpoint|Broker B2|2026-04-19|O3-04-05, O2-04-06, C3-04-05, C2-04-06|$8,740.00|$8,521.50|2026-04-21|$218.50 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1151|Checkpoint|Broker B3|2026-04-19|O4-04-05, O3-04-06, C4-04-05, C3-04-06|$9,533.00|$9,294.68|2026-04-21|$238.32 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1153|Checkpoint|Broker B4|2026-04-19|OD-04-05, O4-04-06, C5-04-05, C4-04-06|$9,925.50|$9,677.36|2026-04-21|$248.14 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1155|Checkpoint|Broker B5|2026-04-19|OD-04-06, O1-04-05, C5-04-06, C1-04-05|$10,737.25|$10,468.82|2026-04-21|$268.43 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1157|Checkpoint|Broker B1|2026-03-22|O2-03-06, O1-03-07, C2-03-06, C1-03-07|$7,783.00|$7,588.43|2026-03-24|$194.57 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1159|Checkpoint|Broker B2|2026-04-26|OD-04-08, O4-04-09, O1-04-07, C5-04-08, C4-04-09, C1-04-07|$13,366.00|$13,031.85|2026-04-28|$334.15 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1161|Checkpoint|Broker B3|2026-04-26|OD-04-09, O2-04-07, O1-04-08, C5-04-09, C2-04-07, C1-04-08|$12,573.00|$12,258.68|2026-04-28|$314.32 on 2026-12-10|Dec 10, 2026|paid / submitted|
|INV-2026-1163|Checkpoint|Broker B4|2026-04-26|O3-04-07, O2-04-08, O1-04-09, C3-04-07, C2-04-08, C1-04-09|$13,781.25|$13,436.72|2026-04-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1165|Checkpoint|Broker B5|2026-04-26|O4-04-07, O3-04-08, O2-04-09, C4-04-07, C3-04-08, C2-04-09|$14,570.25|$14,205.99|2026-04-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1167|Checkpoint|Broker B1|2026-03-29|OD-03-08, O4-03-09, O3-03-10, C5-03-08, C4-03-09, C3-03-10|$15,513.75|$15,125.91|2026-03-31|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1169|Checkpoint|Broker B2|2026-05-03|O1-05-01, C1-05-01, O3-04-10, C3-04-10|$10,422.00|$10,161.45|2026-05-05|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1171|Checkpoint|Broker B3|2026-05-03|O2-05-01, C2-05-01, O4-04-10, C4-04-10|$9,213.75|$8,983.41|2026-05-05|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1173|Checkpoint|Broker B4|2026-05-03|O3-05-01, C3-05-01, OD-04-10, C5-04-10|$8,005.50|$7,805.36|2026-05-05|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1175|Checkpoint|Broker B5|2026-05-03|O4-05-01, C4-05-01, O1-04-10, C1-04-10|$9,017.50|$8,792.06|2026-05-05|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1177|Checkpoint|Broker B1|2026-04-05|OD-04-02, O1-04-01, C5-04-02, C1-04-01|$9,573.75|$9,334.41|2026-04-07|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1179|Checkpoint|Broker B2|2026-05-10|OD-05-02, O4-05-03, C5-05-02, C4-05-03|$9,708.00|$9,465.30|2026-05-12|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1181|Checkpoint|Broker B3|2026-05-10|OD-05-03, O1-05-02, C5-05-03, C1-05-02|$10,119.25|$9,866.27|2026-05-12|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1183|Checkpoint|Broker B4|2026-05-10|O2-05-02, O1-05-03, C2-05-02, C1-05-03|$9,130.00|$8,901.75|2026-05-12|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1185|Checkpoint|Broker B5|2026-05-10|O3-05-02, O2-05-03, C3-05-02, C2-05-03|$8,122.00|$7,918.95|2026-05-12|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1187|Checkpoint|Broker B1|2026-04-12|O4-04-03, O3-04-04, C4-04-03, C3-04-04|$8,751.00|$8,532.23|2026-04-14|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1189|Checkpoint|Broker B2|2026-05-17|O3-05-04, O2-05-05, O1-05-06, C3-05-04, C2-05-05, C1-05-06|$13,054.50|$12,728.14|2026-05-19|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1191|Checkpoint|Broker B3|2026-05-17|O4-05-04, O3-05-05, O2-05-06, C4-05-04, C3-05-05, C2-05-06|$14,244.00|$13,887.90|2026-05-19|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1193|Checkpoint|Broker B4|2026-05-17|OD-05-04, O4-05-05, O3-05-06, C5-05-04, C4-05-05, C3-05-06|$15,033.00|$14,657.18|2026-05-19|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1195|Checkpoint|Broker B5|2026-05-17|OD-05-05, O4-05-06, O1-05-04, C5-05-05, C4-05-06, C1-05-04|$14,240.00|$13,884.00|2026-05-19|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1197|Checkpoint|Broker B1|2026-04-19|O2-04-05, O1-04-06, C1-04-06|$5,405.00|$5,269.88|2026-04-21|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1199|Checkpoint|Broker B2|2026-05-24|OD-05-07, O4-05-08, C5-05-07, C4-05-08|$7,660.50|$7,468.99|2026-05-26|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1201|Checkpoint|Broker B3|2026-05-24|OD-05-08, O1-05-07, C5-05-08, C1-05-07|$8,272.00|$8,065.20|2026-05-26|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1203|Checkpoint|Broker B4|2026-05-24|O2-05-07, O1-05-08, C2-05-07, C1-05-08|$9,284.00|$9,051.90|2026-05-26|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1205|Checkpoint|Broker B5|2026-05-24|O3-05-07, O2-05-08, C3-05-07, C2-05-08|$9,676.50|$9,434.59|2026-05-26|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1207|Checkpoint|Broker B1|2026-04-26|OD-04-07, O4-04-08, O3-04-09, C5-04-07, C4-04-08, C3-04-09|$15,759.75|$15,365.76|2026-04-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1209|Checkpoint|Broker B2|2026-05-31|O3-05-09, O2-05-10, C3-05-09, C2-05-10|$10,458.50|$10,197.04|2026-06-02|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1211|Checkpoint|Broker B3|2026-05-31|O4-05-09, O3-05-10, C4-05-09, C3-05-10|$7,649.50|$7,458.26|2026-06-02|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1213|Checkpoint|Broker B4|2026-05-31|OD-05-09, O4-05-10, C5-05-09, C4-05-10|$8,042.00|$7,840.95|2026-06-02|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1215|Checkpoint|Broker B5|2026-05-31|OD-05-10, O1-05-09, C5-05-10, C1-05-09|$9,054.00|$8,827.65|2026-06-02|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1217|Checkpoint|Broker B1|2026-05-03|OD-05-01, C5-05-01, O2-04-10, C2-04-10|$9,610.25|$9,369.99|2026-05-05|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1219|Checkpoint|Broker B2|2026-06-07|OD-06-01, O4-06-02, C5-06-01, C4-06-02|$9,872.00|$9,625.20|2026-06-09|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1221|Checkpoint|Broker B3|2026-06-07|OD-06-02, O1-06-01, C5-06-02, C1-06-01|$10,283.25|$10,026.17|2026-06-09|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1223|Checkpoint|Broker B4|2026-06-07|O2-06-01, O1-06-02, C2-06-01, C1-06-02|$9,294.00|$9,061.65|2026-06-09|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1225|Checkpoint|Broker B5|2026-06-07|O3-06-01, O2-06-02, C3-06-01, C2-06-02|$8,286.00|$8,078.85|2026-06-09|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1227|Checkpoint|Broker B1|2026-05-10|O4-05-02, O3-05-03, C4-05-02, C3-05-03|$8,915.00|$8,692.13|2026-05-12|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1229|Checkpoint|Broker B2|2026-06-14|O3-06-03, O2-06-04, O1-06-05, C3-06-03, C2-06-04, C1-06-05|$13,300.50|$12,967.99|2026-06-16|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1231|Checkpoint|Broker B3|2026-06-14|O4-06-03, O3-06-04, O2-06-05, C4-06-03, C3-06-04, C2-06-05|$14,490.00|$14,127.75|2026-06-16|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1233|Checkpoint|Broker B4|2026-06-14|OD-06-03, O4-06-04, O3-06-05, C5-06-03, C4-06-04, C3-06-05|$15,279.00|$14,897.03|2026-06-16|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1235|Checkpoint|Broker B5|2026-06-14|OD-06-04, O4-06-05, O1-06-03, C5-06-04, C4-06-05, C1-06-03|$14,486.00|$14,123.85|2026-06-16|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1237|Checkpoint|Broker B1|2026-05-17|OD-05-06, O2-05-04, O1-05-05, C5-05-06, C2-05-04, C1-05-05|$11,846.25|$11,550.09|2026-05-19|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1239|Checkpoint|Broker B2|2026-06-21|OD-06-06, O4-06-07, C5-06-06, C4-06-07|$7,824.50|$7,628.89|2026-06-23|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1241|Checkpoint|Broker B3|2026-06-21|OD-06-07, O1-06-06, C5-06-07, C1-06-06|$8,436.00|$8,225.10|2026-06-23|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1243|Checkpoint|Broker B4|2026-06-21|O2-06-06, O1-06-07, C2-06-06, C1-06-07|$9,448.00|$9,211.80|2026-06-23|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1245|Checkpoint|Broker B5|2026-06-21|O3-06-06, O2-06-07, C3-06-06, C2-06-07|$10,040.75|$9,789.73|2026-06-23|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1247|Checkpoint|Broker B1|2026-05-24|O4-05-07, O3-05-08, C4-05-07, C3-05-08|$10,469.50|$10,207.76|2026-05-26|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1249|Checkpoint|Broker B2|2026-06-28|O3-06-08, O2-06-09, C3-06-08, C2-06-09|$10,622.50|$10,356.94|2026-06-30|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1251|Checkpoint|Broker B3|2026-06-28|O4-06-08, O3-06-09, C4-06-08, C3-06-09|$7,813.50|$7,618.16|2026-06-30|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1253|Checkpoint|Broker B4|2026-06-28|OD-06-08, O4-06-09, C5-06-08, C4-06-09|$8,206.00|$8,000.85|2026-06-30|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1255|Checkpoint|Broker B5|2026-06-28|OD-06-09, O1-06-08, C5-06-09, C1-06-08|$9,218.00|$8,987.55|2026-06-30|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1257|Checkpoint|Broker B1|2026-05-31|O2-05-09, O1-05-10, C2-05-09, C1-05-10|$9,665.50|$9,423.86|2026-06-02|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1259|Checkpoint|Broker B2|2026-07-05|O4-07-01, O3-07-02, C4-07-01, C3-07-02, O1-06-10, C1-06-10|$14,643.75|$14,277.66|2026-07-07|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1261|Checkpoint|Broker B3|2026-07-05|OD-07-01, O4-07-02, C5-07-01, C4-07-02, O2-06-10, C2-06-10|$15,833.25|$15,437.42|2026-07-07|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1263|Checkpoint|Broker B4|2026-07-05|OD-07-02, O1-07-01, C5-07-02, C1-07-01, O3-06-10, C3-06-10|$13,039.00|$12,713.03|2026-07-07|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1265|Checkpoint|Broker B5|2026-07-05|O2-07-01, O1-07-02, C2-07-01, C1-07-02, O4-06-10, C4-06-10|$12,246.00|$11,939.85|2026-07-07|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1267|Checkpoint|Broker B1|2026-06-07|O4-06-01, O3-06-02, C4-06-01, C3-06-02|$9,079.00|$8,852.03|2026-06-09|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1269|Checkpoint|Broker B2|2026-07-12|O2-07-03, O1-07-04, C2-07-03, C1-07-04|$8,830.00|$8,609.25|2026-07-14|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1271|Checkpoint|Broker B3|2026-07-12|O3-07-03, O2-07-04, C3-07-03, C2-07-04|$9,623.00|$9,382.43|2026-07-14|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1273|Checkpoint|Broker B4|2026-07-12|O4-07-03, O3-07-04, C4-07-03, C3-07-04|$10,215.75|$9,960.36|2026-07-14|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1275|Checkpoint|Broker B5|2026-07-12|OD-07-03, O4-07-04, C5-07-03, C4-07-04|$9,007.50|$8,782.31|2026-07-14|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1277|Checkpoint|Broker B1|2026-06-14|OD-06-05, O2-06-03, O1-06-04, C5-06-05, C2-06-03, C1-06-04|$12,092.25|$11,789.94|2026-06-16|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1279|Checkpoint|Broker B2|2026-07-19|OD-07-05, O4-07-06, C5-07-05, C4-07-06|$7,988.50|$7,788.79|2026-07-21|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1281|Checkpoint|Broker B3|2026-07-19|OD-07-06, O1-07-05, C5-07-06, C1-07-05|$8,800.25|$8,580.24|2026-07-21|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1283|Checkpoint|Broker B4|2026-07-19|O2-07-05, O1-07-06, C2-07-05, C1-07-06|$9,612.00|$9,371.70|2026-07-21|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1285|Checkpoint|Broker B5|2026-07-19|O3-07-05, O2-07-06, C3-07-05, C2-07-06|$10,204.75|$9,949.63|2026-07-21|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1287|Checkpoint|Broker B1|2026-06-21|O4-06-06, O3-06-07, C4-06-06, C3-06-07|$10,633.50|$10,367.66|2026-06-23|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1289|Checkpoint|Broker B2|2026-07-26|O3-07-07, O2-07-08, O1-07-09, C3-07-07, C2-07-08, C1-07-09|$14,077.25|$13,725.32|2026-07-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1291|Checkpoint|Broker B3|2026-07-26|O4-07-07, O3-07-08, O2-07-09, C4-07-07, C3-07-08, C2-07-09|$11,664.75|$11,373.13|2026-07-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1293|Checkpoint|Broker B4|2026-07-26|OD-07-07, O4-07-08, O3-07-09, C5-07-07, C4-07-08, C3-07-09|$12,453.75|$12,142.41|2026-07-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1295|Checkpoint|Broker B5|2026-07-26|OD-07-08, O4-07-09, O1-07-07, C5-07-08, C4-07-09, C1-07-07|$13,662.00|$13,320.45|2026-07-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1297|Checkpoint|Broker B1|2026-06-28|O2-06-08, O1-06-09, C2-06-08, C1-06-09|$9,829.50|$9,583.76|2026-06-30|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1299|Checkpoint|Broker B2|2026-08-02|O3-08-01, C3-08-01, OD-07-10, C5-07-10|$9,670.50|$9,428.74|2026-08-04|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1301|Checkpoint|Broker B3|2026-08-02|O4-08-01, C4-08-01, O1-07-10, C1-07-10|$10,482.25|$10,220.19|2026-08-04|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1303|Checkpoint|Broker B4|2026-08-02|OD-08-01, C5-08-01, O2-07-10, C2-07-10|$9,274.00|$9,042.15|2026-08-04|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1305|Checkpoint|Broker B5|2026-08-02|O1-08-01, C1-08-01, O3-07-10, C3-07-10|$8,084.50|$7,882.39|2026-08-04|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1307|Checkpoint|Broker B1|2026-07-05|O3-07-01, O2-07-02, C3-07-01, C2-07-02, OD-06-10, C5-06-10|$13,435.50|$13,099.61|2026-07-07|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1309|Checkpoint|Broker B2|2026-08-09|O2-08-02, O1-08-03, C2-08-02, C1-08-03|$8,994.00|$8,769.15|2026-08-11|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1311|Checkpoint|Broker B3|2026-08-09|O3-08-02, O2-08-03, C3-08-02, C2-08-03|$9,787.00|$9,542.33|2026-08-11|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1313|Checkpoint|Broker B4|2026-08-09|O4-08-02, O3-08-03, C4-08-02, C3-08-03|$10,580.00|$10,315.50|2026-08-11|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1315|Checkpoint|Broker B5|2026-08-09|OD-08-02, O4-08-03, C5-08-02, C4-08-03|$9,171.50|$8,942.21|2026-08-11|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1317|Checkpoint|Broker B1|2026-07-12|OD-07-04, O1-07-03, C5-07-04, C1-07-03|$8,018.25|$7,817.79|2026-07-14|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1319|Checkpoint|Broker B2|2026-08-16|OD-08-04, O4-08-05, C5-08-04, C4-08-05|$8,152.50|$7,948.69|2026-08-18|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1321|Checkpoint|Broker B3|2026-08-16|OD-08-05, O1-08-04, C5-08-05, C1-08-04|$8,964.25|$8,740.14|2026-08-18|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1323|Checkpoint|Broker B4|2026-08-16|O2-08-04, O1-08-05, C2-08-04, C1-08-05|$9,776.00|$9,531.60|2026-08-18|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1325|Checkpoint|Broker B5|2026-08-16|O2-08-05, C3-08-04, C2-08-05|$8,181.25|$7,976.72|2026-08-18|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1327|Checkpoint|Broker B1|2026-07-19|O4-07-05, O3-07-06, C4-07-05, C3-07-06|$8,996.50|$8,771.59|2026-07-21|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1329|Checkpoint|Broker B2|2026-08-23|O3-08-06, O2-08-07, O1-08-08, C3-08-06, C2-08-07, C1-08-08|$14,323.25|$13,965.17|2026-08-25|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1331|Checkpoint|Broker B3|2026-08-23|O4-08-06, O3-08-07, O2-08-08, C4-08-06, C3-08-07, C2-08-08|$11,910.75|$11,612.98|2026-08-25|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1333|Checkpoint|Broker B4|2026-08-23|OD-08-06, O4-08-07, O3-08-08, C5-08-06, C4-08-07, C3-08-08|$12,900.00|$12,577.50|2026-08-25|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1335|Checkpoint|Broker B5|2026-08-23|OD-08-07, O4-08-08, O1-08-06, C5-08-07, C4-08-08, C1-08-06|$13,908.00|$13,560.30|2026-08-25|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1337|Checkpoint|Broker B1|2026-07-26|OD-07-09, O2-07-07, O1-07-08, C5-07-09, C2-07-07, C1-07-08|$14,670.00|$14,303.25|2026-07-28|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1339|Checkpoint|Broker B2|2026-08-30|OD-08-09, O4-08-10, C5-08-09, C4-08-10|$9,707.00|$9,464.33|2026-09-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1341|Checkpoint|Broker B3|2026-08-30|OD-08-10, O1-08-09, C5-08-10, C1-08-09|$10,518.75|$10,255.78|2026-09-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1343|Checkpoint|Broker B4|2026-08-30|O2-08-09, O1-08-10, C2-08-09, C1-08-10|$7,728.50|$7,535.29|2026-09-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1345|Checkpoint|Broker B5|2026-08-30|O3-08-09, O2-08-10, C3-08-09, C2-08-10|$8,321.25|$8,113.22|2026-09-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1347|Checkpoint|Broker B1|2026-08-02|O2-08-01, C2-08-01, O4-07-10, C4-07-10|$8,877.50|$8,655.56|2026-08-04|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1349|Checkpoint|Broker B2|2026-09-06|O2-09-01, O1-09-02, C2-09-01, C1-09-02|$9,158.00|$8,929.05|2026-09-08|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1351|Checkpoint|Broker B3|2026-09-06|O3-09-01, O2-09-02, C3-09-01, C2-09-02|$9,951.00|$9,702.23|2026-09-08|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1353|Checkpoint|Broker B4|2026-09-06|O4-09-01, O3-09-02, C4-09-01, C3-09-02|$10,744.00|$10,475.40|2026-09-08|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1355|Checkpoint|Broker B5|2026-09-06|OD-09-01, O4-09-02, C5-09-01, C4-09-02|$7,534.50|$7,346.14|2026-09-08|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1357|Checkpoint|Broker B1|2026-08-09|OD-08-03, O1-08-02, C5-08-03, C1-08-02|$8,182.25|$7,977.69|2026-08-11|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1359|Checkpoint|Broker B2|2026-09-13|OD-09-03, O4-09-04, C5-09-03, C4-09-04|$8,316.50|$8,108.59|2026-09-15|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1361|Checkpoint|Broker B3|2026-09-13|OD-09-04, O1-09-03, C5-09-04, C1-09-03|$9,128.25|$8,900.04|2026-09-15|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1363|Checkpoint|Broker B4|2026-09-13|O2-09-03, O1-09-04, C2-09-03, C1-09-04|$9,940.00|$9,691.50|2026-09-15|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1365|Checkpoint|Broker B5|2026-09-13|O3-09-03, O2-09-04, C3-09-03, C2-09-04|$10,532.75|$10,269.43|2026-09-15|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1367|Checkpoint|Broker B1|2026-08-16|O4-08-04, O3-08-05, C4-08-04, C3-08-05|$9,160.50|$8,931.49|2026-08-18|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1369|Checkpoint|Broker B2|2026-09-20|O3-09-05, O2-09-06, O1-09-07, C3-09-05, C2-09-06, C1-09-07|$12,768.25|$12,449.04|2026-09-22|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1371|Checkpoint|Broker B3|2026-09-20|O4-09-05, O3-09-06, O2-09-07, C4-09-05, C3-09-06, C2-09-07|$12,156.75|$11,852.83|2026-09-22|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1373|Checkpoint|Broker B4|2026-09-20|OD-09-05, O4-09-06, O3-09-07, C5-09-05, C4-09-06, C3-09-07|$13,146.00|$12,817.35|2026-09-22|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1375|Checkpoint|Broker B5|2026-09-20|OD-09-06, O4-09-07, O1-09-05, C5-09-06, C4-09-07, C1-09-05|$14,154.00|$13,800.15|2026-09-22|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1377|Checkpoint|Broker B1|2026-08-23|OD-08-08, O2-08-06, O1-08-07, C5-08-08, C2-08-06, C1-08-07|$15,116.25|$14,738.34|2026-08-25|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1379|Checkpoint|Broker B2|2026-09-27|OD-09-08, O4-09-09, C5-09-08, C4-09-09|$9,871.00|$9,624.23|2026-09-29|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1381|Checkpoint|Broker B3|2026-09-27|OD-09-09, O1-09-08, C5-09-09, C1-09-08|$8,881.75|$8,659.71|2026-09-29|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1383|Checkpoint|Broker B4|2026-09-27|O2-09-08, O1-09-09, C2-09-08, C1-09-09|$7,892.50|$7,695.19|2026-09-29|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1385|Checkpoint|Broker B5|2026-09-27|O3-09-08, O2-09-09, C3-09-08, C2-09-09|$8,485.25|$8,273.12|2026-09-29|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1387|Checkpoint|Broker B1|2026-08-30|O4-08-09, O3-08-10, C4-08-09, C3-08-10|$8,914.00|$8,691.15|2026-09-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1389|Checkpoint|Broker B2|2026-10-04|O1-10-01, C1-10-01, O3-09-10, C3-09-10|$9,194.50|$8,964.64|2026-10-06|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1391|Checkpoint|Broker B3|2026-10-04|O2-10-01, C2-10-01, O4-09-10, C4-09-10|$9,987.50|$9,737.81|2026-10-06|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1393|Checkpoint|Broker B4|2026-10-04|O3-10-01, C3-10-01, OD-09-10, C5-09-10|$10,780.50|$10,510.99|2026-10-06|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1395|Checkpoint|Broker B5|2026-10-04|O4-10-01, C4-10-01, O1-09-10, C1-09-10|$7,790.00|$7,595.25|2026-10-06|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1397|Checkpoint|Broker B1|2026-09-06|OD-09-02, O1-09-01, C5-09-02, C1-09-01|$8,346.25|$8,137.59|2026-09-08|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1399|Checkpoint|Broker B2|2026-10-11|OD-10-02, O4-10-03, O3-10-04, C5-10-02, C4-10-03, C3-10-04|$12,419.25|$12,108.77|2026-10-13|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1401|Checkpoint|Broker B3|2026-10-11|OD-10-03, O4-10-04, O1-10-02, C5-10-03, C4-10-04, C1-10-02|$13,627.50|$13,286.81|2026-10-13|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1403|Checkpoint|Broker B4|2026-10-11|OD-10-04, O2-10-02, O1-10-03, C5-10-04, C2-10-02, C1-10-03|$14,635.50|$14,269.61|2026-10-13|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1405|Checkpoint|Broker B5|2026-10-11|O3-10-02, O2-10-03, O1-10-04, C3-10-02, C2-10-03, C1-10-04|$16,044.00|$15,642.90|2026-10-13|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1407|Checkpoint|Broker B1|2026-09-13|O4-09-03, O3-09-04, C4-09-03, C3-09-04|$7,523.50|$7,335.41|2026-09-15|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1409|Checkpoint|Broker B2|2026-10-18|O2-10-05, O1-10-06, C2-10-05, C1-10-06|$9,075.50|$8,848.61|2026-10-20|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1411|Checkpoint|Broker B3|2026-10-18|O3-10-05, O2-10-06, C3-10-05, C2-10-06|$8,067.50|$7,865.81|2026-10-20|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1413|Checkpoint|Broker B4|2026-10-18|O4-10-05, O3-10-06, C4-10-05, C3-10-06|$8,860.50|$8,638.99|2026-10-20|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1415|Checkpoint|Broker B5|2026-10-18|OD-10-05, O4-10-06, C5-10-05, C4-10-06|$9,253.00|$9,021.68|2026-10-20|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1417|Checkpoint|Broker B1|2026-09-20|OD-09-07, O2-09-05, O1-09-06, C5-09-07, C2-09-05, C1-09-06|$15,362.25|$14,978.19|2026-09-22|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1419|Checkpoint|Broker B2|2026-10-25|OD-10-07, O4-10-08, C5-10-07, C4-10-08|$10,035.00|$9,784.13|2026-10-27|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1421|Checkpoint|Broker B3|2026-10-25|OD-10-08, O1-10-07, C5-10-08, C1-10-07|$9,045.75|$8,819.61|2026-10-27|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1423|Checkpoint|Broker B4|2026-10-25|O2-10-07, O1-10-08, C2-10-07, C1-10-08|$8,056.50|$7,855.09|2026-10-27|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1425|Checkpoint|Broker B5|2026-10-25|O3-10-07, O2-10-08, C3-10-07, C2-10-08|$8,849.50|$8,628.26|2026-10-27|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1427|Checkpoint|Broker B1|2026-09-27|O4-09-08, O3-09-09, C4-09-08, C3-09-09|$9,078.00|$8,851.05|2026-09-29|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1429|Checkpoint|Broker B2|2026-11-01|O3-10-09, O2-10-10, C3-10-09, C2-10-10|$9,231.00|$9,000.23|2026-11-03|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1431|Checkpoint|Broker B3|2026-11-01|O4-10-09, O3-10-10, C4-10-09, C3-10-10|$10,024.00|$9,773.40|2026-11-03|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1433|Checkpoint|Broker B4|2026-11-01|OD-10-09, O4-10-10, C5-10-09, C4-10-10|$10,817.00|$10,546.58|2026-11-03|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1435|Checkpoint|Broker B5|2026-11-01|OD-10-10, O1-10-09, C5-10-10, C1-10-09|$8,026.75|$7,826.08|2026-11-03|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1437|Checkpoint|Broker B1|2026-10-04|OD-10-01, C5-10-01, O2-09-10, C2-09-10|$8,382.75|$8,173.18|2026-10-06|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1439|Checkpoint|Broker B2|2026-11-08|OD-11-01, O4-11-02, O3-11-03, C5-11-01, C4-11-02, C3-11-03|$12,665.25|$12,348.62|2026-11-10|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1441|Checkpoint|Broker B3|2026-11-08|OD-11-02, O4-11-03, O1-11-01, C4-11-03, C1-11-01|$12,060.00|$11,758.50|2026-11-10|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1443|Checkpoint|Broker B4|2026-11-08|OD-11-03, O2-11-01, O1-11-02, C5-11-03, C2-11-01, C1-11-02|$14,881.50|$14,509.46|2026-11-10|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1445|Checkpoint|Broker B5|2026-11-08|O3-11-01, O2-11-02, O1-11-03, C3-11-01, C2-11-02, C1-11-03|$14,489.00|$14,126.78|2026-11-10|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1447|Checkpoint|Broker B1|2026-10-11|O4-10-02, O3-10-03, O2-10-04, C4-10-02, C3-10-03, C2-10-04|$13,030.75|$12,704.98|2026-10-13|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1449|Checkpoint|Broker B2|2026-11-15|O2-11-04, O1-11-05, C2-11-04, C1-11-05|$7,438.50|$7,252.54|2026-11-17|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1451|Checkpoint|Broker B3|2026-11-15|O3-11-04, O2-11-05, C3-11-04, C2-11-05|$8,231.50|$8,025.71|2026-11-17|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1453|Checkpoint|Broker B4|2026-11-15|O4-11-04, O3-11-05, C4-11-04, C3-11-05|$9,024.50|$8,798.89|2026-11-17|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1465|Continuation|Broker B1|2026-10-18|OD-10-06, O1-10-05, C5-10-06, C1-10-05|$10,265.00|$10,008.38|2026-10-20|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1467|Continuation|Broker B1|2026-10-25|O4-10-07, O3-10-08, C4-10-07, C3-10-08|$9,242.00|$9,010.95|2026-10-27|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1469|Continuation|Broker B1|2026-11-01|O2-10-09, O1-10-10, C2-10-09, C1-10-10|$8,638.25|$8,422.29|2026-11-03|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1471|Continuation|Broker B1|2026-11-08|O4-11-01, O3-11-02, O2-11-03, C4-11-01, C3-11-02, C2-11-03|$11,676.00|$11,384.10|2026-11-10|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1473|Continuation|Broker B1|2026-11-15|OD-11-05, O1-11-04, C5-11-05, C1-11-04|$10,429.00|$10,168.28|2026-11-17|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1475|Continuation|Broker B5|2026-11-15|OD-11-04, O4-11-05, C5-11-04, C4-11-05|$9,417.00|$9,181.58|2026-11-17|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1477|Continuation|Broker B1|2026-11-22|O4-11-06, O3-11-07, C4-11-06, C3-11-07|$9,406.00|$9,170.85|2026-11-24|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1479|Continuation|Broker B2|2026-11-22|OD-11-06, O4-11-07, C5-11-06, C4-11-07|$10,199.00|$9,944.03|2026-11-24|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1481|Continuation|Broker B3|2026-11-22|OD-11-07, O1-11-06, C5-11-07, C1-11-06|$9,209.75|$8,979.51|2026-11-24|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1483|Continuation|Broker B4|2026-11-22|O2-11-06, O1-11-07, C2-11-06, C1-11-07|$8,220.50|$8,014.99|2026-11-24|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1485|Continuation|Broker B5|2026-11-22|O3-11-06, O2-11-07, C3-11-06, C2-11-07|$9,013.50|$8,788.16|2026-11-24|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1487|Continuation|Broker B1|2026-11-29|OD-11-10, O2-11-08, O1-11-09, C5-11-10, C2-11-08, C1-11-09|$13,183.50|$12,853.91|2026-12-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1489|Continuation|Broker B2|2026-11-29|O3-11-08, O2-11-09, O1-11-10, C3-11-08, C2-11-09, C1-11-10|$13,791.00|$13,446.23|2026-12-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1491|Continuation|Broker B3|2026-11-29|O4-11-08, O3-11-09, O2-11-10, C4-11-08, C3-11-09, C2-11-10|$14,980.50|$14,605.99|2026-12-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1493|Continuation|Broker B4|2026-11-29|OD-11-08, O4-11-09, O3-11-10, C5-11-08, C4-11-09, C3-11-10|$14,369.00|$14,009.78|2026-12-01|None (paid by factor)|Dec 10, 2026|paid / funded|
|INV-2026-1495|Continuation|Broker B5|2026-11-29|OD-11-09, O4-11-10, O1-11-08, C5-11-09, C4-11-10, C1-11-08|$11,975.25|$11,675.87|2026-12-01|None (paid by factor)|Dec 10, 2026|paid / funded|

## Original 25 invoices (read-only reconciliation)

Original entry actions were not observed in this run; dates below are saved records, not inferred keystrokes. 14 original invoices have invoice dates after Dec 6 and are shown for reconciliation only. Ten have individually dated Factoring payments; ten have only dated ACH entries; five have a funded date but no individual payment entries, so an originally entered advance date cannot be established.

|Invoice|Broker/customer|Invoice date|Gross|Saved payment entries: method, date, amount|Saved funded date|A/R paid date displayed|
|---|---|---|---:|---|---|---|
|INV-2026-1001|Broker B1|2026-12-08|$1,811.00|ACH 2026-12-08 $40.00; ACH 2026-12-08 $60.00; ACH 2026-12-08 $1,711.00|Not recorded|Dec 8, 2026|
|INV-2026-1007|Broker B1|2026-01-10|$1,885.25|No dated payment entry|2026-12-08|Dec 8, 2026|
|INV-2026-1008|Broker B1|2026-12-08|$2,033.75|ACH 2026-01-15 $40.00; ACH 2026-01-20 $60.00; ACH 2026-01-31 $1,933.75|Not recorded|Jan 31, 2026|
|INV-2026-1009|Broker B1|2026-12-08|$2,150.00|No dated payment entry|2026-12-08|Dec 8, 2026|
|INV-2026-1010|Broker B1|2026-12-08|$2,250.00|No dated payment entry|2026-12-08|Dec 8, 2026|
|INV-2026-1011|Broker B1|2026-12-08|$2,550.00|No dated payment entry|2026-12-08|Dec 8, 2026|
|INV-2026-1012|Broker B1|2026-12-08|$2,350.00|No dated payment entry|2026-12-08|Dec 8, 2026|
|INV-2026-1013|Broker B1|2026-12-08|$1,959.50|ACH 2026-12-08 $1,959.50|Not recorded|Dec 8, 2026|
|INV-2026-1014|Broker B1|2026-12-08|$2,405.00|ACH 2026-12-08 $2,405.00|Not recorded|Dec 8, 2026|
|INV-2026-1015|Customer 1|2026-12-08|$2,150.00|ACH 2026-12-08 $2,150.00|Not recorded|Dec 8, 2026|
|INV-2026-1017|Broker B1|2026-12-09|$5,506.50|ACH 2026-12-09 $5,506.50|Not recorded|Dec 9, 2026|
|INV-2026-1019|Broker B2|2026-12-09|$3,901.75|ACH 2026-12-09 $3,901.75|Not recorded|Dec 9, 2026|
|INV-2026-1021|Broker B3|2026-12-09|$4,298.25|ACH 2026-12-09 $4,298.25|Not recorded|Dec 9, 2026|
|INV-2026-1023|Broker B4|2026-12-09|$4,694.75|ACH 2026-12-09 $4,694.75|Not recorded|Dec 9, 2026|
|INV-2026-1025|Broker B5|2026-12-09|$4,891.00|ACH 2026-12-09 $4,891.00|Not recorded|Dec 9, 2026|
|INV-2026-1027|Broker B1|2026-12-05|$5,364.50|Factoring 2026-12-07 $5,230.39|2026-12-10|Dec 10, 2026|
|INV-2026-1029|Broker B1|2026-01-11|$5,625.75|Factoring 2026-01-13 $5,485.11|2026-12-10|Dec 10, 2026|
|INV-2026-1031|Broker B2|2026-12-05|$8,406.50|Factoring 2026-12-07 $8,196.34|2026-12-10|Dec 10, 2026|
|INV-2026-1033|Broker B3|2026-12-05|$9,199.50|Factoring 2026-12-07 $8,969.51|2026-12-10|Dec 10, 2026|
|INV-2026-1035|Broker B4|2026-12-05|$7,958.50|Factoring 2026-12-07 $7,759.54|2026-12-10|Dec 10, 2026|
|INV-2026-1037|Broker B5|2026-12-05|$8,572.00|Factoring 2026-12-07 $8,357.70|2026-12-10|Dec 10, 2026|
|INV-2026-1039|Customer 1|2026-01-06|$19,350.00|Factoring 2026-01-08 $18,866.25|2026-12-10|Dec 10, 2026|
|INV-2026-1041|Customer 1|2026-01-16|$64,350.00|Factoring 2026-01-18 $62,741.25|2026-12-10|Dec 10, 2026|
|INV-2026-1043|Customer 1|2026-01-25|$8,600.00|Factoring 2026-01-27 $8,385.00|2026-12-10|Dec 10, 2026|
|INV-2026-1045|Customer 1|2026-01-30|$4,300.00|Factoring 2026-02-01 $4,192.50|2026-12-10|Dec 10, 2026|
