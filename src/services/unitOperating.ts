import { Driver, Employee, Expense, Invoice, Load, Settlement, Truck } from '../types';
import { getInvoiceFeeAllocations, isFinancialRevenueLoad, calculateAccruedDispatcherCommission, calculateAccruedDriverPay, calculateFactoringAccrual,
  calculateOOInsuranceRecoveredByTruck, calculatePeriodFinancials, calculateTruckPaymentsForPeriod, getLoadBusinessDate, getLoadMiles, getLumperCostForLoad, getReportingRevenue,
  isCompanyRecognizedExpense } from './businessLogic';
import { tryParseDateOnlyLocal } from '../utils/dateOnly';

const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type UnitOperatingRow = { id:string; label:string; revenue:number; ooInsuranceRecovered:number; expenses:number; driver:number; dispatcher:number; factoring:number; loads:number; miles:number; net:number };

export function buildUnitOperatingRows(input: {
  loads:Load[]; trucks:Truck[]; expenses:Expense[]; drivers:Driver[]; employees:Employee[];
  settlements:Settlement[]; invoices:Invoice[]; factoringCompanies:Array<{id:string;feePercentage?:number}>;
  invoiceFeesByLoad?: ReadonlyMap<string, number>;
  periodStart:Date; periodEnd:Date; accrueUnfactoredFactoring?: boolean; defaultFactoringFeePercent?: number;
}): { rows: UnitOperatingRow[]; totals: {revenue:number;expenses:number;driver:number;dispatcher:number;factoring:number;net:number} } {
  const { loads,trucks,expenses,drivers,employees,settlements,invoices,factoringCompanies,periodStart,periodEnd } = input;
  const periodLoads = loads.filter(l => {
    // Same loads as the P&L: TONU loads count too.
    if (!isFinancialRevenueLoad(l)) return false;
    const d = getLoadBusinessDate(l);
    return !!d && d >= periodStart && d <= periodEnd;
  });
  const periodExpenses = expenses.filter(e => {
    if (!isCompanyRecognizedExpense(e, drivers)) return false;
    const d = tryParseDateOnlyLocal(String(e.date || e.createdAt || ''));
    return !!d && d >= periodStart && d <= periodEnd;
  });
  const ooInsuranceByTruck = calculateOOInsuranceRecoveredByTruck(settlements, drivers, expenses, periodStart, periodEnd);
  const invoiceFeesByLoad = input.invoiceFeesByLoad ?? getInvoiceFeeAllocations(loads, invoices, factoringCompanies);
  const factoring = calculateFactoringAccrual(periodLoads, invoices, factoringCompanies, {
    invoiceFeesByLoad, accrueUnfactored: input.accrueUnfactoredFactoring, defaultFeePercent: input.defaultFactoringFeePercent,
  });
  const driverPay = calculateAccruedDriverPay(periodLoads, settlements, drivers);
  const dispatcher = calculateAccruedDispatcherCommission(periodLoads, settlements, employees);
  const by = new Map<string, UnitOperatingRow>();
  const ensure = (id:string,label:string) => { if (!by.has(id)) by.set(id,{id,label,revenue:0,ooInsuranceRecovered:0,expenses:0,driver:0,dispatcher:0,factoring:0,loads:0,miles:0,net:0}); return by.get(id)!; };
  trucks.filter(t => t.ownership !== 'owner_operator' && t.ownerType !== 'owner_operator').forEach(t => {
    const row = ensure(t.id, t.number || t.truckNumber || t.id);
    row.expenses += calculateTruckPaymentsForPeriod([t], periodStart, periodEnd);
  });
  periodLoads.forEach(l => {
    const key = l.truckId || l.truckNumber || 'unassigned';
    const truck = trucks.find(t => t.id === l.truckId || t.number === l.truckNumber);
    const row = ensure(key, truck?.number || truck?.truckNumber || l.truckNumber || 'Unassigned');
    const inv = invoices.find(i => i.id === l.invoiceId || (i.loadIds || []).includes(l.id) || i.loadId === l.id);
    row.revenue += getReportingRevenue(l);
    row.loads += 1;
    row.miles += getLoadMiles(l);
    row.driver += driverPay.byLoadId[l.id] || 0;
    row.dispatcher += dispatcher.byLoadId[l.id] || 0;
    row.factoring += factoring.byLoadId[l.id] || 0;
    row.expenses += getLumperCostForLoad(l, expenses);
  });
  periodExpenses.forEach(e => {
    const truck = trucks.find(t => t.id === e.truckId || t.number === e.truckNumber);
    const row = ensure(e.truckId || e.truckNumber || 'unassigned', truck?.number || truck?.truckNumber || e.truckNumber || 'Unassigned');
    row.expenses += Number(e.amount) || 0;
  });
  const shared = calculatePeriodFinancials({ ...input, invoiceFeesByLoad });
  const rows = [...by.values()].map(r => {
    const ooInsuranceRecovered = roundMoney(ooInsuranceByTruck[r.id] || 0);
    r.expenses = roundMoney(r.expenses - ooInsuranceRecovered);
    const revenue = roundMoney(r.revenue), expenses = roundMoney(r.expenses), driver = roundMoney(r.driver);
    const dispatcher = roundMoney(r.dispatcher), factoring = roundMoney(r.factoring);
    return { ...r, revenue, expenses, ooInsuranceRecovered, driver, dispatcher, factoring, net: roundMoney(revenue - expenses - driver - dispatcher - factoring) };
  });
  // Each unit is rounded to the cent on its own, so the units can differ from the company
  // P&L by a cent or two. That rounding (never more than a few cents) goes to Unassigned,
  // so the units always add up exactly to the P&L.
  const pnlNet = shared.netProfit;
  const allocatedRecovery = rows.reduce((sum, r) => sum + (r.ooInsuranceRecovered || 0), 0);
  const targetRecovery = shared.ooInsuranceRecovered;
  if (Math.abs(allocatedRecovery - targetRecovery) > 0.005) {
    let un = rows.find(r => r.id === 'unassigned');
    if (!un) { un = { id:'unassigned', label:'Unassigned', revenue:0, ooInsuranceRecovered:0, expenses:0, driver:0, dispatcher:0, factoring:0, loads:0, miles:0, net:0 }; rows.push(un); }
    const already = rows.filter(r => r.id !== 'unassigned').reduce((sum, r) => sum + (r.ooInsuranceRecovered || 0), 0);
    un.ooInsuranceRecovered = roundMoney(targetRecovery - already);
    un.expenses = roundMoney(un.expenses - un.ooInsuranceRecovered);
    un.net = roundMoney(un.net + un.ooInsuranceRecovered);
  }
  const unitsNet = rows.reduce((s, r) => s + Math.round(r.net * 100), 0);
  const residualCents = Math.round(pnlNet * 100) - unitsNet;
  if (residualCents !== 0 && Math.abs(residualCents) <= 5) {
    let un = rows.find(r => r.id === 'unassigned');
    if (!un) {
      un = { id: 'unassigned', label: 'Unassigned', revenue: 0, ooInsuranceRecovered: 0, expenses: 0, driver: 0, dispatcher: 0, factoring: 0, loads: 0, miles: 0, net: 0 };
      rows.push(un);
    }
    un.expenses = roundMoney(un.expenses - residualCents / 100);
    un.net = roundMoney(un.net + residualCents / 100);
  }
  const totals = rows.reduce((s,r) => ({
    revenue: roundMoney(s.revenue+r.revenue), expenses: roundMoney(s.expenses+r.expenses),
    driver: roundMoney(s.driver+r.driver), dispatcher: roundMoney(s.dispatcher+r.dispatcher),
    factoring: roundMoney(s.factoring+r.factoring), net: roundMoney(s.net+r.net),
  }), {revenue:0,expenses:0,driver:0,dispatcher:0,factoring:0,net:0});
  return { rows, totals };
}

export function sharedUnitCheck(input: Parameters<typeof buildUnitOperatingRows>[0]) {
  return calculatePeriodFinancials(input);
}
