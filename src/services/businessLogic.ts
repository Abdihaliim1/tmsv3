/**
 * Business Logic Service - Single Source of Truth for All Calculations
 * 
 * This module centralizes ALL business calculations to ensure consistency:
 * - Driver pay calculations (NO hardcoded fallbacks)
 * - Settlement math
 * - Invoice totals
 * - Reporting revenue/profit
 * 
 * CRITICAL: All pages MUST import from this module, not duplicate logic.
 */

import { Load, Driver, Settlement, Invoice, Expense, LoadStatus, PaymentType, Employee } from '../types';
import { tryParseDateOnlyLocal } from '../utils/dateOnly';
import { calculateCompanyRevenue } from './utils';
import { allocateInvoiceFee, InvoiceFeesByLoad } from './loadAllocation';

function coerceMoney(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''));
  return Number.isFinite(n) ? n : 0;
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function getLumperAmount(load: Partial<Load>): number {
  return roundMoney(coerceMoney(load.lumperFee ?? load.lumperAmount));
}

/** Percentage driver pay base: linehaul, plus FSC only when the driver FSC box is checked. */
export function getDriverPercentageBaseAmount(load: Partial<Load>, driver?: Driver): number {
  const fsc = driver && !driver.payment?.fuelSurcharge ? 0 : getLoadFsc(load);
  return roundMoney(coerceMoney(load.rate) + fsc);
}

export type DispatcherCommissionType = 'percentage' | 'flat_fee' | 'per_mile';

/** Pull dispatcher assignment + default commission from an employee record. */
export function getDispatcherAssignmentFields(dispatcher: Employee | undefined | null): {
  dispatcherId: string;
  dispatcherName: string;
  dispatcherCommissionType?: DispatcherCommissionType;
  dispatcherCommissionRate: number;
} {
  if (!dispatcher) {
    return {
      dispatcherId: '',
      dispatcherName: '',
      dispatcherCommissionType: undefined,
      dispatcherCommissionRate: 0,
    };
  }
  const type =
    dispatcher.dispatcherCommissionType ||
    dispatcher.defaultCommissionType ||
    undefined;
  const rate =
    Number(dispatcher.dispatcherCommissionRate ?? dispatcher.defaultCommissionRate) || 0;
  return {
    dispatcherId: dispatcher.id,
    dispatcherName: `${dispatcher.firstName} ${dispatcher.lastName}`.trim(),
    dispatcherCommissionType: type,
    dispatcherCommissionRate: rate,
  };
}

export type CommissionBase = 'gross' | 'linehaul';

/** Gross (rate+FSC+accessorials) by default; linehaul = primary rate only. */
export function getDispatcherCommissionBaseAmount(
  load: Partial<Load>,
  dispatcher?: Employee | null
): { base: CommissionBase; amount: number } {
  const base: CommissionBase =
    load.dispatcherCommissionBase ||
    dispatcher?.commissionBase ||
    'gross';
  if (base === 'linehaul') {
    return { base, amount: roundMoney(coerceMoney(load.rate)) };
  }
  // Detention and layover go 100% to the driver and lumper is pass-through: none earn the dispatcher commission.
  return { base, amount: roundMoney(getLoadRevenue(load) - getLumperAmount(load) - coerceMoney(load.detentionAmount) - coerceMoney(load.layoverAmount)) };
}

/**
 * Resolve dispatcher commission for a load.
 * Prefers stored load amount (unless ignoreStored), then load/employee type+rate.
 * Percentage commission defaults to Total Income / Gross Revenue.
 */
export function resolveDispatcherCommission(
  load: Load,
  dispatcher?: Employee | null,
  options?: { ignoreStored?: boolean }
): { type?: DispatcherCommissionType; rate: number; amount: number; formula: string; base?: CommissionBase } {
  if (isTonuLoad(load)) {
    const type = load.dispatcherCommissionType || dispatcher?.dispatcherCommissionType || dispatcher?.defaultCommissionType;
    const rate = load.dispatcherCommissionRate || dispatcher?.dispatcherCommissionRate || dispatcher?.defaultCommissionRate || 0;
    return { type, rate, amount: 0, formula: 'No dispatcher pay on TONU' };
  }
  if (
    !options?.ignoreStored &&
    load.dispatcherCommissionAmount !== undefined &&
    load.dispatcherCommissionAmount > 0
  ) {
    return {
      type: load.dispatcherCommissionType,
      rate: load.dispatcherCommissionRate || 0,
      amount: roundMoney(load.dispatcherCommissionAmount),
      formula: 'Stored commission',
    };
  }

  const type =
    load.dispatcherCommissionType ||
    dispatcher?.dispatcherCommissionType ||
    dispatcher?.defaultCommissionType;
  const rate =
    (load.dispatcherCommissionRate && load.dispatcherCommissionRate > 0
      ? load.dispatcherCommissionRate
      : undefined) ??
    (dispatcher?.dispatcherCommissionRate && dispatcher.dispatcherCommissionRate > 0
      ? dispatcher.dispatcherCommissionRate
      : undefined) ??
    (dispatcher?.defaultCommissionRate && dispatcher.defaultCommissionRate > 0
      ? dispatcher.defaultCommissionRate
      : 0);

  if (!type || !rate || rate <= 0) {
    return { type, rate: rate || 0, amount: 0, formula: 'No commission configured on load or dispatcher' };
  }

  const miles = getLoadMiles(load);
  const { base, amount: commissionBaseAmount } = getDispatcherCommissionBaseAmount(load, dispatcher);

  if (type === 'percentage') {
    const amount = roundMoney(commissionBaseAmount * (rate / 100));
    return {
      type,
      rate,
      amount,
      base,
      formula: `$${commissionBaseAmount.toFixed(2)} (${base}) × ${rate}%`,
    };
  }
  if (type === 'flat_fee') {
    return { type, rate, amount: roundMoney(rate), formula: `Flat $${rate.toFixed(2)}` };
  }
  if (type === 'per_mile') {
    const amount = roundMoney(miles * rate);
    return { type, rate, amount, formula: `${miles} mi × $${rate.toFixed(2)}` };
  }

  return { type, rate, amount: 0, formula: 'Unknown commission type' };
}

/** Enrich a load patch with dispatcher commission when assigning a dispatcher. */
export function withDispatcherCommission(
  loadOrPatch: Partial<Load>,
  dispatcher: Employee | undefined | null
): Partial<Load> {
  if (!dispatcher) return loadOrPatch;
  const assignment = getDispatcherAssignmentFields(dispatcher);
  const merged: Partial<Load> = {
    ...loadOrPatch,
    dispatcherId: assignment.dispatcherId,
    dispatcherName: assignment.dispatcherName,
  };
  if (!merged.dispatcherCommissionType && assignment.dispatcherCommissionType) {
    merged.dispatcherCommissionType = assignment.dispatcherCommissionType;
  }
  if (!(merged.dispatcherCommissionRate && merged.dispatcherCommissionRate > 0) && assignment.dispatcherCommissionRate > 0) {
    merged.dispatcherCommissionRate = assignment.dispatcherCommissionRate;
  }
  // Recalculate amount when we have type+rate
  const tempLoad = { ...loadOrPatch, ...merged } as Load;
  const resolved = resolveDispatcherCommission(tempLoad, dispatcher);
  if (resolved.amount > 0) {
    merged.dispatcherCommissionAmount = resolved.amount;
    merged.dispatcherCommissionType = resolved.type;
    merged.dispatcherCommissionRate = resolved.rate;
  }
  return merged;
}

/** Statuses that count as completed revenue loads in reports. */
// Owner rule: revenue counts from Delivered, not while the load is in transit.
export const REVENUE_LOAD_STATUSES: LoadStatus[] = [
  LoadStatus.Delivered,
  LoadStatus.DeliveredWithBOL,
  LoadStatus.Invoiced,
  LoadStatus.Paid,
  LoadStatus.Completed,
];

/**
 * Loads whose miles count (IRP state miles, unit miles, MPG): the revenue
 * statuses plus In transit, which files by pickup date (owner rule).
 */
export const MILES_LOAD_STATUSES: LoadStatus[] = [...REVENUE_LOAD_STATUSES, LoadStatus.InTransit];
export function isMilesLoadStatus(status?: string): boolean {
  return !!status && MILES_LOAD_STATUSES.includes(status as LoadStatus);
}

export function isRevenueLoadStatus(status?: string): boolean {
  return !!status && REVENUE_LOAD_STATUSES.includes(status as LoadStatus);
}

/**
 * Loads that count in P&L money: revenue statuses plus TONU (billed to the
 * customer; the driver's share follows the driver's TONU setting). Not used
 * for miles: a TONU truck did not run the load.
 */
export function isFinancialRevenueLoad(load: Partial<Load>): boolean {
  return isRevenueLoadStatus(load.status) || load.status === LoadStatus.TONU;
}

/** Coerce load miles (handles string/number and common aliases). */
export function getLoadMiles(load: Partial<Load> & { totalMiles?: number; distance?: number }): number {
  if (isTonuLoad(load)) return 0;
  const raw = load.miles ?? load.totalMiles ?? load.distance ?? 0;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Accessorial earnings on a load (detention, layover, lumper, TONU, other). */
export function getLoadAccessorials(load: Partial<Load>): number {
  return roundMoney(
    coerceMoney(load.detentionAmount) +
      coerceMoney(load.layoverAmount) +
      coerceMoney(load.lumperFee ?? load.lumperAmount) +
      coerceMoney(load.tonuFee) +
      coerceMoney(load.otherAccessorials)
  );
}

/** Revenue used by report breakdowns; broker-paid lumper is not billed. */
export function roundFactoringFee(amount: number, percent: number): number {
  return roundMoney(amount * (percent / 100));
}

/** Company lumper cost, once per load even when an expense row exists. */
/** Lumper cost the company bears for one load: not broker-paid, and not already an expense row. */
export function getLumperCostForLoad(load: Load, expenses: Expense[]): number {
  if ((load.lumperPaidBy || 'company') === 'broker') return 0;
  const hasExpense = (expenses || []).some(exp => {
    if (String(exp.loadId || '') !== String(load.id)) return false;
    // Only an expense the P&L actually counts replaces the load's lumper charge: not
    // pending (not approved yet), rejected, deleted or void, and a positive amount.
    if (['pending', 'rejected', 'deleted', 'void'].includes(String(exp.status || ''))) return false;
    if (coerceMoney(exp.amount) <= 0) return false;
    if ((exp.paidBy || 'company') !== 'company') return false;
    return `${exp.type || ''} ${exp.category || ''}`.toLowerCase().includes('lumper');
  });
  return hasExpense ? 0 : getLumperAmount(load);
}

export function getCompanyPaidLumperCost(loads: Load[], expenses: Expense[]): number {
  return roundMoney((loads || []).reduce((sum, load) => {
    if ((load.lumperPaidBy || 'company') !== 'company') return sum;
    const hasExpense = (expenses || []).some(exp => String(exp.loadId || '') === String(load.id) &&
      `${exp.type || ''} ${exp.category || ''}`.toLowerCase().includes('lumper'));
    return sum + (hasExpense ? 0 : getLumperAmount(load));
  }, 0));
}

export function getReportingRevenue(load: Partial<Load>): number {
  return roundMoney(getLoadRevenue(load) - (load.lumperPaidBy === 'broker' ? getLumperAmount(load) : 0));
}

export function getLoadFsc(load: Partial<Load> & { fuelSurcharge?: number }): number {
  return coerceMoney(load.fscAmount ?? load.fuelSurcharge);
}

/** Booked grand total rebuilt from parts (P&L formula). */
export function calculateLoadGrandTotal(load: Partial<Load>): number {
  if (isTonuLoad(load)) return calculateTonuBillTotal(load);
  return roundMoney(coerceMoney(load.rate) + getLoadFsc(load) + getLoadAccessorials(load));
}

/**
 * Owner rule: a TONU load bills only the TONU fee plus detention and layover,
 * not linehaul or FSC. With no TONU fee entered, the rate is the TONU charge.
 */
export function calculateTonuBillTotal(load: Partial<Load>): number {
  const fee = coerceMoney(load.tonuFee);
  const base = fee > 0 ? fee : coerceMoney(load.rate);
  return roundMoney(base + coerceMoney(load.detentionAmount) + coerceMoney(load.layoverAmount));
}

/**
 * Booked load revenue for reports/dashboard.
 * Prefers stored grandTotal when present; otherwise rate + FSC + accessorials.
 */
export function getLoadRevenue(load: Partial<Load>): number {
  if (isTonuLoad(load)) return calculateTonuBillTotal(load);
  const stored = coerceMoney(load.grandTotal);
  if (stored > 0) return roundMoney(stored);
  const computed = calculateLoadGrandTotal(load);
  if (computed > 0) return computed;
  return roundMoney(coerceMoney(load.rate));
}

/** TONU earned at pickup stays there through billing. Other delivered loads use delivery. */
export function getLoadBusinessDate(load: Partial<Load>): Date | null {
  const status = String(load.status || '').toLowerCase();
  const delivered = !isTonuLoad(load) && ['delivered', 'delivered_with_bol', 'invoiced', 'paid', 'completed'].includes(status);
  const raw = delivered ? (load.deliveryDate || load.pickupDate) : (load.pickupDate || load.deliveryDate);
  if (!raw) return null;
  return tryParseDateOnlyLocal(String(raw));
}

/**
 * Date that files a load's miles in IRP / state-mile reports (owner rule):
 * an In Transit load has not delivered yet, so it files by pickup date;
 * other loads file by delivery date, else pickup.
 */
export function getLoadMilesDate(load: Partial<Load>): Date | null {
  if (isTonuLoad(load)) return null;
  const inTransit = String(load.status || '').toLowerCase() === 'in_transit';
  const raw = inTransit ? (load.pickupDate || load.deliveryDate) : (load.deliveryDate || load.pickupDate);
  return raw ? tryParseDateOnlyLocal(String(raw)) : null;
}

/** Inclusive local calendar-month bounds. */
export function getMonthDateRange(ref: Date = new Date()): { start: Date; end: Date } {
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
  return { start, end };
}

export function sumBookedRevenue(loads: Load[]): number {
  return roundMoney(loads.reduce((sum, load) => sum + getLoadRevenue(load), 0));
}

export function filterRevenueLoadsInPeriod(
  loads: Load[],
  periodStart: Date,
  periodEnd: Date
): Load[] {
  return loads.filter(load => {
    if (!isFinancialRevenueLoad(load)) return false;
    const businessDate = getLoadBusinessDate(load);
    if (!businessDate) return false;
    return businessDate >= periodStart && businessDate <= periodEnd;
  });
}

/**
 * Company P&L expense recognition:
 * - exclude pending and rejected
 * - exclude non-positive amounts
 * - company / tracked_only / unset paidBy only
 * - exclude O/O pass-through (fuel, insurance, toll, maintenance, ELD)
 */
export function isCompanyRecognizedExpense(
  exp: Expense,
  drivers: Driver[] = []
): boolean {
  if (exp.status === 'pending' || exp.status === 'rejected') return false;
  const amount = coerceMoney(exp.amount);
  if (amount <= 0) return false;

  if (exp.paidBy !== 'company' && exp.paidBy !== 'tracked_only' && exp.paidBy) {
    return false;
  }

  if (exp.driverId) {
    const driver = drivers.find(d => d.id === exp.driverId);
    const isOwnerOperator =
      driver?.employeeType === 'owner_operator' ||
      String(driver?.type || '').replace(/[^a-z]/gi, '').toLowerCase() === 'owneroperator';
    if (isOwnerOperator) {
      // Recovered from the driver's settlement: company has been made whole.
      if (exp.settlementId) return false;
      // Otherwise company-paid O/O costs remain company costs.
      return true;
    }
  }

  return true;
}

/**
 * Owner rule (month close): a cost the company paid for an owner operator and later took back
 * in a settlement counts as a cost in its own month, and the take-back counts in the month of
 * that settlement (its period end). A closed month never changes because of a later recovery.
 * In the same month the two cancel out, exactly as before.
 */
function isRecoveredOwnerOperatorCost(exp: Expense, drivers: Driver[]): boolean {
  if (!exp.settlementId || !exp.driverId) return false;
  if (exp.status === 'pending' || exp.status === 'rejected') return false;
  if (coerceMoney(exp.amount) <= 0) return false;
  if (exp.paidBy !== 'company' && exp.paidBy !== 'tracked_only' && exp.paidBy) return false;
  const driver = drivers.find(d => d.id === exp.driverId);
  return driver?.employeeType === 'owner_operator' ||
    String(driver?.type || '').replace(/[^a-z]/gi, '').toLowerCase() === 'owneroperator';
}

/**
 * The company expense rows of a period, for the P&L and every report: recognized expenses
 * dated in the period, recovered owner operator costs dated in the period, and a negative
 * "taken back" row for each recovery whose settlement ends in the period.
 * A recovery whose settlement is not in `settlements` keeps the old treatment (left out).
 */
export function periodCompanyExpenseRows(
  expenses: Expense[], drivers: Driver[], settlements: Settlement[], periodStart: Date | null, periodEnd: Date,
): Expense[] {
  const inPeriod = (value: unknown) => {
    const d = tryParseDateOnlyLocal(String(value || ''));
    return !!d && (!periodStart || d >= periodStart) && d <= periodEnd;
  };
  const byId = new Map((settlements || []).map(st => [st.id, st]));
  const rows: Expense[] = [];
  for (const exp of expenses || []) {
    const settlement = isRecoveredOwnerOperatorCost(exp, drivers) ? byId.get(String(exp.settlementId)) : undefined;
    if (settlement) {
      if (inPeriod(exp.date || exp.createdAt)) rows.push(exp);
      if (inPeriod(settlement.periodEnd)) {
        const taken = (settlement.recoveredExpenses || []).find(r => r.expenseId === exp.id);
        rows.push({
          ...exp,
          id: `${exp.id}#taken-back`,
          amount: -roundMoney(coerceMoney(taken?.amount ?? exp.amount)),
          date: String(settlement.periodEnd).slice(0, 10),
          description: `Taken back in ${settlement.settlementNumber || 'settlement'}: ${exp.description || exp.type || ''}`.trim(),
        });
      }
      continue;
    }
    if (isCompanyRecognizedExpense(exp, drivers) && inPeriod(exp.date || exp.createdAt)) rows.push(exp);
  }
  return rows;
}

/** Default factoring fee when no company / invoice historical rate is available. */
export const DEFAULT_FACTORING_FEE_PERCENT = 2.5;
let companyFactoringFeePercent = DEFAULT_FACTORING_FEE_PERCENT;
export function setCompanyFactoringFeePercent(value: number): void {
  const n = Number(value);
  companyFactoringFeePercent = Number.isFinite(n) && n > 0 ? Math.min(100, n) : DEFAULT_FACTORING_FEE_PERCENT;
}
/** Business model assumes 100% of revenue is factored. */
export const DEFAULT_FACTORING_COVERAGE_TARGET_PERCENT = 100;

export type FactoringAccrualResult = {
  /** Actual fees from factored invoices/loads + accrued estimate on unfactored revenue. */
  total: number;
  /** Fees recognized from factored invoices/loads (historical rate preserved). */
  actualFees: number;
  /** Accrued estimate on revenue still awaiting a factoring record. */
  accruedFees: number;
  factoredRevenue: number;
  unfactoredRevenue: number;
  totalRevenue: number;
  coveragePercent: number;
  coverageTargetPercent: number;
  belowCoverageTarget: boolean;
  defaultFeePercent: number;
  /** Fee allocated to each load, rounded to the cent. */
  byLoadId: Record<string, number>;
};

export type PeriodFinancials = {
  revenue: number;
  driverPay: number;
  operatingExpenses: number;
  factoringFees: number;
  factoringActualFees: number;
  factoringAccruedFees: number;
  factoredRevenue: number;
  unfactoredRevenue: number;
  factoringCoveragePercent: number;
  factoringCoverageTargetPercent: number;
  factoringBelowCoverageTarget: boolean;
  factoringDefaultPercent: number;
  dispatcherCost: number;
  dispatcherCostEstimated: boolean;
  netProfit: number;
  profitMargin: number;
  truckPayments: number;
  lumperCost: number;
  /** Weekly O/O insurance taken back in settlements; lowers company insurance cost. */
  ooInsuranceRecovered: number;
  revenueLoads: Load[];
};

/**
 * O/O weekly insurance deducted in driver settlements dated in the period
 * (the flat amount, not insurance expenses already linked to the settlement,
 * which leave the P&L on their own). Capped at the company insurance cost in
 * the period so insurance never goes below $0.
 */
export function calculateOOInsuranceRecovered(
  settlements: Settlement[],
  drivers: Driver[],
  expenses: Expense[],
  periodStart: Date,
  periodEnd: Date,
  companyInsuranceCost: number
): number {
  const isOO = (id?: string) => {
    const d = drivers.find(x => x.id === id);
    return d?.employeeType === 'owner_operator' || String(d?.type || '').replace(/[^a-z]/gi, '').toLowerCase() === 'owneroperator';
  };
  const byId = new Map(expenses.map(e => [e.id, e]));
  let total = 0;
  for (const s of settlements) {
    if (s.type !== 'driver' || s.status === 'void' || !isOO(s.driverId)) continue;
    const d = tryParseDateOnlyLocal(String(s.periodEnd || s.periodStart || '').slice(0, 10));
    if (!d || d < periodStart || d > periodEnd) continue;
    const linked = (s.recoveredExpenses || []).reduce((sum, r) => {
      const src = byId.get(r.expenseId);
      const type = String(src?.type || src?.category || '').toLowerCase();
      return type.includes('insurance') ? sum + (Number(r.amount) || 0) : sum;
    }, 0);
    total += Math.max(0, (Number(s.deductions?.insurance) || 0) - linked);
  }
  return roundMoney(Math.min(total, Math.max(0, companyInsuranceCost)));
}

/**
 * Shared period P&L used by Dashboard / Analytics / Company Overview.
 * Revenue = booked grand total (rate + FSC + accessorials) for revenue-status loads.
 */
export function calculatePeriodFinancials(input: {
  loads: Load[];
  expenses: Expense[];
  settlements: Settlement[];
  invoices: Invoice[];
  factoringCompanies?: Array<{ id: string; feePercentage?: number }>;
  drivers: Driver[];
  /** All employees (drivers + dispatchers) — used for dispatcher commission accrual */
  employees?: Employee[];
  periodStart: Date;
  periodEnd: Date;
  trucks?: Array<{ monthlyPayment?: number; purchaseDate?: string; leaseStartDate?: string; loanStartDate?: string; createdAt?: string }>;
  invoiceFeesByLoad?: InvoiceFeesByLoad;
  defaultFactoringFeePercent?: number;
  /** Company setting: estimate the factoring fee on loads not factored yet (default true). */
  accrueUnfactoredFactoring?: boolean;
  today?: Date;
}): PeriodFinancials {
  const {
    loads,
    expenses,
    settlements,
    invoices,
    factoringCompanies = [],
    drivers,
    employees = drivers as unknown as Employee[],
    periodStart,
    periodEnd,
    trucks = [],
    defaultFactoringFeePercent,
    today = new Date(),
  } = input;

  const revenueLoads = filterRevenueLoadsInPeriod(loads, periodStart, periodEnd);
  const brokerLumper = roundMoney(revenueLoads.reduce((sum, load) =>
    (load.lumperPaidBy === 'broker' ? sum + getLumperAmount(load) : sum), 0));
  const revenue = roundMoney(sumBookedRevenue(revenueLoads) - brokerLumper);
  const driverPay = calculateAccruedDriverPay(revenueLoads, settlements, drivers).total;

  const periodCompanyExpenses = periodCompanyExpenseRows(expenses, drivers, settlements, periodStart, periodEnd);
  const insuranceCost = periodCompanyExpenses
    .filter(exp => String(exp.type || exp.category || '').toLowerCase().includes('insurance'))
    .reduce((sum, exp) => sum + coerceMoney(exp.amount), 0);
  const ooInsuranceRecovered = calculateOOInsuranceRecovered(settlements, drivers, expenses, periodStart, periodEnd, insuranceCost);
  const operatingExpenses = roundMoney(
    periodCompanyExpenses.reduce((sum, exp) => sum + coerceMoney(exp.amount), 0) - ooInsuranceRecovered
  );

  const lumperCost = roundMoney(revenueLoads.reduce((sum, load) => sum + getLumperCostForLoad(load, expenses), 0));
  const truckPayments = calculateTruckPaymentsForPeriod(trucks, periodStart, periodEnd, today);
  const factoring = calculateFactoringAccrual(revenueLoads, invoices, factoringCompanies, {
    invoiceFeesByLoad: input.invoiceFeesByLoad ?? getInvoiceFeeAllocations(loads, invoices, factoringCompanies),
    defaultFeePercent: defaultFactoringFeePercent,
    accrueUnfactored: input.accrueUnfactoredFactoring,
  });
  const accruedDispatcher = calculateAccruedDispatcherCommission(
    revenueLoads,
    settlements,
    employees
  );
  const dispatcherCost = accruedDispatcher.total;

  const totalOperatingExpenses = roundMoney(operatingExpenses + lumperCost + truckPayments);
  const netProfit = roundMoney(
    revenue - totalOperatingExpenses - factoring.total - dispatcherCost - driverPay
  );
  const profitMargin = revenue > 0 ? roundMoney((netProfit / revenue) * 100) : 0;

  return {
    revenue,
    driverPay,
    operatingExpenses: totalOperatingExpenses,
    factoringFees: factoring.total,
    factoringActualFees: factoring.actualFees,
    factoringAccruedFees: factoring.accruedFees,
    factoredRevenue: factoring.factoredRevenue,
    unfactoredRevenue: factoring.unfactoredRevenue,
    factoringCoveragePercent: factoring.coveragePercent,
    factoringCoverageTargetPercent: factoring.coverageTargetPercent,
    factoringBelowCoverageTarget: factoring.belowCoverageTarget,
    factoringDefaultPercent: factoring.defaultFeePercent,
    dispatcherCost,
    dispatcherCostEstimated: accruedDispatcher.isEstimated,
    netProfit,
    profitMargin,
    truckPayments,
    lumperCost,
    ooInsuranceRecovered,
    revenueLoads,
  };
}

function invoiceLoadIds(invoice: Invoice): string[] {
  const ids = new Set<string>();
  if (invoice.loadId) ids.add(invoice.loadId);
  (invoice.loadIds || []).forEach(id => ids.add(id));
  return Array.from(ids);
}

/**
 * Per-load factoring fee. Never copies the full invoice/transaction fee onto a load.
 * Recomputes from load revenue × % when stored fee looks like a duplicated invoice total.
 */
export function resolveLoadFactoringFee(
  load: Load,
  invoice?: Invoice | null,
  factoringCompanies: Array<{ id: string; feePercentage?: number }> = []
): number {
  const revenue = getLoadRevenue(load);
  if (revenue <= 0) return 0;

  let pct =
    load.factoringFeePercent ||
    invoice?.factoringFeePercent ||
    0;
  if ((!pct || pct <= 0) && (load.factoringCompanyId || invoice?.factoringCompanyId)) {
    const companyId = load.factoringCompanyId || invoice?.factoringCompanyId;
    const company = factoringCompanies.find(fc => fc.id === companyId);
    pct = company?.feePercentage || 0;
  }
  if (!pct || pct <= 0) pct = DEFAULT_FACTORING_FEE_PERCENT;
  // Guard nonsense percents
  if (pct < 0) pct = 0;
  if (pct > 100) pct = 100;

  if (invoice?.isFactored && invoiceLoadIds(invoice).includes(load.id)) {
    return allocateInvoiceFee(invoice, [{ loadId: load.id, revenue }], pct)[0].amount;
  }
  // Always compute from amount × %. Never trust stored fees — corrupt data often
  // stamps the full invoice fee onto every load (e.g. $3,217.50 × 60).
  const computed = roundMoney(revenue * (pct / 100));
  const stored = Number(load.factoringFee) || 0;
  if (stored > 0 && Math.abs(stored - computed) < 0.02) return stored;
  return computed;
}

/** Resolve the configured default factoring % (company fee, else 2.5%). */
export function resolveDefaultFactoringPercent(
  factoringCompanies: Array<{ feePercentage?: number }> = []
): number {
  const withFee = factoringCompanies.find(fc => Number(fc.feePercentage) > 0);
  let pct = Number(withFee?.feePercentage);
  if (!Number.isFinite(pct) || pct <= 0) pct = companyFactoringFeePercent;
  if (pct > 100) pct = 100;
  return pct;
}

function buildFactoredInvoiceByLoadId(invoices: Invoice[]): Map<string, Invoice> {
  const invoiceByLoadId = new Map<string, Invoice>();
  invoices.forEach(invoice => {
    if (!invoice.isFactored) return;
    invoiceLoadIds(invoice).forEach(id => {
      if (!invoiceByLoadId.has(id)) invoiceByLoadId.set(id, invoice);
    });
  });
  return invoiceByLoadId;
}

/** Compute once, before search, month, company and truck filters are applied. */
export function getInvoiceFeeAllocations(
  loads: Load[],
  invoices: Invoice[],
  factoringCompanies: Array<{ id: string; feePercentage?: number }> = []
): InvoiceFeesByLoad {
  const fees = new Map<string, number>();
  const byId = new Map(loads.map(l => [l.id, l]));
  for (const invoice of invoices) {
    if (!invoice.isFactored) continue;
    const siblings = invoiceLoadIds(invoice).map(id => byId.get(id)).filter((l): l is Load => !!l);
    if (!siblings.length) continue;
    const company = factoringCompanies.find(fc => fc.id === invoice.factoringCompanyId);
    const pct = invoice.factoringFeePercent || company?.feePercentage || siblings[0].factoringFeePercent
      || resolveDefaultFactoringPercent(factoringCompanies);
    const linked = siblings.map(l => ({ loadId: l.id, revenue: getLoadRevenue(l) }));
    for (const { loadId, amount } of allocateInvoiceFee(invoice, linked, pct)) {
      if (!fees.has(loadId)) fees.set(loadId, amount);
    }
  }
  return fees;
}

/** Actual fees exclude unfactored loads and orphan invoices. */
export function calculateActualFactoringFees(
  loads: Load[],
  invoices: Invoice[],
  factoringCompanies: Array<{ id: string; feePercentage?: number }> = []
): number {
  return calculateFactoringAccrual(loads, invoices, factoringCompanies, { accrueUnfactored: false }).actualFees;
}

/**
 * BUG-019: P&L factoring accrual.
 * - Actual fees from factored invoices/loads (historical rate preserved).
 * - Accrue default % against revenue still awaiting a factoring record.
 * - Never double-count: each load is either actual or accrued, not both.
 * - Warn when factored coverage is below the configured target (default 100%).
 */
export function calculateFactoringAccrual(
  loads: Load[],
  invoices: Invoice[],
  factoringCompanies: Array<{ id: string; feePercentage?: number }> = [],
  opts?: { invoiceFeesByLoad?: InvoiceFeesByLoad; coverageTargetPercent?: number; defaultFeePercent?: number; accrueUnfactored?: boolean }
): FactoringAccrualResult {
  const defaultFeePercent =
    opts?.defaultFeePercent ?? resolveDefaultFactoringPercent(factoringCompanies);
  const coverageTargetPercent =
    opts?.coverageTargetPercent ?? DEFAULT_FACTORING_COVERAGE_TARGET_PERCENT;

  const invoiceByLoadId = buildFactoredInvoiceByLoadId(invoices);
  const factoredLoads: Load[] = [];
  const unfactoredLoads: Load[] = [];

  loads.forEach(load => {
    const invoice = invoiceByLoadId.get(load.id);
    if (load.isFactored || invoice?.isFactored) {
      factoredLoads.push(load);
    } else {
      unfactoredLoads.push(load);
    }
  });

  const brokerLumper = (items: Load[]) => roundMoney(items.reduce((sum, load) =>
    (load.lumperPaidBy === 'broker' ? sum + getLumperAmount(load) : sum), 0));
  const factoredRevenue = roundMoney(sumBookedRevenue(factoredLoads) - brokerLumper(factoredLoads));
  const unfactoredRevenue = roundMoney(sumBookedRevenue(unfactoredLoads) - brokerLumper(unfactoredLoads));
  const totalRevenue = roundMoney(factoredRevenue + unfactoredRevenue);
  const allocations = opts?.invoiceFeesByLoad ?? getInvoiceFeeAllocations(loads, invoices, factoringCompanies);
  const byLoadId: Record<string, number> = {};
  let actualCents = 0;
  for (const load of factoredLoads) {
    const fee = allocations.get(load.id) ?? resolveLoadFactoringFee(load, invoiceByLoadId.get(load.id), factoringCompanies);
    const cents = Math.round(fee * 100);
    byLoadId[load.id] = cents / 100;
    actualCents += cents;
  }
  const actualFees = actualCents / 100;
  let accruedFees = 0;
  // Company setting "factor every load" (default on): loads not factored yet carry the
  // default fee as an estimate. Off: a load not factored costs no factoring fee.
  const accrueUnfactored = opts?.accrueUnfactored !== false;
  unfactoredLoads.forEach(load => {
    const revenue = roundMoney(getLoadRevenue(load) - (load.lumperPaidBy === 'broker' ? getLumperAmount(load) : 0));
    const fee = accrueUnfactored ? roundMoney(revenue * (defaultFeePercent / 100)) : 0;
    byLoadId[load.id] = fee;
    accruedFees = roundMoney(accruedFees + fee);
  });
  const total = roundMoney(actualFees + accruedFees);
  const coveragePercent =
    totalRevenue > 0 ? roundMoney((factoredRevenue / totalRevenue) * 100) : 100;
  const belowCoverageTarget = coveragePercent + 0.005 < coverageTargetPercent;

  return {
    total,
    actualFees,
    accruedFees,
    factoredRevenue,
    unfactoredRevenue,
    totalRevenue,
    coveragePercent,
    coverageTargetPercent,
    belowCoverageTarget,
    defaultFeePercent,
    byLoadId,
  };
}

/**
 * Factoring fees for period loads: actual + accrued estimate (no double-count).
 * Prefer calculateFactoringAccrual when the UI needs coverage / breakdown.
 */
export function calculateFactoringFees(
  loads: Load[],
  invoices: Invoice[],
  factoringCompanies: Array<{ id: string; feePercentage?: number }> = []
): number {
  return calculateFactoringAccrual(loads, invoices, factoringCompanies).total;
}

/** Loads that are factored either on the load record or via a factored invoice. */
export function getFactoredLoads(
  loads: Load[],
  invoices: Invoice[],
  invoiceFeesByLoad: InvoiceFeesByLoad = getInvoiceFeeAllocations(loads, invoices)
): Array<{ load: Load; invoice?: Invoice }> {
  const byLoadId = new Map<string, { load: Load; invoice?: Invoice }>();

  loads.forEach(load => {
    if (load.isFactored) {
      const invoice = invoices.find(
        inv => inv.loadIds?.includes(load.id) || inv.loadId === load.id
      );
      const fee = invoiceFeesByLoad.get(load.id) ?? resolveLoadFactoringFee(load, invoice);
      byLoadId.set(load.id, {
        load: { ...load, factoringFee: fee },
        invoice,
      });
    }
  });

  invoices.forEach(invoice => {
    if (!invoice.isFactored) return;
    invoiceLoadIds(invoice).forEach(loadId => {
      if (byLoadId.has(loadId)) return;
      const load = loads.find(l => l.id === loadId);
      if (load) {
        const enriched: Load = {
          ...load,
          isFactored: true,
          factoringCompanyId: load.factoringCompanyId || invoice.factoringCompanyId,
          factoringCompanyName: load.factoringCompanyName || invoice.factoringCompanyName,
          factoringFeePercent: load.factoringFeePercent || invoice.factoringFeePercent,
          factoredDate: load.factoredDate || invoice.factoredDate,
        };
        byLoadId.set(loadId, {
          load: {
            ...enriched,
            factoringFee: invoiceFeesByLoad.get(loadId) ?? resolveLoadFactoringFee(enriched, invoice),
          },
          invoice,
        });
      }
    });
  });

  return Array.from(byLoadId.values());
}

export interface ResolvedDriverPayment {
  type: PaymentType;
  perMileRate: number;
  /** Fraction 0–1 for percentage pay */
  percentageFraction: number;
  /** Display percent 0–100 */
  percentageDisplay: number;
  flatRate: number;
}

/** Owner driver applies only to a Company driver; the box is ignored on an owner operator. */
export function isOwnerDriver(driver?: { type?: string; payment?: { ownerDriver?: boolean } } | null): boolean {
  return !!driver?.payment?.ownerDriver && driver.type !== 'OwnerOperator' && driver.type !== 'owner_operator';
}

/** Older owner-driver loads can have a mileage or flat amount saved at delivery. */
export function shouldRefreshOwnerPay(load: Load, driver?: Driver): boolean {
  return isOwnerDriver(driver) && !load.settlementId && !isTonuLoad(load);
}

/** Display corrected owner pay for earned, unsettled loads without changing the stored snapshot. */
export function displayedDriverGross(load: Load, driver?: Driver): number | undefined {
  if (isFinancialRevenueLoad(load) && shouldRefreshOwnerPay(load, driver)) return calculateDriverPay(load, driver);
  return load.driverTotalGross;
}

/**
 * Resolve driver pay type/rate from payment.* with legacy field fallbacks.
 * Heuristic: rateOrSplit ≤ 2 without an explicit % type → $/mi (e.g. 0.65).
 * rateOrSplit > 2 → percent (e.g. 65 or 88).
 */
export function resolveDriverPayment(driver: Driver): ResolvedDriverPayment {
  if (isOwnerDriver(driver)) {
    return { type: 'percentage', perMileRate: 0, percentageFraction: 1, percentageDisplay: 100, flatRate: 0 };
  }
  const payment = driver.payment;
  const explicitType = payment?.type;
  const perMileRate = Number(payment?.perMileRate) || 0;
  const flatRate = Number(payment?.flatRate) || 0;

  const paymentPct =
    payment?.percentage !== undefined && payment.percentage !== null
      ? Number(payment.percentage)
      : NaN;
  const legacyPct =
    driver.payPercentage !== undefined && driver.payPercentage !== null
      ? Number(driver.payPercentage)
      : NaN;

  const legacy = Number(driver.rateOrSplit ?? driver.payRate);
  const hasLegacy = Number.isFinite(legacy) && legacy > 0;

  if (explicitType === 'per_mile' || (!explicitType && perMileRate > 0)) {
    const rate = perMileRate > 0 ? perMileRate : (hasLegacy && legacy <= 2 ? legacy : 0);
    return { type: 'per_mile', perMileRate: rate, percentageFraction: 0, percentageDisplay: 0, flatRate: 0 };
  }

  if (explicitType === 'flat_rate') {
    return { type: 'flat_rate', perMileRate: 0, percentageFraction: 0, percentageDisplay: 0, flatRate };
  }

  if (explicitType === 'percentage' || driver.type === 'OwnerOperator') {
    // payment.percentage is always percentage points (70 = 70%, 1 = 1%).
    // Legacy payPercentage/rateOrSplit may still hold a fraction such as 0.88.
    const pctFraction = Number.isFinite(paymentPct)
      ? (paymentPct <= 1 ? paymentPct : paymentPct / 100)
      : Number.isFinite(legacyPct)
        ? (legacyPct > 1 ? legacyPct / 100 : legacyPct)
        : (hasLegacy ? (legacy > 1 ? legacy / 100 : legacy) : 0);
    return {
      type: 'percentage',
      perMileRate: 0,
      percentageFraction: pctFraction,
      percentageDisplay: pctFraction * 100,
      flatRate: 0,
    };
  }

  // Infer from legacy fields when payment.type is missing
  const inferredPct = Number.isFinite(paymentPct) ? paymentPct : legacyPct;
  if (Number.isFinite(inferredPct) && inferredPct > 0) {
    const pct = inferredPct > 1 ? inferredPct / 100 : inferredPct;
    return {
      type: 'percentage',
      perMileRate: 0,
      percentageFraction: pct,
      percentageDisplay: pct * 100,
      flatRate: 0,
    };
  }

  if (hasLegacy) {
    // ≤ 2 → typical per-mile; > 2 → percent points
    if (legacy <= 2) {
      return { type: 'per_mile', perMileRate: legacy, percentageFraction: 0, percentageDisplay: 0, flatRate: 0 };
    }
    const pct = legacy / 100;
    return {
      type: 'percentage',
      perMileRate: 0,
      percentageFraction: pct,
      percentageDisplay: legacy,
      flatRate: 0,
    };
  }

  return { type: 'per_mile', perMileRate: 0, percentageFraction: 0, percentageDisplay: 0, flatRate: 0 };
}

export function formatDriverPayRate(driver: Driver): string {
  const pay = resolveDriverPayment(driver);
  if (pay.type === 'per_mile') {
    return `$${pay.perMileRate.toFixed(2)}/mi`;
  }
  if (pay.type === 'percentage') {
    return `${pay.percentageDisplay.toFixed(pay.percentageDisplay % 1 === 0 ? 0 : 2)}%`;
  }
  if (pay.type === 'flat_rate') {
    return `$${pay.flatRate.toFixed(2)}/load`;
  }
  return '-';
}

/**
 * Calculate driver pay for a load based on driver's payment profile
 * 
 * PRIORITY ORDER:
 * 1. Use stored driverTotalGross from load (most accurate - calculated at delivery)
 * 2. Use stored driverBasePay + accessorials from load
 * 3. Calculate from driver's payment profile
 * 
 * NO HARDCODED FALLBACKS - If driver profile is missing, returns 0
 * 
 * @param load - The load to calculate pay for
 * @param driver - The driver assigned to the load
 * @returns Driver pay amount (0 if profile missing)
 */
export function calculateDriverPay(load: Load, driver?: Driver): number {
  if (!driver) return 0;

  if (shouldRefreshOwnerPay(load, driver)) return computeStoredDriverPayFields(load, driver).driverTotalGross;

  // PRIORITY 1: Use stored driver pay from load (most accurate)
  if (load.driverTotalGross !== undefined && load.driverTotalGross > 0) {
    return load.driverTotalGross;
  }

  // PRIORITY 2: Use stored base pay + accessorials
  if (load.driverBasePay !== undefined && load.driverBasePay > 0) {
    return load.driverBasePay + (load.driverDetentionPay || 0) + (load.driverLayoverPay || 0);
  }

  if (isTonuWithoutStoredPay(load)) return calculateTonuOnlyPay(load, driver);

  // PRIORITY 3: Calculate from resolved payment profile
  const loadRate = getLoadRevenue(load);
  const loadMiles = getLoadMiles(load);
  const pay = resolveDriverPayment(driver);

  if (pay.type === 'per_mile') {
    if (pay.perMileRate <= 0) {
      console.warn(`[BUSINESS LOGIC] Driver ${driver.firstName} ${driver.lastName} has no per-mile rate configured. Pay = 0.`);
      return 0;
    }
    return loadMiles * pay.perMileRate;
  }

  if (pay.type === 'percentage') {
    if (pay.percentageFraction <= 0) {
      console.warn(`[BUSINESS LOGIC] Driver ${driver.firstName} ${driver.lastName} has no pay percentage configured. Pay = 0.`);
      return 0;
    }
    const base = getDriverPercentageBaseAmount(load, driver) * pay.percentageFraction;
    const passThrough = (Number(load.detentionAmount) || 0) + (Number(load.layoverAmount) || 0) + driverTonuFee(load, driver);
    return roundMoney(base + passThrough);
  }

  if (pay.type === 'flat_rate') {
    if (pay.flatRate <= 0) {
      console.warn(`[BUSINESS LOGIC] Driver ${driver.firstName} ${driver.lastName} has no flat rate configured. Pay = 0.`);
      return 0;
    }
    return pay.flatRate;
  }

  console.warn(`[BUSINESS LOGIC] Driver ${driver.firstName} ${driver.lastName} (ID: ${driver.id}) has no payment configuration. Pay = 0.`);
  return 0;
}

/**
 * A TONU load, also after it was invoiced or paid (TONU can only move on to
 * Invoiced or Cancelled, so the status history keeps the TONU mark).
 */
export function isTonuLoad(load: Partial<Load>): boolean {
  const status = String(load.status || '');
  if (status === 'tonu') return true;
  if (!['invoiced', 'paid', 'completed'].includes(status)) return false;
  let tonu = false;
  for (const entry of load.statusHistory || []) {
    const s = String(entry?.status || '');
    if (s === 'tonu') tonu = true;
    else if (s === 'delivered' || s === 'delivered_with_bol' || s === 'in_transit' || s === 'dispatched') tonu = false;
  }
  return tonu;
}

/** TONU with no stored driver pay: driver gets the TONU fee only, plus pass-through accessorials. */
export function isTonuWithoutStoredPay(load: Load): boolean {
  return isTonuLoad(load) &&
    !(Number(load.driverTotalGross) > 0) &&
    !(Number(load.driverBasePay) > 0);
}

/** Driver setting: does the TONU fee go to the driver? Yes unless turned off. */
export function driverGetsTonu(driver?: Partial<Driver> | null): boolean {
  return driver?.payment?.tonuToDriver !== false;
}

/** TONU fee owed to this driver (0 when the company keeps TONU). */
export function driverTonuFee(load: Partial<Load>, driver?: Partial<Driver> | null): number {
  return driverGetsTonu(driver) ? (Number(load.tonuFee) || 0) : 0;
}

export function calculateTonuOnlyPay(load: Load, driver?: Partial<Driver> | null): number {
  return roundMoney(driverTonuFee(load, driver) + (Number(load.detentionAmount) || 0) + (Number(load.layoverAmount) || 0));
}

/**
 * Calculate driver base pay (before accessorials)
 */
export function calculateDriverBasePay(load: Load, driver?: Driver): number {
  if (!driver) return 0;

  // Use stored base pay if available
  if (load.driverBasePay !== undefined && load.driverBasePay > 0 && !shouldRefreshOwnerPay(load, driver)) {
    return load.driverBasePay;
  }

  const loadRate = getLoadRevenue(load);
  const loadMiles = getLoadMiles(load);
  const pay = resolveDriverPayment(driver);

  if (pay.type === 'per_mile') return loadMiles * pay.perMileRate;
  if (pay.type === 'percentage') return getDriverPercentageBaseAmount(load, driver) * pay.percentageFraction;
  if (pay.type === 'flat_rate') return pay.flatRate;
  return 0;
}

/**
 * Compute canonical stored driver pay fields for a load.
 * Percentage drivers: % of linehaul, plus FSC only when checked; detention/layover pass through once.
 * Per-mile / flat: base + detention + layover pass-through.
 */
export function computeStoredDriverPayFields(
  load: Load,
  driver?: Driver
): {
  driverBasePay: number;
  driverDetentionPay: number;
  driverLayoverPay: number;
  driverTotalGross: number;
} {
  if (!driver) {
    return {
      driverBasePay: 0,
      driverDetentionPay: 0,
      driverLayoverPay: 0,
      driverTotalGross: 0,
    };
  }

  if (isTonuLoad(load)) {
    // TONU: the fee once plus detention/layover, never linehaul pay.
    const tonuPay = driverTonuFee(load, driver);
    const det = coerceMoney(load.detentionAmount);
    const lay = coerceMoney(load.layoverAmount);
    return { driverBasePay: tonuPay, driverDetentionPay: det, driverLayoverPay: lay, driverTotalGross: roundMoney(tonuPay + det + lay) };
  }

  const pay = resolveDriverPayment(driver);
  const scratch: Load = {
    ...load,
    driverBasePay: undefined,
    driverTotalGross: undefined,
    driverDetentionPay: undefined,
    driverLayoverPay: undefined,
  };
  const driverBasePay = calculateDriverBasePay(scratch, driver);
  const driverDetentionPay = coerceMoney(load.detentionAmount);
  const driverLayoverPay = coerceMoney(load.layoverAmount);

  if (pay.type === 'percentage') {
    return {
      driverBasePay,
      driverDetentionPay,
      driverLayoverPay,
      driverTotalGross: roundMoney(driverBasePay + driverDetentionPay + driverLayoverPay),
    };
  }

  return {
    driverBasePay,
    driverDetentionPay,
    driverLayoverPay,
    driverTotalGross: roundMoney(driverBasePay + driverDetentionPay + driverLayoverPay),
  };
}

/**
 * Calculate settlement gross pay from loads
 */
export function calculateSettlementGrossPay(
  loads: Load[],
  driver: Driver,
  settlementLoads: Array<{ loadId: string; basePay?: number; detention?: number; layover?: number; tonu?: number }>
): number {
  let grossPay = 0;
  const payProfile = resolveDriverPayment(driver);

  settlementLoads.forEach(settlementLoad => {
    const load = loads.find(l => l.id === settlementLoad.loadId);
    if (!load) return;

    // Use settlement load values if available, otherwise calculate
    if (settlementLoad.basePay !== undefined) {
      grossPay += settlementLoad.basePay;
    } else {
      grossPay += calculateDriverBasePay(load, driver);
    }

    // Detention/layover/TONU are 100% pass-through for every pay type.
    grossPay += settlementLoad.detention || load.driverDetentionPay || 0;
    grossPay += settlementLoad.layover || load.driverLayoverPay || 0;
    grossPay += settlementLoad.tonu || load.tonuFee || 0;
  });

  return grossPay;
}

/** Driver-paid lumper is reimbursed, never gross pay or a deduction. */
export function calculateSettlementLumperReimbursement(loads: Load[]): number {
  return roundMoney((loads || []).reduce((sum, load) => {
    if ((load.lumperPaidBy || 'company') !== 'driver') return sum;
    return sum + getLumperAmount(load);
  }, 0));
}

/** Monthly lease/loan payments due on truck start date and the 1st of later months. */
export function calculateTruckPaymentsForPeriod(
  trucks: Array<{ monthlyPayment?: number; purchaseDate?: string; leaseStartDate?: string; loanStartDate?: string; createdAt?: string }>,
  periodStart: Date,
  periodEnd: Date,
  today: Date = new Date()
): number {
  let total = 0;
  const end = new Date(periodEnd.getFullYear(), periodEnd.getMonth(), periodEnd.getDate(), 23, 59, 59, 999);
  for (const truck of trucks || []) {
    const payment = coerceMoney(truck.monthlyPayment);
    if (payment <= 0) continue;
    const rawStart = truck.leaseStartDate || truck.loanStartDate || truck.purchaseDate || truck.createdAt;
    if (!rawStart) continue;
    const start = tryParseDateOnlyLocal(String(rawStart)) || new Date(rawStart);
    if (Number.isNaN(start.getTime())) continue;
    const effectiveEnd = new Date(Math.min(end.getTime(), new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999).getTime()));
    let guard = 0;
    for (let n = 0; guard < 600; n++) {
      const cursor = n === 0
        ? new Date(start.getFullYear(), start.getMonth(), start.getDate())
        : new Date(start.getFullYear(), start.getMonth() + n, 1);
      if (cursor > effectiveEnd) break;
      if (cursor >= periodStart) total += payment;
      guard++;
    }
  }
  return roundMoney(total);
}

/**
 * Calculate settlement total deductions
 * Includes `dispatch` (stored separately from `other`).
 * Does NOT treat TONU/layover/detention as deductions — those are earnings.
 */
export function calculateSettlementDeductions(settlement: Settlement): number {
  const deductions = settlement.deductions || {};

  const sum =
    (deductions.insurance || 0) +
    (deductions.ifta || 0) +
    (deductions.cashAdvance || 0) +
    (deductions.fuel || 0) +
    (deductions.dispatch || 0) +
    (deductions.trailer || 0) +
    (deductions.repairs || 0) +
    (deductions.parking || 0) +
    (deductions.form2290 || 0) +
    (deductions.eld || 0) +
    (deductions.toll || 0) +
    (deductions.irp || 0) +
    (deductions.ucr || 0) +
    (deductions.escrow || 0) +
    (deductions.occupationalAccident || 0) +
    (deductions.other || 0);

  return Math.round((sum + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate settlement net pay
 */
export function calculateSettlementNetPay(settlement: Settlement): number {
  const grossPay = settlement.grossPay || 0;
  const totalDeductions = calculateSettlementDeductions(settlement);
  const otherEarnings = (settlement.otherEarnings || []).reduce((sum, e) => sum + (e.amount || 0), 0);
  
  return grossPay + otherEarnings - totalDeductions;
}

/**
 * Calculate invoice total from loads
 */
export function calculateInvoiceTotal(loads: Load[]): number {
  return loads.reduce((sum, load) => sum + Math.round(getLoadRevenue(load) * 100), 0) / 100;
}

/**
 * Calculate invoice grand total (including taxes, fees, etc.)
 */
export function calculateInvoiceGrandTotal(invoice: Invoice): number {
  return invoice.amount || 0;
  // Future: Add tax, fees, discounts here if needed
}

/**
 * Calculate period revenue (filtered by delivery date)
 */
export function calculatePeriodRevenue(
  loads: Load[],
  periodStart: Date,
  periodEnd: Date,
  drivers: Driver[]
): number {
  const periodLoads = loads.filter(load => {
    const isDelivered = load.status === 'delivered' || load.status === 'completed';
    if (!isDelivered) return false;
    
    const deliveryDate = new Date(load.deliveryDate || load.pickupDate || '');
    if (isNaN(deliveryDate.getTime())) return false;
    return deliveryDate >= periodStart && deliveryDate <= periodEnd;
  });

  let totalRevenue = 0;
  periodLoads.forEach(load => {
    const grossAmount = load.grandTotal || load.rate || 0;
    if (load.driverId) {
      const driver = drivers.find(d => d.id === load.driverId);
      totalRevenue += calculateCompanyRevenue(grossAmount, driver);
    } else {
      totalRevenue += grossAmount;
    }
  });

  return totalRevenue;
}

export type AccruedDriverPayResult = {
  total: number;
  settled: number;
  unsettled: number;
  /** True when any load used an estimate (unsettled or settled without line pay). */
  isEstimated: boolean;
  byLoadId: Record<string, number>;
};

/**
 * Per-load driver pay for reporting:
 *   settled loads → settlement line pay (or estimate if line missing)
 *   unsettled loads → estimate from driver profile
 * Never drops unsettled loads just because some settlements exist.
 */
/** Unsettled load estimate with the settlement split: per-mile and flat add detention, layover and TONU at 100%. */
function estimateDriverLoadPay(load: Load, driver: Driver): number {
  const base = calculateDriverPay(load, driver);
  const hasStored = Number(load.driverTotalGross) > 0 || Number(load.driverBasePay) > 0;
  if (hasStored || isTonuWithoutStoredPay(load) || resolveDriverPayment(driver).type === 'percentage') return base;
  return roundMoney(base + (Number(load.detentionAmount) || 0) + (Number(load.layoverAmount) || 0) + driverTonuFee(load, driver));
}

export function calculateAccruedDriverPay(
  revenueLoads: Load[],
  settlements: Settlement[],
  drivers: Driver[]
): AccruedDriverPayResult {
  const settledLinePay = new Map<string, number>();

  settlements.forEach(settlement => {
    if (settlement.type === 'dispatcher') return;
    (settlement.loads || []).forEach(entry => {
      if (!entry.loadId) return;
      const pay =
        (Number(entry.basePay) || 0) +
        (Number(entry.detention) || 0) +
        (Number(entry.layover) || 0) +
        (Number(entry.tonu) || 0);
      if (pay > 0) {
        settledLinePay.set(entry.loadId, roundMoney(pay));
      }
    });
  });

  let settled = 0;
  let unsettled = 0;
  let isEstimated = false;
  const byLoadId: Record<string, number> = {};

  revenueLoads.forEach(load => {
    if (!load.driverId) return;
    const driver = drivers.find(d => d.id === load.driverId);
    if (!driver) return;

    const linePay = settledLinePay.get(load.id);
    const isSettled = !!(load.settlementId || (linePay !== undefined && linePay > 0));

    let pay = 0;
    if (isSettled && linePay !== undefined && linePay > 0) {
      pay = linePay;
      settled += pay;
    } else if (isSettled) {
      isEstimated = true;
      pay = estimateDriverLoadPay(load, driver);
      settled += pay;
    } else {
      isEstimated = true;
      pay = estimateDriverLoadPay(load, driver);
      unsettled += pay;
    }
    byLoadId[load.id] = pay;
  });

  return {
    total: roundMoney(settled + unsettled),
    settled: roundMoney(settled),
    unsettled: roundMoney(unsettled),
    isEstimated,
    byLoadId,
  };
}

/**
 * Calculate period driver pay (settled lines + estimates for unsettled loads).
 */
/** @deprecated Not used by any screen; the P&L uses calculatePeriodFinancials. */
export function calculatePeriodDriverPay(
  loads: Load[],
  settlements: Settlement[],
  periodStart: Date,
  periodEnd: Date,
  drivers: Driver[]
): number {
  // Same loads and local dates as the P&L (older copy counted only delivered and completed).
  const periodLoads = filterRevenueLoadsInPeriod(loads, periodStart, periodEnd).filter(load => !!load.driverId);

  return calculateAccruedDriverPay(periodLoads, settlements, drivers).total;
}

export type AccruedDispatcherCommissionResult = {
  total: number;
  settled: number;
  unsettled: number;
  /** True when any load used an estimate (unsettled or $0 settlement line). */
  isEstimated: boolean;
  /** Per-load amounts used in the accrual (settlement snapshot or estimate). */
  byLoadId: Record<string, number>;
};

/**
 * Per-load dispatcher commission for P&L / overview:
 *   settled loads with settlement line pay → locked snapshot (never double-count estimate)
 *   unsettled (or $0 settlement lines) → estimate from employee/load rate on gross revenue
 */
export function calculateAccruedDispatcherCommission(
  revenueLoads: Load[],
  settlements: Settlement[],
  employees: Employee[]
): AccruedDispatcherCommissionResult {
  const settledLinePay = new Map<string, number>();

  settlements.forEach(settlement => {
    if (settlement.type !== 'dispatcher') return;
    (settlement.loads || []).forEach(entry => {
      if (!entry.loadId) return;
      const pay = coerceMoney(entry.basePay) || coerceMoney(entry.dispatchFee);
      if (pay > 0) {
        settledLinePay.set(entry.loadId, roundMoney(pay));
      }
    });
  });

  let settled = 0;
  let unsettled = 0;
  let isEstimated = false;
  const byLoadId: Record<string, number> = {};

  revenueLoads.forEach(load => {
    if (!load.dispatcherId) return;
    const dispatcher =
      employees.find(e => e.id === load.dispatcherId) ||
      null;

    const linePay = settledLinePay.get(load.id);
    if (linePay !== undefined && linePay > 0) {
      settled += linePay;
      byLoadId[load.id] = linePay;
      return;
    }

    // Unsettled, or locked to a $0 settlement — estimate on gross base (not $0 lock)
    isEstimated = true;
    const recomputed = resolveDispatcherCommission(load, dispatcher, { ignoreStored: true }).amount;
    const estimated =
      recomputed > 0
        ? recomputed
        : resolveDispatcherCommission(load, dispatcher, { ignoreStored: false }).amount;
    unsettled += estimated;
    byLoadId[load.id] = estimated;
  });

  return {
    total: roundMoney(settled + unsettled),
    settled: roundMoney(settled),
    unsettled: roundMoney(unsettled),
    isEstimated,
    byLoadId,
  };
}

/**
 * Calculate period profit (revenue - driver pay - expenses)
 */
/** @deprecated Not used by any screen; use calculatePeriodFinancials (the P&L). */
export function calculatePeriodProfit(
  loads: Load[],
  expenses: Expense[],
  settlements: Settlement[],
  periodStart: Date,
  periodEnd: Date,
  drivers: Driver[]
): number {
  const revenue = calculatePeriodRevenue(loads, periodStart, periodEnd, drivers);
  const driverPay = calculatePeriodDriverPay(loads, settlements, periodStart, periodEnd, drivers);
  
  const companyExpenses = periodCompanyExpenseRows(expenses, drivers, settlements, periodStart, periodEnd);

  const totalExpenses = companyExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);

  return revenue - driverPay - totalExpenses;
}



/** Dispatcher commission for display: no dispatcher pay on TONU, else stored amount. */
export function getLoadDispatcherCommissionAmount(load: Load): number {
  if (isTonuLoad(load)) return 0;
  const stored = Number(load.dispatcherCommissionAmount) || 0;
  if (stored > 0) return stored;
  // Not stored yet: work it out from the load's own commission type and rate.
  return resolveDispatcherCommission(load).amount;
}

const DRIVER_PAY_FIELDS = ['rate', 'fscAmount', 'detentionAmount', 'layoverAmount', 'tonuFee', 'otherAccessorials', 'grandTotal', 'miles', 'status', 'driverId'] as const;

/**
 * Stored driver pay for a load edit. Pay follows the load: it is worked out
 * when a driver is set and again when the money, miles, status or driver
 * change, so a settlement never uses an old amount. Pay set in the edit
 * itself (the Edit Load form works it out) is kept as sent.
 */
export function driverPayForUpdate(
  oldLoad: Load,
  updates: Partial<Load>,
  nextLoad: Load,
  driver: Driver | undefined | null
): Partial<Load> {
  if (updates.driverTotalGross !== undefined || updates.driverBasePay !== undefined) return {};
  if (!nextLoad.driverId || !driver) return {};
  const changed = DRIVER_PAY_FIELDS.some(k => updates[k] !== undefined && String(updates[k]) !== String(oldLoad[k] ?? ''));
  const missing = !(Number(oldLoad.driverTotalGross) > 0);
  if (!changed && !missing) return {};
  return computeStoredDriverPayFields(nextLoad, driver);
}

const COMMISSION_MONEY_FIELDS = ['rate', 'fscAmount', 'detentionAmount', 'layoverAmount', 'lumperAmount', 'lumperFee', 'tonuFee', 'otherAccessorials', 'grandTotal', 'miles', 'status'] as const;

/**
 * Commission fields for a load edit. The stored amount follows the load: it is
 * worked out again when the money (or miles, or status) changes, and a new
 * dispatcher brings his own type and rate unless the edit sets them. An amount
 * set in the edit itself is kept as typed.
 */
export function dispatcherCommissionForUpdate(
  oldLoad: Load,
  updates: Partial<Load>,
  dispatcher: Employee | undefined | null
): Partial<Load> {
  if (updates.dispatcherCommissionAmount !== undefined) return {};
  const nextDispatcherId = updates.dispatcherId !== undefined ? updates.dispatcherId : oldLoad.dispatcherId;
  const dispatcherChanged = updates.dispatcherId !== undefined && updates.dispatcherId !== oldLoad.dispatcherId;
  const termsChanged = updates.dispatcherCommissionType !== undefined || updates.dispatcherCommissionRate !== undefined;
  const moneyChanged = COMMISSION_MONEY_FIELDS.some(k => updates[k] !== undefined && String(updates[k]) !== String(oldLoad[k] ?? ''));
  const missing = !oldLoad.dispatcherCommissionAmount && !!nextDispatcherId;
  if (!dispatcherChanged && !termsChanged && !moneyChanged && !missing) return {};
  if (!nextDispatcherId) return dispatcherChanged ? { dispatcherCommissionAmount: 0 } : {};
  const merged = { ...oldLoad, ...updates, dispatcherCommissionAmount: undefined } as Load;
  // New money without a new total in the edit: use the new total, not the stored old one.
  if (moneyChanged && updates.grandTotal === undefined) merged.grandTotal = calculateLoadGrandTotal(merged);
  if (dispatcherChanged && !termsChanged) {
    merged.dispatcherCommissionType = undefined;
    merged.dispatcherCommissionRate = undefined;
  }
  const resolved = resolveDispatcherCommission(merged, dispatcher, { ignoreStored: true });
  if (!resolved.type) return {};
  return {
    dispatcherCommissionType: resolved.type,
    dispatcherCommissionRate: resolved.rate,
    dispatcherCommissionAmount: resolved.amount,
  };
}

export function calculateOOInsuranceRecoveredByTruck(
  settlements: Settlement[],
  drivers: Driver[],
  expenses: Expense[],
  periodStart: Date,
  periodEnd: Date
): Record<string, number> {
  const byId = new Map(expenses.map(e => [e.id, e]));
  const out: Record<string, number> = {};
  for (const s of settlements) {
    if (s.type !== 'driver' || s.status === 'void') continue;
    const d = drivers.find(x => x.id === s.driverId);
    const isOO = d?.employeeType === 'owner_operator' || String(d?.type || '').replace(/[^a-z]/gi, '').toLowerCase() === 'owneroperator';
    if (!isOO || !d) continue;
    const end = tryParseDateOnlyLocal(String(s.periodEnd || s.periodStart || '').slice(0, 10));
    if (!end || end < periodStart || end > periodEnd) continue;
    const linked = (s.recoveredExpenses || []).reduce((sum, r) => {
      const src = byId.get(r.expenseId);
      return String(src?.type || src?.category || '').toLowerCase().includes('insurance') ? sum + (Number(r.amount) || 0) : sum;
    }, 0);
    const recovered = Math.max(0, (Number(s.deductions?.insurance) || 0) - linked);
    const truckId = d.currentTruckId || d.truckId;
    if (truckId) out[truckId] = roundMoney((out[truckId] || 0) + recovered);
  }
  return out;
}
