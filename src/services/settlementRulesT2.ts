import { Driver, Expense, Load, Settlement } from '../types';

export type TaxType = 'w2' | '1099';

export const W2_TAX_RATES = {
  federal: 7.5,
  state: 2,
  socialSecurity: 6.2,
  medicare: 1.45,
} as const;

export type SettlementTaxes = {
  federal: number;
  state: number;
  socialSecurity: number;
  medicare: number;
  total: number;
};

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function calculateSettlementTaxes(
  grossPay: number,
  taxType: TaxType | undefined,
  driverType?: string
): SettlementTaxes {
  const w2 = taxType === 'w2' && driverType !== 'OwnerOperator' && driverType !== 'owner_operator';
  const gross = Math.max(0, Number(grossPay) || 0);
  const federal = w2 ? cents(gross * (W2_TAX_RATES.federal / 100)) : 0;
  const state = w2 ? cents(gross * (W2_TAX_RATES.state / 100)) : 0;
  const socialSecurity = w2 ? cents(gross * (W2_TAX_RATES.socialSecurity / 100)) : 0;
  const medicare = w2 ? cents(gross * (W2_TAX_RATES.medicare / 100)) : 0;
  return {
    federal, state, socialSecurity, medicare,
    total: cents(federal + state + socialSecurity + medicare),
  };
}

export function isSettlementLocked(status?: string): boolean {
  return status === 'processed' || status === 'paid';
}

/** Monday 00:00 through Sunday 23:59:59.999 from the loads' delivery dates. */
export function settlementWeekFromLoads(loads: Load[]): { start: Date; end: Date; key: string } | null {
  const dates = (loads || [])
    .map(load => load.deliveryDate || load.pickupDate)
    .filter(Boolean)
    .map(raw => new Date(raw!.includes('T') ? raw! : `${raw}T12:00:00`))
    .filter(d => !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());
  if (!dates.length) return null;
  const first = dates[0];
  const start = new Date(first.getFullYear(), first.getMonth(), first.getDate());
  const day = start.getDay();
  start.setDate(start.getDate() - ((day + 6) % 7));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return { start, end, key };
}

export function findPendingSettlementForWeek(
  settlements: Settlement[],
  payeeId: string,
  type: 'driver' | 'dispatcher',
  weekStart: Date
): Settlement | undefined {
  const key = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`;
  return settlements.find(s => {
    if (s.type !== type) return false;
    if (isSettlementLocked(s.status)) return false;
    if (s.status && s.status !== 'pending' && s.status !== 'draft') return false;
    const id = type === 'driver' ? s.driverId : (s.dispatcherId || s.payeeId);
    if (String(id) !== String(payeeId)) return false;
    const raw = s.periodStart || (typeof s.period === 'object' ? s.period.start : '');
    if (!raw) return false;
    const d = new Date(raw.includes('T') ? raw : `${raw}T12:00:00`);
    if (Number.isNaN(d.getTime())) return false;
    const ws = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
    const mk = `${ws.getFullYear()}-${String(ws.getMonth() + 1).padStart(2, '0')}-${String(ws.getDate()).padStart(2, '0')}`;
    return mk === key;
  });
}

const EXPENSE_TYPE_MAP: Record<string, string> = {
  fuel: 'fuel', maintenance: 'maintenance', repair: 'maintenance', repairs: 'maintenance',
  insurance: 'insurance', other: 'other',
};

/** Company-paid expenses matching an ON switch, excluding already-recovered rows. */
export function getRecoverableOOExpenses(
  expenses: Expense[],
  driver: Driver,
  start: Date,
  end: Date
): Expense[] {
  const prefs = driver.deductionPreferences || {};
  const truckId = driver.currentTruckId || driver.truckId;
  return (expenses || []).filter(exp => {
    if (exp.settlementId) return false;
    if ((exp.paidBy || 'company') !== 'company') return false;
    if (exp.status && exp.status !== 'approved' && exp.status !== 'pending') return false;
    const belongs = String(exp.driverId || '') === String(driver.id) ||
      (!!truckId && String(exp.truckId || '') === String(truckId));
    if (!belongs) return false;
    const type = String(exp.type || exp.category || '').toLowerCase();
    const pref = EXPENSE_TYPE_MAP[type] || 'other';
    if (!prefs[pref]) return false;
    const d = new Date(String(exp.date || exp.createdAt || ''));
    return !Number.isNaN(d.getTime()) && d >= start && d <= end;
  });
}
