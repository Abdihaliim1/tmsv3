// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoadStatus, type Load, type Expense } from '../../types';
import { calculatePeriodFinancials, getLoadMiles, getLoadMilesDate } from '../../services/businessLogic';
import { buildSettlementTotals, settlementWeekFromLoads } from '../../services/settlementRulesT2';
import { getLoadSettlementDate } from '../../services/settlementPeriod';
import { loadMonthKey } from '../../services/monthClose';
import { calculateLoadProfit, estimateFleetMpg } from '../../services/loadProfit';
import IFTAReportPanel from '../../components/IFTAReportPanel';
import { StateMilesReport } from '../ReportsCombined';

vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [paidTonu, delivered], expenses: [fuel], drivers: [], trucks: [], trips: [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({
  companyProfile: { iftaRates: { rates: { TX: 20, OH: 30 } } },
}) }));

const paidTonu = {
  id: 'cancelled-run', rate: 2000, tonuFee: 250, pickupDate: '2026-03-29', deliveryDate: '2026-04-01',
  miles: 600, stateMiles: [{ state: 'TX', miles: 600 }], status: LoadStatus.Paid,
  statusHistory: [{ status: LoadStatus.TONU }, { status: LoadStatus.Invoiced }, { status: LoadStatus.Paid }],
} as Load;
const delivered = {
  id: 'ran', status: LoadStatus.Delivered, miles: 600, stateMiles: [{ state: 'OH', miles: 600 }],
  deliveryDate: '2026-04-01',
} as Load;
const fuel = { type: 'fuel', state: 'OH', gallons: 100, amount: 350, date: '2026-04-01' } as Expense;

afterEach(() => { vi.useRealTimers(); });

it.each([LoadStatus.TONU, LoadStatus.Invoiced, LoadStatus.Paid, LoadStatus.Completed])(
  'preserves the March TONU fee and zero miles at %s', status => {
    const load = { ...paidTonu, status };
    const revenue = (month: number) => calculatePeriodFinancials({
      loads: [load], expenses: [], settlements: [], invoices: [], drivers: [],
      periodStart: new Date(2026, month - 1, 1), periodEnd: new Date(2026, month, 0, 23, 59),
    }).revenue;
    expect([loadMonthKey(load), revenue(3), revenue(4)]).toEqual(['2026-03', 250, 0]);
    expect(getLoadMiles(load)).toBe(0);
    expect(getLoadMilesDate(load)).toBeNull();
  },
);

it('still counts a load that was dispatched again and delivered after an earlier TONU', () => {
  const load = { ...paidTonu, statusHistory: [{ status: LoadStatus.TONU }, { status: LoadStatus.Delivered }] } as Load;
  expect([loadMonthKey(load), getLoadMiles(load)]).toEqual(['2026-04', 600]);
});

it('ignores planned state miles for IRP even when a paid TONU has a stored split', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 3, 15));
  render(<StateMilesReport onBack={() => {}} title="IRP" />);
  expect(screen.getByText('OH')).toBeTruthy();
  expect(screen.queryByText('TX')).toBeNull();
});

it('keeps the 600 actual miles at 6 MPG and zero tax due in Q2 IFTA', () => {
  render(<IFTAReportPanel quarter="Q2" year={2026} />);
  expect(screen.queryByText('TX')).toBeNull();
  expect(screen.getByText('Total due: $0.00 (MPG 6.00)')).toBeTruthy();
});

it('does not charge the planned route to fleet MPG or load profit', () => {
  expect(estimateFleetMpg([paidTonu, delivered], [fuel], () => true)).toBe(6);
  const profit = calculateLoadProfit(paidTonu, { fleetMpg: 6, fuelExpenses: [fuel] });
  expect([profit.totalMiles, profit.fuelEstimate]).toEqual([0, null]);
});

it('uses the pickup week and never records planned delivery or miles on a new TONU settlement', () => {
  expect(settlementWeekFromLoads([paidTonu])?.key).toBe('2026-03-23');
  const totals = buildSettlementTotals({ type: 'driver', loads: [paidTonu] });
  expect([totals.periodStart, totals.periodEnd]).toEqual(['2026-03-29', '2026-03-29']);
  expect(totals.loads[0].miles).toBe(0);
  expect(getLoadSettlementDate(totals.loads[0])).toEqual(new Date(2026, 2, 29));
  expect(getLoadSettlementDate(paidTonu)).toEqual(new Date(2026, 2, 29));
  expect(paidTonu.deliveryDate).toBe('2026-04-01');
});
