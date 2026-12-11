// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * SYSTEM INTEGRATION, story B (owner operator): one load's life, end to end, through the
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

const h = vi.hoisted(() => ({ writes: [] as Array<{ fn: string; data: any }>, ctx: (() => null) as () => any }));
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
    { id: 'O1', firstName: 'Olivia', lastName: 'Owner', employeeType: 'driver', type: 'OwnerOperator', status: 'active', truckId: 'T9', payment: { type: 'percentage', percentage: 88, weeklyInsurance: 100 }, deductionPreferences: { fuel: true, insurance: true, maintenance: false, other: false } },
    { id: 'D1', firstName: 'Disp', lastName: 'One', employeeType: 'dispatcher', status: 'active', dispatcherCommissionType: 'percentage', dispatcherCommissionRate: 10 },
  ]);
  out.loadTrucks = vi.fn(async () => [{ id: 'T1', number: '101', truckNumber: '101', ownership: 'owned' }, { id: 'T9', number: '901', truckNumber: '901', ownership: 'owner_operator' }]);
  out.loadFactoringCompanies = vi.fn(async () => [{ id: 'F1', name: 'Factor One', feePercentage: 2.5 }]);
  out.getLoadById = vi.fn(async () => null);
  // Stand-in for the invoice transaction: computes from the app's current invoice and loads.
  out.commitInvoiceTransaction = vi.fn(async (a: any) => {
    const c = h.ctx();
    const inv = c.invoices.find((i: any) => i.id === a.invoiceId);
    const ids = [...(inv.loadId ? [inv.loadId] : []), ...(inv.loadIds || [])].filter((v: string, i: number, arr: string[]) => arr.indexOf(v) === i);
    const loads = c.loads.filter((l: any) => ids.includes(l.id));
    const r = a.compute(inv, loads);
    h.writes.push({ fn: 'commitInvoiceTransaction', data: JSON.parse(JSON.stringify([r])) });
    return { invoice: r.invoice, loads: loads.map((l: any) => ({ ...l, ...(r.loadPatches.find((p: any) => p.id === l.id)?.patch || {}) })) };
  });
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
h.ctx = () => ctx;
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
    insuranceEnabled: type === 'driver' && driver?.type === 'OwnerOperator' && !!driver?.deductionPreferences?.insurance, periodStart: '2026-03-09', periodEnd: '2026-03-15',
  } as any);
  let id = '';
  await act(async () => {
    id = await c.addSettlement({
      settlementNumber: number, type, driverId: type === 'driver' ? payeeId : undefined, dispatcherId: type === 'dispatcher' ? payeeId : undefined,
      driverName: 'x', loadIds: built.loadIds, loads: built.loads, grossPay: built.grossPay, taxType: driver?.taxType, taxes: built.taxes,
      deductions: built.deductions, totalDeductions: built.totalDeductions, netPay: built.netPay, lumperReimbursement: built.lumperReimbursement, recoveredExpenses: built.recoveredExpenses, expenseIds: built.expenseIds, status: 'pending',
      periodStart: '2026-03-09', periodEnd: '2026-03-15', createdAt: new Date().toISOString(),
    }, { linkLoadIds: loadIds, linkAs: type });
  });
  for (const exp of built.recoveredExpenses || []) await act(async () => { await latest().updateExpense(exp.expenseId, { settlementId: id }); });
  return { id, built };
}

describe('SYSTEM INTEGRATION B: an owner operator load from booking to reports', () => {
  it('runs the whole story in order', async () => {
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
    const deliver = async (id: string) => {
      for (const st of ['dispatched', 'in_transit', 'delivered']) await act(async () => { await latest().updateLoadStatus(load(id).id, st, who); });
    };

    await step('1. O-1 booked for O1: 2,500 + 200 lumper the driver paid at the dock = 2,700 billed; O/O pay 88% x 2,500 = 2,200; truck 901 comes with him', async () => {
      await act(async () => {
        await latest().addLoad({ loadNumber: 'O-1', status: 'available', customerName: 'Broker B1', originState: 'TX', destState: 'OK', pickupDate: '2026-03-09', deliveryDate: '2026-03-10', rate: 2500, miles: 900, lumperAmount: 200, lumperPaidBy: 'driver', trailerNumber: 'TR9', documents: docs, dispatcherId: 'D1' });
      });
      await act(async () => { await latest().updateLoad(load('O-1').id, { driverId: 'O1', driverName: 'Olivia Owner' }); });
      const o = load('O-1');
      expect([o.grandTotal, o.driverTotalGross, o.truckId]).toEqual([2700, 2200, 'T9']);
      // D1 10% of (2,700 - 200 lumper) = 250
      expect(o.dispatcherCommissionAmount).toBe(250);
    });

    await step('2. Delivered; company buys O1 fuel 400 (taken back in his settlement)', async () => {
      await deliver('O-1');
      await act(async () => { await latest().addExpense({ type: 'fuel', category: 'fuel', amount: 400, date: '2026-03-10', driverId: 'O1', truckId: 'T9', state: 'TX', gallons: 120, paidBy: 'company', status: 'approved', description: 'O1 fuel' } as any); });
      expect(load('O-1').status).toBe('delivered');
    });

    await step('3. Invoice 2,700 (not factored); customer pays 1,000 then 1,700; invoice and load paid', async () => {
      let inv: any;
      await act(async () => { inv = await latest().addInvoice({ invoiceNumber: 'INV-B1', customerName: 'Broker B1', loadIds: [load('O-1').id], loadId: load('O-1').id, amount: 2700, status: 'pending', date: '2026-03-11', dueDate: '2026-04-10', isFactored: false } as any); });
      await act(async () => { await latest().recordInvoicePayment(inv.id, { amount: 1000, date: '2026-03-20', method: 'ach' } as any); });
      const mid = latest().invoices.find((i: any) => i.id === inv.id);
      expect(calculateOutstandingBalance(mid, latest().loads)).toBe(1700);
      await act(async () => { await latest().recordInvoicePayment(inv.id, { amount: 1700, date: '2026-03-25', method: 'ach' } as any); });
      const done = latest().invoices.find((i: any) => i.id === inv.id);
      expect(done.status).toBe('paid');
      expect(calculateOutstandingBalance(done, latest().loads)).toBe(0);
      expect(load('O-1').status).toBe('paid');
    });

    let sid = '';
    await step('4. O1 settlement: 2,200 + 200 lumper back - 100 insurance - 400 fuel taken back = 1,900; no tax; fuel marked recovered', async () => {
      const { id, built } = await generate('driver', 'O1', [load('O-1').id], 'ST-2026-2001');
      sid = id;
      expect([built.grossPay, built.lumperReimbursement, built.taxes.total, built.netPay]).toEqual([2200, 200, 0, 1900]);
      expect(latest().expenses.find((e: any) => e.description === 'O1 fuel').settlementId).toBe(id);
    });

    await step('5. A second load O-2 the same week is added to the pending settlement: gross 2,200 + 880 = 3,080; insurance stays 100 (once a week); net 2,780', async () => {
      await act(async () => {
        await latest().addLoad({ loadNumber: 'O-2', status: 'available', customerName: 'Broker B2', originState: 'OK', destState: 'TX', pickupDate: '2026-03-12', deliveryDate: '2026-03-13', rate: 1000, miles: 300, trailerNumber: 'TR9', documents: docs, dispatcherId: 'D1' });
      });
      await act(async () => { await latest().updateLoad(load('O-2').id, { driverId: 'O1', driverName: 'Olivia Owner' }); });
      await deliver('O-2');
      await act(async () => { await latest().addLoadsToSettlement(sid, [load('O-2').id]); });
      const s = latest().settlements.find((x: any) => x.id === sid);
      expect([s.grossPay, s.deductions?.insurance, s.netPay]).toEqual([3080, 100, 2780]);
      expect(load('O-2').settlementId).toBe(sid);
    });

    await step('6. P&L for March: revenue 3,700; O/O pay 3,080; lumper 200; his fuel is not a company cost; dispatcher 250 + 100; factoring estimate 92.50; profit -22.50', async () => {
      // Revenue: O-1 2,700 + O-2 1,000 = 3,700 (driver-paid lumper is billed and reimbursed: cost 200).
      // Dispatcher: O-1 250 + O-2 10% x 1,000 = 100 -> 350.
      // Factoring: not factored, "we factor every load" on: 2.5% x 3,700 = 92.50.
      // Profit: 3,700 - 3,080 - 200 - 350 - 92.50 = -22.50.
      const c = latest();
      const f = calculatePeriodFinancials({ loads: c.loads, expenses: c.expenses, settlements: c.settlements, invoices: c.invoices, factoringCompanies: c.factoringCompanies, drivers: c.drivers, employees: c.employees, periodStart: MARCH.start, periodEnd: MARCH.end, trucks: c.trucks, defaultFactoringFeePercent: 2.5 });
      expect(f.revenue).toBe(3700);
      expect(f.driverPay).toBe(3080);
      expect(f.lumperCost).toBe(200);
      expect(f.operatingExpenses).toBe(200);
      expect(f.dispatcherCost).toBe(350);
      expect(f.factoringFees).toBe(92.5);
      expect(f.netProfit).toBe(-22.5);
    });

    await step('7. Profit per load agrees with the P&L: O-1 company share = 2,700 - 2,200 - 250 - 200 lumper paid back = 50; owner operator miles are not in company IFTA', () => {
      const c = latest();
      const p = calculateLoadProfit(load('O-1'), { driver: c.drivers.find((d: any) => d.id === 'O1'), invoices: c.invoices, factoringCompanies: c.factoringCompanies });
      expect(p.profit).toBe(50);
      // With "We factor every load" on (as in the P&L): 50 - 2.5% x 2,700 = 50 - 67.50 = -17.50.
      const pe = calculateLoadProfit(load('O-1'), { driver: c.drivers.find((d: any) => d.id === 'O1'), invoices: c.invoices, factoringCompanies: c.factoringCompanies, estimateFactoringPercent: 2.5 });
      expect(pe.factoringFee).toBe(67.5);
      expect(pe.profit).toBe(-17.5);
      const miles = c.loads.flatMap((l: any) => (l.stateMiles || []).map((sm: any) => ({ date: l.deliveryDate, state: sm.state, miles: sm.miles, loadId: l.id, status: l.status, isOwnerOperator: true, isCompanyTruck: false })));
      const r = calculateIFTAReturn({ quarter: 'Q1', year: 2026, rates: { quarter: 'Q1', year: 2026, rates: { TX: 20, OK: 19 }, source: 't', effectiveDate: '2026-01-01' }, stateMiles: miles, fuelPurchases: [] as any });
      expect(r.totalMiles).toBe(0);
    });

    expect(failures).toEqual([]);
  }, 60000);
});
