import { CompanyProfile, Load } from '../types';
import { getLoadBusinessDate } from './businessLogic';

export function monthKeyOf(value?: string | Date | null): string | null {
  if (!value) return null;
  let d: Date;
  if (value instanceof Date) d = value;
  else {
    const raw = String(value);
    d = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(Number(raw.slice(0,4)), Number(raw.slice(5,7)) - 1, Number(raw.slice(8,10)), 12)
      : new Date(raw);
  }
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function monthDisplayName(key: string): string {
  const [y,m] = key.split('-').map(Number);
  return `${MONTHS[(m || 1) - 1]} ${y}`;
}

export function isMonthClosed(profile: CompanyProfile | null | undefined, key: string | null): boolean {
  return !!key && !!profile?.closedMonths?.[key];
}

export function closedMonthMessage(key: string): string {
  return `${monthDisplayName(key)} is closed. An admin must reopen it first.`;
}

export function assertMonthOpen(profile: CompanyProfile | null | undefined, key: string | null): void {
  if (isMonthClosed(profile, key)) throw new Error(closedMonthMessage(key!));
}

export function loadMonthKey(load: Partial<Load>): string | null {
  return monthKeyOf(getLoadBusinessDate(load as Load)?.toISOString() || load.deliveryDate || load.pickupDate);
}

export function settlementMonthKey(settlement: { periodEnd?: string }): string | null {
  return monthKeyOf(settlement.periodEnd);
}

export function closedMonthForDate(profile: CompanyProfile | null | undefined, value?: string | Date | null): string | null {
  const key = monthKeyOf(value);
  return isMonthClosed(profile, key) ? key : null;
}

/**
 * In a closed month only the numbers that make up the month are locked:
 * money, dates, miles, driver, dispatcher and pay. Follow-up work that
 * happens later stays allowed: invoicing, payments, factoring funding,
 * settlement links, documents and notes.
 */
const LOAD_LOCKED_FIELDS = new Set([
  'rate', 'fscAmount', 'hasFSC', 'fscType', 'fscRate', 'detentionAmount', 'detentionHours', 'detentionRate', 'hasDetention',
  'layoverAmount', 'layoverDays', 'layoverRate', 'hasLayover', 'lumperAmount', 'lumperFee', 'lumperPaidBy', 'hasLumper',
  'tonuFee', 'hasTONU', 'otherAccessorials', 'totalAccessorials', 'grandTotal',
  'miles', 'stateMiles', 'pickupDate', 'deliveryDate', 'originState', 'destState',
  'driverId', 'driver2Id', 'truckId', 'dispatcherId', 'dispatcherCommissionType', 'dispatcherCommissionRate', 'dispatcherCommissionAmount',
  'driverBasePay', 'driverDetentionPay', 'driverLayoverPay', 'driverTotalGross', 'driver2PayType', 'driver2PayRate', 'driver2Earnings', 'totalDriverPay',
]);
/** Status moves that are normal after a month is closed (billing and payment). */
const STATUS_ALLOWED_AFTER_CLOSE = new Set(['delivered_with_bol', 'invoiced', 'paid', 'completed']);

export function loadUpdateIsLocked(oldLoad: Partial<Load>, updates: Partial<Load>): boolean {
  return Object.keys(updates).some(key => {
    const next = (updates as Record<string, unknown>)[key];
    const prev = (oldLoad as Record<string, unknown>)[key];
    if (key === 'status') return next !== prev && !STATUS_ALLOWED_AFTER_CLOSE.has(String(next));
    if (!LOAD_LOCKED_FIELDS.has(key)) return false;
    return JSON.stringify(next ?? null) !== JSON.stringify(prev ?? null);
  });
}

export function loadStatusChangeIsLocked(nextStatus: string): boolean {
  return !STATUS_ALLOWED_AFTER_CLOSE.has(String(nextStatus));
}

const EXPENSE_FREE_FIELDS = new Set(['settlementId', 'settlementNumber', 'notes', 'receipt', 'receiptUrl', 'updatedAt']);
/** Linking an expense to a settlement, or notes and receipts, stays allowed in a closed month. */
export function expenseUpdateIsLocked(updates: Record<string, unknown>): boolean {
  return Object.keys(updates).some(key => !EXPENSE_FREE_FIELDS.has(key));
}

/** Closed months among the given month keys, as display names ("January 2026"). */
export function closedMonthNames(profile: CompanyProfile | null | undefined, keys: string[]): string[] {
  return keys.filter(k => isMonthClosed(profile, k)).map(monthDisplayName);
}

/** Month keys ("2026-01") from the month of `begin` to the month of `end`, both local date-only strings. */
export function monthKeysBetween(begin: string, end: string): string[] {
  const a = monthKeyOf(begin); const b = monthKeyOf(end);
  if (!a || !b || a > b) return [];
  const out: string[] = [];
  let [y, m] = a.split('-').map(Number);
  for (let guard = 0; guard < 120; guard++) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    out.push(key);
    if (key === b) break;
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return out;
}
