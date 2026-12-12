// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * SYSTEM INTEGRATION (owner request): one load's life, end to end, through the
 * same TMSContext functions the screens call. Booking -> driver and truck ->
 * dispatch -> detention added -> delivered -> invoiced (factored) -> funded ->
 * expenses -> driver and dispatcher settlements (as the Generate button does)
 * -> settlement paid -> late edit -> reports. Plus a load cancelled after
 * dispatch and a load that becomes TONU. Every number is worked out by hand.
 *
 * The database is replaced by a stand-in that only records writes; everything
 * else (rules, totals, pay, commission, links, guards) is the real app code.
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';

const h = vi.hoisted(() => ({ writes: [] as Array<{ fn: string; data: any }> }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  const rec = (fn: string) => vi.fn(async (...args: any[]) => { h.writes.push({ fn, data: JSON.parse(JSON.stringify(args.slice(1))) }); return undefined; });
  for (const k of Object.keys(m)) {
    if (k.startsWith('load')) out[k] = vi.fn(async () => []);
    else if (/^(save|update|delete|batch|commit|clear|set|patch)/.test(k) && typeof m[k] === 'function') out[k] = rec(k);
  }
  out.loadEmployeesForUser = vi.fn(async () => [
    { id: 'C1', firstName: 'Chris', lastName: 'One', employeeType: 'driver', type: 'Company', taxType: 'w2', status: 'active', truckId: 'T1', payment: { type: 'per_mile', perMileRate: 0.6 } },
    { id: 'O1', firstName: 'Olivia', lastName: 'Owner', employeeType: 'driver', type: 'OwnerOperator', status: 'active', truckId: 'T9', payment: { type: 'percentage', percentage: 88 } },
    { id: 'D1', firstName: 'Disp', lastName: 'One', employeeType: 'dispatcher', status: 'active', dispatcherCommissionType: 'percentage', dispatcherCommissionRate: 10 },
  ]);
  out.loadTrucks = vi.fn(async () => [{ id: 'T1', number: '101', truckNumber: '101', ownership: 'owned' }, { id: 'T9', number: '901', truckNumber: '901', ownership: 'owner_operator' }]);
  out.loadFactoringCompanies = vi.fn(async () => [{ id: 'F1', name: 'Factor One', feePercentage: 2.5 }]);
  out.getLoadById = vi.fn(async () => null);
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn(async () => {}), releaseUniqueKey: vi.fn(async () => {}), normalizeUniqueValue: (v: string) => v.trim().toLowerCase() }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t', displayName: 'Admin' } }) }));
const company = vi.hoisted(() => ({ companyProfile: { companyName: 'Test Co', factoringFeePercent: 2.5 } }));
vi.mock('../CompanyContext', () => ({ useOptionalCompany: () => company, useCompany: () => company }));

import { TMSProvider, useTMS } from '../TMSContext';
import { buildSettlementTotals } from '../../services/settlementRulesT2';
import { calculatePeriodFinancials } from '../../services/businessLogic';
import { calculateOutstandingBalance } from '../../services/paymentService';
import { calculateLoadProfit } from '../../services/loadProfit';
import { calculateIFTAReturn } from '../../services/iftaService';

const docs = [
  { id: 'rc', type: 'RATE_CON', url: 'https://x/rc.pdf', fileName: 'rc.pdf' },
  { id: 'bol', type: 'BOL', url: 'https://x/bol.pdf', fileName: 'bol.pdf' },
  { id: 'pod', type: 'POD', url: 'https://x/pod.pdf', fileName: 'pod.pdf' },
];
const who = { changedByName: 'Admin', changedByRole: 'admin' as const };
let ctx: any;
const latest = () => ctx;
const load = (id: string) => latest().loads.find((l: any) => l.loadNumber === id || l.id === id);
const MARCH = { start: new Date(2026, 2, 1), end: new Date(2026, 2, 31, 23, 59, 59, 999) };

/** Same calls as the Generate Settlement button (Settlements.tsx). */
async function generate(type: 'driver' | 'dispatcher', payeeId: string, loadIds: string[], number: string) {
  const c = latest();
  const driver = c.drivers.find((d: any) => d.id === payeeId);
  const dispatcher = c.employees.find((e: any) => e.id === payeeId);
  const loads = loadIds.map(id => c.loads.find((l: any) => l.id === id));
  const built = buildSettlementTotals({
    type, driver: type === 'driver' ? driver : undefined, dispatcher: type === 'dispatcher' ? dispatcher : null,
    loads, expenses: c.expenses, taxType: driver?.taxType, weeklyInsurance: driver?.payment?.weeklyInsurance,
    insuranceEnabled: false, periodStart: '2026-03-09', periodEnd: '2026-03-15',
  } as any);
  let id = '';
  await act(async () => {
    id = await c.addSettlement({
      settlementNumber: number, type, driverId: type === 'driver' ? payeeId : undefined, dispatcherId: type === 'dispatcher' ? payeeId : undefined,
      driverName: 'x', loadIds: built.loadIds, loads: built.loads, grossPay: built.grossPay, taxType: driver?.taxType, taxes: built.taxes,
      deductions: built.deductions, totalDeductions: built.totalDeductions, netPay: built.netPay, status: 'pending',
      periodStart: '2026-03-09', periodEnd: '2026-03-15', createdAt: new Date().toISOString(),
    }, { linkLoadIds: loadIds, linkAs: type });
  });
  return { id, built };
}

describe('SYSTEM INTEGRATION: a load from booking to reports', () => {
  it('runs the whole story in order (the app stays open across all 15 steps)', async () => {
    const failures: string[] = [];
    const step = async (name: string, fn: () => Promise<void> | void) => {
      try { await fn(); } catch (e: any) { failures.push(`${name}: ${String(e?.message || e).split('\n')[0]}`); }
    };

    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockImplementation(() => true);
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.employees.length).toBe(3));
    await waitFor(() => expect(ctx?.trucks.length).toBe(2));

    await step('1. Booking: total 2,200, commission 220 (10% of 2,200), state miles 400/400, no driver pay yet', async () => {
    await act(async () => {
      await latest().addLoad({
        loadNumber: 'A-1', status: 'available', customerName: 'Broker B1', originCity: 'Dallas', originState: 'TX', destCity: 'Tulsa', destState: 'OK',
        pickupDate: '2026-03-09', deliveryDate: '2026-03-10', rate: 2000, fscAmount: 200, miles: 800, dispatcherId: 'D1', trailerNumber: 'TR1', documents: docs,
      });
    });
    const a = load('A-1');
    expect(a.grandTotal).toBe(2200);
    expect(a.dispatcherCommissionAmount).toBe(220);
    expect(a.stateMiles).toEqual([{ state: 'TX', miles: 400 }, { state: 'OK', miles: 400 }]);
    expect(Number(a.driverTotalGross || 0)).toBe(0);
    });

    await step('2. Driver C1 assigned: his truck 101 comes with him; pay stored 800 x 0.60 = 480', async () => {
    const a = load('A-1');
    await act(async () => { await latest().updateLoad(a.id, { driverId: 'C1', driverName: 'Chris One' }); });
    const b = load('A-1');
    expect(b.truckId).toBe('T1');
    expect(b.driverTotalGross).toBe(480);
    });

    await step('3. Dispatched, then detention 100 added: total 2,300, pay 580, commission stays 220 (detention is the driver\'s)', async () => {
    const a = load('A-1');
    await act(async () => { await latest().updateLoadStatus(a.id, 'dispatched', who); });
    expect(load('A-1').status).toBe('dispatched');
    await act(async () => { await latest().updateLoad(a.id, { detentionAmount: 100 }, 'detention at shipper'); });
    const b = load('A-1');
    expect([b.grandTotal, b.driverTotalGross, b.dispatcherCommissionAmount]).toEqual([2300, 580, 220]);
    });

    await step('4. In transit, delivered; status history kept in order', async () => {
    const a = load('A-1');
    await act(async () => { await latest().updateLoadStatus(a.id, 'in_transit', who); });
    await act(async () => { await latest().updateLoadStatus(a.id, 'delivered', who); });
    const b = load('A-1');
    expect(b.status).toBe('delivered');
    expect((b.statusHistory || []).map((s: any) => s.status)).toEqual(expect.arrayContaining(['dispatched', 'in_transit', 'delivered']));
    });

    await step('5. Invoiced to the factor: invoice 2,300, fee 2.5% = 57.50; the load is marked invoiced', async () => {
    const a = load('A-1');
    let inv: any;
    await act(async () => {
      inv = await latest().addInvoice({
        invoiceNumber: 'INV-1', customerName: 'Broker B1', loadIds: [a.id], loadId: a.id, amount: 2300, status: 'pending',
        date: '2026-03-11', dueDate: '2026-04-10', isFactored: true, factoringCompanyId: 'F1', factoringFeePercent: 2.5, factoringFee: 57.5,
      } as any);
    });
    expect(inv.amount).toBe(2300);
    expect(load('A-1').status).toBe('invoiced');
    expect(calculateOutstandingBalance(latest().invoices.find((i: any) => i.id === inv.id), latest().loads)).toBe(2300);
    });

    await step('6. The factor funds it: 2,300 - 57.50 = 2,242.50 received; the invoice owes nothing', async () => {
    const a = load('A-1');
    await act(async () => {
      await latest().markLoadsFunded([{ loadId: a.id, patch: { factoringStatus: 'funded', actualReceived: 2242.5, factoringFee: 57.5, factoredAmount: 2300, isFactored: true } as any }]);
    });
    const inv = latest().invoices.find((i: any) => (i.loadIds || []).includes(a.id));
    expect(calculateOutstandingBalance(inv, latest().loads)).toBe(0);
    });

    await step('7. A load cancelled after dispatch: no revenue, no pay, no commission', async () => {
    await act(async () => {
      await latest().addLoad({ loadNumber: 'B-1', status: 'available', customerName: 'Broker B2', originState: 'TX', destState: 'TX', pickupDate: '2026-03-12', deliveryDate: '2026-03-13', rate: 1500, miles: 500, dispatcherId: 'D1', trailerNumber: 'TR9', documents: docs });
    });
    const b = load('B-1');
    await act(async () => { await latest().updateLoad(b.id, { driverId: 'O1', driverName: 'Olivia Owner' }); });
    await act(async () => { await latest().updateLoadStatus(b.id, 'dispatched', who); });
    await act(async () => { await latest().updateLoadStatus(b.id, 'cancelled', who); });
    expect(load('B-1').status).toBe('cancelled');
    });

    await step('8. A load turned down (TONU): bills 250 only, C1 paid 250 once, dispatcher 0', async () => {
    await act(async () => {
      await latest().addLoad({ loadNumber: 'C-1', status: 'available', customerName: 'Broker B1', originState: 'TX', destState: 'OK', pickupDate: '2026-03-13', deliveryDate: '2026-03-14', rate: 1800, miles: 600, dispatcherId: 'D1', trailerNumber: 'TR1', documents: docs });
    });
    const c = load('C-1');
    await act(async () => { await latest().updateLoad(c.id, { driverId: 'C1', driverName: 'Chris One' }); });
    await act(async () => { await latest().updateLoadStatus(c.id, 'dispatched', who); });
    await act(async () => { await latest().updateLoad(c.id, { tonuFee: 250, hasTONU: true }, 'shipper cancelled at dock'); });
    await act(async () => { await latest().updateLoadStatus(c.id, 'tonu', who); });
    const t = load('C-1');
    expect([t.status, t.grandTotal, t.driverTotalGross, t.dispatcherCommissionAmount]).toEqual(['tonu', 250, 250, 0]);
    });

    await step('9. Expenses (approved): fuel 300 for truck 101 and insurance 1,200 in March', async () => {
    await act(async () => {
      await latest().addExpense({ type: 'fuel', category: 'fuel', amount: 300, date: '2026-03-10', truckId: 'T1', driverId: 'C1', state: 'TX', gallons: 100, paidBy: 'company', status: 'approved', description: 'Fuel' } as any);
      await latest().addExpense({ type: 'insurance', category: 'insurance', amount: 1200, date: '2026-03-01', paidBy: 'company', status: 'approved', description: 'Policy' } as any);
    });
    expect(latest().expenses.length).toBe(2);
    });

    let driverSettlementId = '';
    await step('10. Driver settlement (Generate button): A-1 580 + C-1 250 = 830 gross; W-2 tax 142.35; net 687.65; loads linked', async () => {
    // Tax on 830: 7.5% 62.25 + 2% 16.60 + 6.2% 51.46 + 1.45% 12.04 = 142.35
    const { id, built } = await generate('driver', 'C1', [load('A-1').id, load('C-1').id], 'ST-2026-1001');
    driverSettlementId = id;
    expect([built.grossPay, built.taxes.total, built.netPay]).toEqual([830, 142.35, 687.65]);
    expect(load('A-1').settlementId).toBe(id);
    expect(load('C-1').settlementId).toBe(id);
    });

    await step('11. Dispatcher settlement: A-1 220 + C-1 TONU 0 = 220', async () => {
    const { built } = await generate('dispatcher', 'D1', [load('A-1').id, load('C-1').id], 'ST-2026-1002');
    expect(built.grossPay).toBe(220);
    expect(load('A-1').dispatcherSettlementId).toBeTruthy();
    });

    await step('12. The same loads cannot be settled twice for the driver', async () => {
    const c = latest();
    const err = await c.addSettlement({ settlementNumber: 'ST-2026-1003', type: 'driver', driverId: 'C1', loadIds: [load('A-1').id], grossPay: 580, netPay: 580, totalDeductions: 0, status: 'pending', periodStart: '2026-03-09', periodEnd: '2026-03-15', createdAt: new Date().toISOString() } as any, { linkLoadIds: [load('A-1').id], linkAs: 'driver' }).then(() => null, (e: any) => e);
    const twice = latest().settlements.filter((s: any) => s.type === 'driver' && (s.loadIds || []).includes(load('A-1').id));
    expect(err !== null || twice.length === 1).toBe(true);
    expect(twice.length).toBe(1);
    });

    await step('13. Settlement paid; a later rate edit on A-1 does not change the paid settlement', async () => {
    // Workflow: a settlement is processed first, then paid.
    await act(async () => { latest().updateSettlement(driverSettlementId, { status: 'processed' }); });
    await act(async () => { latest().markSettlementPaid(driverSettlementId); });
    await act(async () => { await latest().updateLoad(load('A-1').id, { rate: 2100 }, 'broker added 100').catch(() => {}); });
    const s = latest().settlements.find((x: any) => x.id === driverSettlementId);
    expect([s.status, s.grossPay, s.netPay]).toEqual(['paid', 830, 687.65]);
    });

    await step('14. P&L for March pulls it all together', () => {
    const c = latest();
    const a = load('A-1');
    // Revenue: A-1 now 2,100 + 200 + 100 = 2,400 (the late edit) + C-1 TONU 250 = 2,650. B-1 cancelled.
    // Driver pay: settled lines A-1 580 + C-1 250 = 830 (the paid settlement is the cost).
    // Dispatcher: settled 220 (A-1) + 0 (C-1).
    // Factoring: A-1 actual 57.50 + C-1 not factored, estimated 2.5% x 250 = 6.25 -> 63.75.
    // Expenses: 300 + 1,200 = 1,500.
    // Profit: 2,650 - 830 - 220 - 63.75 - 1,500 = 36.25.
    const f = calculatePeriodFinancials({ loads: c.loads, expenses: c.expenses, settlements: c.settlements, invoices: c.invoices, factoringCompanies: c.factoringCompanies, drivers: c.drivers, employees: c.employees, periodStart: MARCH.start, periodEnd: MARCH.end, trucks: c.trucks, defaultFactoringFeePercent: 2.5 });
    expect(a.grandTotal).toBe(2400);
    expect(f.revenue).toBe(2650);
    expect(f.driverPay).toBe(830);
    expect(f.dispatcherCost).toBe(220);
    expect(f.factoringFees).toBe(63.75);
    expect(f.operatingExpenses).toBe(1500);
    expect(f.netProfit).toBe(36.25);
    });

    await step('15. Load profit and IFTA agree with the same data', () => {
    const c = latest();
    const a = load('A-1');
    const p = calculateLoadProfit(a, { driver: c.drivers.find((d: any) => d.id === 'C1'), invoices: c.invoices, factoringCompanies: c.factoringCompanies });
    // A-1: 2,400 revenue - 580 pay - commission - 57.50 factoring.
    expect(p.revenue).toBe(2400);
    expect(p.driverPay).toBe(580);
    expect(p.factoringFee).toBe(57.5);
    // IFTA Q1: only A-1 has company miles (TX 400, OK 400); 100 gallons -> MPG 8.
    const miles = c.loads.filter((l: any) => ['delivered', 'invoiced', 'paid', 'completed'].includes(l.status))
      .flatMap((l: any) => (l.stateMiles || []).map((sm: any) => ({ date: l.deliveryDate, state: sm.state, miles: sm.miles, loadId: l.id, status: l.status, isOwnerOperator: false, isCompanyTruck: true })));
    const r = calculateIFTAReturn({ quarter: 'Q1', year: 2026, rates: { quarter: 'Q1', year: 2026, rates: { TX: 20, OK: 19 }, source: 't', effectiveDate: '2026-01-01' }, stateMiles: miles, fuelPurchases: [{ date: '2026-03-10', state: 'TX', gallons: 100, cost: 300, paidBy: 'company', isOwnerOperator: false }] as any });
    expect(r.totalMiles).toBe(800);
    expect(r.mpg).toBe(8);
    });
    expect(failures).toEqual([]);
  }, 60000);
});
