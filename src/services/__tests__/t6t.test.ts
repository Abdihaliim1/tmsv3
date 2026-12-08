import { describe, it, expect } from 'vitest';
import { calculateOutstandingBalance, calculateARAgingBuckets } from '../paymentService';

const loads: any[] = [
  { id:'a', rate:3000, grandTotal:3000, factoringStatus:'funded', actualReceived:2925 },
  { id:'b', rate:2000, grandTotal:2000, factoringStatus:'submitted' },
];
const inv: any = { id:'i1', amount:5000, isFactored:true, status:'partial', fundingStatus:'approved', paidAmount:2925, loadIds:['a','b'], dueDate:'2099-01-01' };

describe('T6t factored invoice balance', () => {
  it('partly funded: balance is the gross of unfunded loads, fees not owed', () => {
    expect(calculateOutstandingBalance(inv, loads)).toBe(2000);
    expect(calculateARAgingBuckets([inv], new Date(2026, 11, 8), loads).current).toBe(2000);
  });
  it('without loads or not factored keeps old math', () => {
    expect(calculateOutstandingBalance(inv)).toBe(2075);
    expect(calculateOutstandingBalance({ ...inv, isFactored:false }, loads)).toBe(2075);
  });
});
import { calculateInvoiceListStats } from '../invoiceListStats';
describe('T6t invoice list stats for partly funded factored invoice', () => {
  it('partial outstanding is unfunded gross', () => {
    expect(calculateInvoiceListStats([inv], new Date(2026, 11, 8), loads).partial).toBe(2000);
  });
});
import { calculateAccruedDriverPay } from '../businessLogic';
describe('T6t P&L accrued driver pay', () => {
  const pm: any = { id:'d1', firstName:'A', lastName:'B', type:'Company', payment:{ type:'per_mile', perMileRate:0.5 } };
  const flat: any = { id:'d2', firstName:'C', lastName:'D', type:'Company', payment:{ type:'flat_rate', flatRate:300 } };
  const pct: any = { id:'d3', firstName:'E', lastName:'F', type:'Company', payment:{ type:'percentage', percentage:30 } };
  it('unsettled per-mile and flat loads include detention and layover at 100%', () => {
    const l1: any = { id:'l1', driverId:'d1', status:'delivered', miles:400, rate:1000, detentionAmount:50 };
    const l2: any = { id:'l2', driverId:'d2', status:'delivered', miles:100, rate:800, layoverAmount:75 };
    expect(calculateAccruedDriverPay([l1], [], [pm]).total).toBe(250);
    expect(calculateAccruedDriverPay([l2], [], [flat]).total).toBe(375);
  });
  it('percentage pay is unchanged (pass-through already inside)', () => {
    const l3: any = { id:'l3', driverId:'d3', status:'delivered', miles:100, rate:1000, detentionAmount:50 };
    expect(calculateAccruedDriverPay([l3], [], [pct]).total).toBe(350);
  });
});
import { matchesDeliveryFilter } from '../loadSearch';
describe('T6t Loads date tabs use local dates', () => {
  it('a load delivering today local is in Today, not Past (US zone, afternoon)', () => {
    const now = new Date(2026, 11, 4, 15, 0);
    expect(matchesDeliveryFilter('2026-12-04', 'today', now)).toBe(true);
    expect(matchesDeliveryFilter('2026-12-04', 'past', now)).toBe(false);
    expect(matchesDeliveryFilter('2026-12-05', 'future', now)).toBe(true);
    expect(matchesDeliveryFilter('2026-12-03', 'past', now)).toBe(true);
    expect(matchesDeliveryFilter(undefined, 'today', now)).toBe(false);
    expect(matchesDeliveryFilter(undefined, 'past', now)).toBe(true);
  });
});
import { emptyMoveStateMiles, buildEmptyMoveIftaRows } from '../emptyMoveMiles';
describe('T6t cancelled empty move', () => {
  const live: any = { id:'t1', isEmptyMove:true, fromState:'TX', toState:'OK', totalMiles:1000, status:'completed', pickupDate:'2026-12-01' };
  it('counts a live empty move but not a cancelled one in IRP and IFTA', () => {
    expect(emptyMoveStateMiles([live]).reduce((s, r) => s + r.miles, 0)).toBe(1000);
    expect(emptyMoveStateMiles([{ ...live, status:'cancelled' }])).toEqual([]);
    expect(buildEmptyMoveIftaRows([{ ...live, status:'cancelled' }], [], [])).toEqual([]);
  });
});
import { stateMilesForUpdate } from '../stateMiles';
describe('T6t state miles follow a mile edit', () => {
  const old: any = { miles:380, originState:'TX', destState:'OK', stateMiles:[{ state:'TX', miles:200 }, { state:'OK', miles:180 }] };
  const sum = (s: any[]) => Math.round(s.reduce((a, r) => a + r.miles, 0) * 100) / 100;
  it('miles changed, old split sent back: split scales to the new total', () => {
    const out = stateMilesForUpdate(old, { miles:1380, stateMiles: old.stateMiles });
    expect(sum(out)).toBe(1380);
    expect(out.map((s: any) => s.state)).toEqual(['TX', 'OK']);
  });
  it('route changed: split is rebuilt from the new states', () => {
    expect(stateMilesForUpdate(old, { destState:'KS', stateMiles: old.stateMiles })).toEqual([{ state:'TX', miles:190 }, { state:'KS', miles:190 }]);
  });
  it('user edited the split: kept as entered', () => {
    const mine = [{ state:'TX', miles:300 }, { state:'OK', miles:80 }];
    expect(stateMilesForUpdate(old, { miles:380, stateMiles: mine })).toEqual(mine);
  });
});
import { skippedRowsCsvFromErrors, shouldAutoHideImportResult } from '../importCsv';
describe('T6t import results', () => {
  it('skipped rows CSV keeps every error and the panel stays open on errors', () => {
    const errs = Array.from({ length: 15 }, (_, i) => `Row ${i + 2}: Rate must be a number`);
    const csv = skippedRowsCsvFromErrors(errs);
    expect(csv.split('\n').length).toBe(16);
    expect(csv).toContain('2,"Rate must be a number"');
    expect(shouldAutoHideImportResult(15)).toBe(false);
    expect(shouldAutoHideImportResult(0)).toBe(true);
  });
});
import { exportLoadsToCSV } from '../exportService';
import { csvRowsToObjects, mapImportColumns, importedLoadMoney, LOAD_IMPORT_MONEY_FIELDS } from '../importCsv';
describe('T6t load export and re-import keeps FSC', () => {
  it('FSC column maps back and the booked total includes it', () => {
    const csv = exportLoadsToCSV([{ id:'l1', loadNumber:'L1', status:'delivered', customerName:'Acme', originCity:'A', originState:'TX', destCity:'B', destState:'OK', miles:400, rate:2000, fscAmount:150, grandTotal:2150 } as never]);
    const [headerLine] = csv.split('\n');
    const headers = headerLine.split(',').map(h => h.replace(/^"|"$/g, ''));
    const mapping = mapImportColumns(headers, { rate: ['rate', 'price', 'amount', 'revenue'], miles: ['miles'], ...LOAD_IMPORT_MONEY_FIELDS });
    const fscCol = Object.keys(mapping).find(k => mapping[k] === 'fscAmount');
    expect(fscCol).toBeDefined();
    const objs = csvRowsToObjects(csv) as Array<Record<string, string>>;
    const row: Record<string, unknown> = {};
    for (const [col, field] of Object.entries(mapping)) row[field] = objs[0][col];
    expect(importedLoadMoney(row)).toEqual({ rate: 2000, fscAmount: 150, grandTotal: 2150 });
  });
});
