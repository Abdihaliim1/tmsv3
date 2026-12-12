import { Driver, Expense, Load, Settlement, LoadStatus } from '../types';
import { calculateDriverPay, computeStoredDriverPayFields, isOwnerDriver, shouldRefreshOwnerPay, getLoadDispatcherCommissionAmount, getLoadMiles, getLumperAmount, isTonuLoad, isTonuWithoutStoredPay, driverTonuFee, resolveDispatcherCommission, resolveDriverPayment } from './businessLogic';
import { getLoadSettlementDate, settlementDates } from './settlementPeriod';
import { formatLocalDate } from '../utils/dateOnly';
import { computeSettlementPay, validateSettlementPay } from './settlementMath';
import { hasCarryConsumer, settlementNetDecision } from './settlementCarry';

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

export { isOwnerDriver } from './businessLogic';

export function calculateSettlementTaxes(
  grossPay: number,
  taxType: TaxType | undefined,
  driverType?: string,
  isOwnerDriver = false
): SettlementTaxes {
  const w2 = taxType === 'w2' && !isOwnerDriver && driverType !== 'OwnerOperator' && driverType !== 'owner_operator';
  const gross = Math.max(0, Number(grossPay) || 0);
  const grossCents = Math.round(gross * 100);
  const taxCents = (ratePercent: number) => Math.round(grossCents * ratePercent / 100);
  const federal = w2 ? taxCents(W2_TAX_RATES.federal) / 100 : 0;
  const state = w2 ? taxCents(W2_TAX_RATES.state) / 100 : 0;
  const socialSecurity = w2 ? taxCents(W2_TAX_RATES.socialSecurity) / 100 : 0;
  // The total is 17.15% of gross rounded once (owner rule). Medicare takes the
  // leftover cent, so the four lines always add up to the total.
  const totalRate = W2_TAX_RATES.federal + W2_TAX_RATES.state + W2_TAX_RATES.socialSecurity + W2_TAX_RATES.medicare;
  // Whole-number math in basis points (17.15% = 1715): 17.15 is not exact in binary.
  const totalBp = Math.round(totalRate * 100);
  const totalCents = w2 ? Math.round(grossCents * totalBp / 10000) : 0;
  const medicare = w2
    ? (totalCents - Math.round(federal * 100) - Math.round(state * 100) - Math.round(socialSecurity * 100)) / 100
    : 0;
  return {
    federal, state, socialSecurity, medicare,
    total: totalCents / 100,
  };
}

export function isSettlementLocked(status?: string): boolean {
  return status === 'processed' || status === 'paid';
}

/** Monday 00:00 through Sunday 23:59:59.999 from the loads' settlement dates (TONU uses pickup). */
export function settlementWeekFromLoads(loads: Load[]): { start: Date; end: Date; key: string } | null {
  const dates = (loads || [])
    .map(getLoadSettlementDate)
    .filter((d): d is Date => !!d)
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

export function loadsSpanMultipleWeeks(loads: Load[]): boolean {
  const keys = new Set<string>();
  for (const load of loads || []) {
    const week = settlementWeekFromLoads([load]);
    if (week) keys.add(week.key);
  }
  return keys.size > 1;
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
    if (type.includes('insurance')) return false;
    const pref = EXPENSE_TYPE_MAP[type] || 'other';
    if (!prefs[pref]) return false;
    const rawDate = String(exp.date || exp.createdAt || '');
    const d = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? new Date(Number(rawDate.slice(0, 4)), Number(rawDate.slice(5, 7)) - 1, Number(rawDate.slice(8, 10)), 12)
      : new Date(rawDate);
    return !Number.isNaN(d.getTime()) && d <= end;
  });
}


export function assertSettlementMutable(status?: string): void {
  if (isSettlementLocked(status)) throw new Error('Processed or paid settlements cannot be changed.');
}

/** Old settlements: remove already-recovered amounts from stored deductions. */
export function deriveManualEntries(
  settlement: Settlement,
  expenses: Expense[] = []
): NonNullable<Settlement['manualEntries']> {
  const d = settlement.deductions || {};
  const manual = {
    insurance: Number(d.insurance) || 0,
    fuel: Number(d.fuel) || 0,
    dispatch: Number(d.dispatch) || 0,
    cashAdvance: Number(d.cashAdvance) || 0,
    other: Number(d.other) || 0,
    tonu: 0, layover: 0, detention: 0,
  };
  for (const rec of settlement.recoveredExpenses || []) {
    const exp = expenses.find(e => e.id === rec.expenseId);
    const type = String(exp?.type || exp?.category || '').toLowerCase();
    if (type === 'fuel') manual.fuel = Math.max(0, manual.fuel - rec.amount);
    else if (type === 'insurance') manual.insurance = Math.max(0, manual.insurance - rec.amount);
    else if (type.includes('maintenance') || type.includes('repair')) {
      // Tracked in `repairs`, never subtracted from `other`.
    } else manual.other = Math.max(0, manual.other - rec.amount);
  }
  return manual;
}

export type BuildSettlementTotalsInput = {
  type: 'driver' | 'dispatcher';
  driver?: Driver;
  dispatcher?: { id: string; firstName?: string; lastName?: string; dispatcherCommissionType?: string; dispatcherCommissionRate?: number; defaultCommissionType?: string; defaultCommissionRate?: number; commissionBase?: 'gross' | 'linehaul' } | null;
  loads: Load[];
  expenses?: Expense[];
  manualDeductions?: Settlement['deductions'];
  manualEntries?: Settlement['manualEntries'];
  taxType?: 'w2' | '1099';
  weeklyInsurance?: number;
  insuranceEnabled?: boolean;
  /** Existing recovered expenses to preserve during add-loads. */
  recoveredExpenses?: Array<{ expenseId: string; date?: string; description: string; amount: number }>;
  /** Only recover expenses for these newly-added loads. Defaults to all loads. */
  recoveryLoadIds?: string[];
  settlementId?: string;
  carryForward?: number;
  carriedFromSettlementIds?: string[];
  periodStart?: string;
  periodEnd?: string;
};

export type BuildSettlementTotalsResult = {
  loadIds: string[];
  loads: NonNullable<Settlement['loads']>;
  grossPay: number;
  lumperReimbursement: number;
  taxes: Settlement['taxes'];
  deductions: Settlement['deductions'];
  totalDeductions: number;
  netPay: number;
  periodStart?: string;
  periodEnd?: string;
  recoveredExpenses: Array<{ expenseId: string; date?: string; description: string; amount: number }>;
  expenseIds: string[];
};

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function buildSettlementTotals(input: BuildSettlementTotalsInput): BuildSettlementTotalsResult {
  const loads = input.loads || [];
  const manual = input.manualDeductions || {};
  const isDispatcher = input.type === 'dispatcher';
  const loadPays = loads.map(load => {
    if (isDispatcher) {
      const resolved = resolveDispatcherCommission(load, input.dispatcher as never, { ignoreStored: true });
      return { basePay: resolved.amount, detention: 0, layover: 0, tonu: 0, lumperReimbursement: 0 };
    }
    const parts = input.driver || hasStoredDriverPay(load)
      ? driverLoadPay(load, input.driver)
      : { basePay: 0, detention: 0, layover: 0, tonu: 0 };
    return { ...parts, lumperReimbursement: load.lumperPaidBy === 'driver' ? getLumperAmount(load) : 0 };
  });

  const entries = input.manualEntries;
  const pay = computeSettlementPay(loadPays, {
    insurance: input.manualDeductions?.insurance ?? (entries ? entries.insurance : manual.insurance),
    fuel: entries ? entries.fuel : (manual.fuel || 0),
    dispatch: isDispatcher ? 0 : (entries ? entries.dispatch : (manual.dispatch || 0)),
    advances: entries ? entries.cashAdvance : (manual.cashAdvance || 0),
    other: entries ? entries.other : (manual.other || 0),
    tonu: entries?.tonu || 0,
    layover: entries?.layover || 0,
    detention: entries?.detention || 0,
    insuranceEnabled: !isDispatcher && !!input.insuranceEnabled,
    weeklyInsurance: input.weeklyInsurance,
    taxType: isDispatcher ? undefined : input.taxType,
    ownerDriver: !isDispatcher && isOwnerDriver(input.driver),
    ownerDispatchFee: !isDispatcher && isOwnerDriver(input.driver) && input.driver?.payment?.deductDispatchFee
      ? loads.reduce((sum, load) => sum + getLoadDispatcherCommissionAmount(load), 0)
      : 0,
    carryForward: isDispatcher ? 0 : (input.carryForward || 0),
    driverType: input.driver?.type,
  }, { includeDriverDeductions: !isDispatcher });

  const dates = loads.map(getLoadSettlementDate).filter((d): d is Date => !!d).map(formatLocalDate).sort();
  const startRaw = String(input.periodStart || dates[0] || '');
  const recoveryStart = /^\d{4}-\d{2}-\d{2}$/.test(startRaw)
    ? new Date(Number(startRaw.slice(0,4)), Number(startRaw.slice(5,7))-1, Number(startRaw.slice(8,10)), 0, 0, 0, 0)
    : new Date(input.periodStart || 0);
  const endRaw = String(input.periodEnd || dates[dates.length - 1] || '');
  const recoveryEnd = /^\d{4}-\d{2}-\d{2}$/.test(endRaw)
    ? new Date(Number(endRaw.slice(0,4)), Number(endRaw.slice(5,7))-1, Number(endRaw.slice(8,10)), 23, 59, 59, 999)
    : new Date(input.periodEnd || 8640000000000000);
  const newRecovered = (!isDispatcher && input.driver && input.driver.type === 'OwnerOperator')
    ? getRecoverableOOExpenses(input.expenses || [], input.driver, recoveryStart, recoveryEnd)
    : [];
  const existingRecovered = input.recoveredExpenses || [];
  const recoveredMap = new Map(existingRecovered.map(r => [r.expenseId, r]));
  newRecovered.forEach(exp => recoveredMap.set(exp.id, { expenseId: exp.id, date: exp.date, description: exp.description, amount: exp.amount }));
  const recoveredExpenses = Array.from(recoveredMap.values());
  const recoveredByType = { fuel: 0, insurance: 0, maintenance: 0, other: 0 };
  recoveredExpenses.forEach(exp => {
    const source = (input.expenses || []).find(e => e.id === exp.expenseId);
    const type = String(source?.type || source?.category || '').toLowerCase();
    if (type === 'fuel') recoveredByType.fuel += exp.amount;
    else if (type === 'insurance') recoveredByType.insurance += exp.amount;
    else if (type.includes('maintenance') || type.includes('repair')) recoveredByType.maintenance += exp.amount;
    else recoveredByType.other += exp.amount;
  });

  const deductions: Settlement['deductions'] = {
    insurance: r2((pay.deductions.insurance || 0) + recoveredByType.insurance),
    fuel: r2((pay.deductions.fuel || 0) + recoveredByType.fuel),
    dispatch: pay.deductions.dispatch || 0,
    cashAdvance: pay.deductions.cashAdvance || 0,
    escrow: 0,
    other: r2((pay.deductions.other || 0) + recoveredByType.other),
    ownerDispatchFee: pay.deductions.ownerDispatchFee || 0,
    carryForward: pay.deductions.carryForward || 0,
    repairs: recoveredByType.maintenance || undefined,
  };
  const recoveredTotal = r2(recoveredExpenses.reduce((sum, r) => sum + r.amount, 0));
  const totalDeductions = r2(pay.totalDeductions + recoveredTotal);
  const taxes = isDispatcher ? { federal: 0, state: 0, socialSecurity: 0, medicare: 0, total: 0 } : pay.taxes;
  const netPay = r2(pay.grossPay + pay.lumperReimbursement - totalDeductions - taxes.total);

  const snapshot = loads.map((load, i) => ({
    loadId: load.id,
    loadNumber: load.loadNumber,
    ...settlementDates(load),
    originCity: load.originCity,
    originState: load.originState,
    destCity: load.destCity,
    destState: load.destState,
    companyGross: Number(load.grandTotal || load.rate || 0),
    miles: getLoadMiles(load),
    basePay: loadPays[i].basePay,
    detention: loadPays[i].detention,
    layover: loadPays[i].layover,
    tonu: loadPays[i].tonu,
    payBase: !isDispatcher && shouldRefreshOwnerPay(load, input.driver)
      ? loadPays[i].basePay
      : isTonuWithoutStoredPay(load) ? 0 : (Number(load.driverBasePay) || loadPays[i].basePay),
    payDetention: Number(load.driverDetentionPay) || loadPays[i].detention,
    payLayover: Number(load.driverLayoverPay) || loadPays[i].layover,
    payTonu: isTonuWithoutStoredPay(load) ? driverTonuFee(load, input.driver) : loadPays[i].tonu,
    dispatchFee: isDispatcher ? loadPays[i].basePay : getLoadDispatcherCommissionAmount(load),
  }));

  return {
    loadIds: loads.map(l => l.id),
    loads: snapshot,
    grossPay: pay.grossPay,
    lumperReimbursement: pay.lumperReimbursement,
    taxes,
    deductions,
    totalDeductions,
    netPay,
    periodStart: dates[0] ? String(dates[0]).slice(0, 10) : input.periodStart,
    periodEnd: dates.length ? String(dates[dates.length - 1]).slice(0, 10) : input.periodEnd,
    recoveredExpenses,
    expenseIds: newRecovered.map(e => e.id),
  };
}

/** Validate the actual amount to be saved after taxes, expense recovery and prior carry. */
export function settlementSaveDecision(
  totals: BuildSettlementTotalsResult,
  driver: Driver | undefined,
  entries: Settlement['manualEntries'],
): ReturnType<typeof settlementNetDecision> {
  const validation = validateSettlementPay(totals, { ...entries, advances: entries?.cashAdvance }, {
    // The policy below decides which deficits can be confirmed.
    allowNegativeNet: true,
  });
  if (!validation.valid) {
    return { netPay: totals.netPay, carryForwardAmount: 0, reason: validation.errors.join(' ') };
  }
  return settlementNetDecision(
    totals.netPay,
    driver?.type === 'OwnerOperator',
    driver?.type === 'Company' ? totals.deductions?.cashAdvance : 0,
  );
}

export type AddLoadsPlan = {
  ok: boolean;
  confirmation?: string;
  reason?: string;
  linkFields?: Array<{ loadId: string; fields: Record<string, string | undefined> }>;
  updatedSettlement?: Settlement;
  recoveredExpenseIds?: string[];
};

export function buildAddLoadsPlan(input: {
  settlement: Settlement;
  settlements?: Settlement[];
  allLoads: Load[];
  addedLoadIds: string[];
  driver?: Driver;
  dispatcher?: BuildSettlementTotalsInput['dispatcher'];
  expenses?: Expense[];
}): AddLoadsPlan {
  const { settlement, allLoads } = input;
  if (isSettlementLocked(settlement.status)) {
    return { ok: false, reason: 'Processed or paid settlements cannot be changed.' };
  }
  const added = (input.addedLoadIds || []).map(id => allLoads.find(l => l.id === id)).filter((l): l is Load => !!l);
  if (!added.length) return { ok: false, reason: 'Choose at least one load.' };
  const conflict = added.find(load => settlement.type === 'dispatcher'
    ? !!load.dispatcherSettlementId && load.dispatcherSettlementId !== settlement.id
    : !!load.settlementId && load.settlementId !== settlement.id);
  if (conflict) return { ok: false, reason: 'One or more loads are already on another settlement.' };

  // Legacy settlements may keep a load only in the saved detail lines.
  // Never calculate a smaller check from a partial read of those loads.
  const existingIds = [
    ...(settlement.loadIds || []), ...(settlement.loadId ? [settlement.loadId] : []),
    ...(settlement.loads || []).map(line => line.loadId),
  ];
  if ([...existingIds, ...input.addedLoadIds].some(id => !id || !allLoads.some(load => load.id === id))) {
    return { ok: false, reason: 'A load is missing. Refresh all loads before changing the settlement.' };
  }
  const incoming = settlement.deductions?.carryForward ?? 0;
  if (settlement.carriedFromSettlementIds?.length && (!Number.isFinite(incoming) || incoming <= 0)) {
    return { ok: false, reason: 'The carried balance is missing. Review the previous settlement before adding loads.' };
  }
  const allIds = [...new Set([...existingIds, ...added.map(l => l.id)])];
  const loads = allIds.map(id => allLoads.find(l => l.id === id))
    .filter((l): l is Load => !!l)
    // The current pending link must not freeze an obsolete mileage rate during
    // this recalculation. Work on a copy and preserve every persisted link.
    .map(load => settlement.type === 'driver' && isOwnerDriver(input.driver) && load.settlementId === settlement.id
      ? { ...load, settlementId: undefined }
      : load);
  const week = settlementWeekFromLoads(loads);
  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const periodStart = week ? ymd(week.start) : settlement.periodStart;
  const periodEnd = week ? ymd(week.end) : settlement.periodEnd;
  const manualEntries = settlement.manualEntries || deriveManualEntries(settlement, input.expenses || []);
  const built = buildSettlementTotals({
    type: settlement.type,
    driver: input.driver,
    dispatcher: input.dispatcher,
    loads,
    expenses: input.expenses,
    manualEntries,
    taxType: settlement.taxType || input.driver?.taxType,
    weeklyInsurance: input.driver?.payment?.weeklyInsurance,
    manualDeductions: {
      ...(settlement.deductions || manualEntries),
      insurance: settlement.deductions?.insurance ?? input.driver?.payment?.weeklyInsurance,
    },
    insuranceEnabled: !!input.driver && input.driver.type === 'OwnerOperator' && !!input.driver.deductionPreferences?.insurance,
    recoveredExpenses: settlement.recoveredExpenses || [],
    settlementId: settlement.id,
    // Earlier sources were already consumed by this pending settlement.
    carryForward: settlement.deductions?.carryForward,
    periodStart,
    periodEnd,
  });
  const decision = settlementSaveDecision(built, settlement.type === 'driver' ? input.driver : undefined, manualEntries);
  if (decision.reason) return { ok: false, reason: decision.reason };
  if (decision.carryForwardAmount !== (settlement.carryForwardAmount || 0) &&
      hasCarryConsumer(input.settlements || [], settlement.id)) {
    return { ok: false, reason: 'A later settlement already deducted this balance. Record a correction before adding loads.' };
  }
  const updated: Settlement = {
    ...settlement,
    manualEntries,
    loadIds: built.loadIds,
    loads: built.loads,
    totalMiles: loads.reduce((sum, load) => sum + getLoadMiles(load), 0),
    expenseIds: [...new Set([...(settlement.expenseIds || []), ...built.expenseIds])],
    recoveredExpenses: built.recoveredExpenses,
    grossPay: built.grossPay,
    lumperReimbursement: built.lumperReimbursement,
    taxes: built.taxes,
    deductions: built.deductions,
    totalDeductions: built.totalDeductions,
    netPay: decision.netPay,
    // Firestore merge would retain the old carry if we sent undefined.
    carryForwardAmount: decision.carryForwardAmount,
    periodStart: built.periodStart || settlement.periodStart,
    periodEnd: built.periodEnd || settlement.periodEnd,
    updatedAt: new Date().toISOString(),
  };
  const linkFields = added.map(load => ({
    loadId: load.id,
    fields: settlement.type === 'dispatcher'
      ? { dispatcherSettlementId: settlement.id, dispatcherSettlementNumber: settlement.settlementNumber }
      : { settlementId: settlement.id, settlementNumber: settlement.settlementNumber },
  }));
  return { ok: true, confirmation: decision.confirmation, linkFields, updatedSettlement: updated, recoveredExpenseIds: built.recoveredExpenses.map(r => r.expenseId) };
}

export function settlementDisplayNet(settlement: Settlement): number {
  if (settlement.netPay != null) return settlement.netPay;
  const deductions = settlement.totalDeductions ?? (typeof settlement.deductions === 'number' ? settlement.deductions : 0);
  const recovered = (settlement.recoveredExpenses || []).reduce((sum, r) => sum + (r.amount || 0), 0);
  return Math.round(((settlement.grossPay || 0) + (settlement.lumperReimbursement || 0) - (settlement.taxes?.total || 0) - deductions - recovered + Number.EPSILON) * 100) / 100;
}

export function getOOSettlementInsuranceExpenses(expenses: Expense[], driver: Driver, start: Date, end: Date): Expense[] {
  const truckId = driver.currentTruckId || driver.truckId;
  return (expenses || []).filter(exp => {
    if ((exp.paidBy || 'company') !== 'company') return false;
    if (exp.status && exp.status !== 'approved' && exp.status !== 'pending') return false;
    const belongs = String(exp.driverId || '') === String(driver.id) || (!!truckId && String(exp.truckId || '') === String(truckId));
    if (!belongs) return false;
    const type = String(exp.type || exp.category || '').toLowerCase();
    if (!type.includes('insurance')) return false;
    const raw = String(exp.date || exp.createdAt || '');
    const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(Number(raw.slice(0,4)), Number(raw.slice(5,7))-1, Number(raw.slice(8,10)), 12) : new Date(raw);
    return !Number.isNaN(d.getTime()) && d >= start && d <= end;
  });
}

export function hasStoredDriverPay(load: Load): boolean {
  return Number(load.driverTotalGross) > 0 || Number(load.driverBasePay) > 0;
}

/**
 * Per-load driver pay parts, stored pay first; the one rule used by the save
 * path, the on-screen total and the preview. A TONU load pays its fee once:
 * a stored amount on a TONU load already is the TONU pay.
 */
export function driverLoadPay(load: Load, driver: Parameters<typeof calculateDriverPay>[1]): { basePay: number; detention: number; layover: number; tonu: number } {
  if (shouldRefreshOwnerPay(load, driver)) {
    const pay = computeStoredDriverPayFields(load, driver);
    return { basePay: pay.driverBasePay, detention: pay.driverDetentionPay, layover: pay.driverLayoverPay, tonu: 0 };
  }
  const tonuLoad = isTonuLoad(load);
  if (Number(load.driverTotalGross) > 0) {
    return { basePay: (load.driverTotalGross || 0) + (tonuLoad ? 0 : driverTonuFee(load, driver)), detention: 0, layover: 0, tonu: 0 };
  }
  if (Number(load.driverBasePay) > 0) {
    return {
      basePay: load.driverBasePay || 0,
      detention: load.driverDetentionPay || 0,
      layover: load.driverLayoverPay || 0,
      tonu: tonuLoad ? 0 : driverTonuFee(load, driver),
    };
  }
  return driver ? driverLoadPayParts(load, driver) : { basePay: 0, detention: 0, layover: 0, tonu: 0 };
}

/** Per-load driver pay parts with no stored pay; same rules as the save path. */
export function driverLoadPayParts(load: Load, driver: Parameters<typeof calculateDriverPay>[1]): { basePay: number; detention: number; layover: number; tonu: number } {
  if (isTonuWithoutStoredPay(load)) {
    return { basePay: driverTonuFee(load, driver), detention: Number(load.detentionAmount) || 0, layover: Number(load.layoverAmount) || 0, tonu: 0 };
  }
  const basePay = calculateDriverPay(load, driver);
  if (driver && resolveDriverPayment(driver).type === 'percentage') return { basePay, detention: 0, layover: 0, tonu: 0 };
  return { basePay, detention: Number(load.detentionAmount) || 0, layover: Number(load.layoverAmount) || 0, tonu: driverTonuFee(load, driver) };
}

/** Loads that block per-mile pay for having no miles (TONU pays its fee, not miles). */
export function perMileZeroMileLoads(loads: Load[]): Load[] {
  return loads.filter(l => !isTonuLoad(l) && getLoadMiles(l) <= 0);
}

export function isLoadEligibleForSettlement(load: Load, type: 'driver' | 'dispatcher'): boolean {
  const base = [LoadStatus.Delivered, LoadStatus.DeliveredWithBOL, LoadStatus.Invoiced, LoadStatus.Paid, LoadStatus.Completed];
  if (base.includes(load.status as LoadStatus)) return true;
  return type === 'driver' && load.status === LoadStatus.TONU;
}

export function canMarkSettlementPaid(status?: string): boolean {
  return status === 'processed';
}

/** Next generated settlement number after a taken one (ST-2026-1004 -> ST-2026-1005); null if not generated. */
export function nextFreeSettlementNumber(taken: string): string | null {
  const m = /^([A-Z]+-\d{4}-)(\d+)$/.exec(String(taken || '').trim());
  return m ? `${m[1]}${Number(m[2]) + 1}` : null;
}
