import { IFTARateTable } from './iftaRates';

export type IFTAStateMileRow = {
  date: string; state: string; miles: number;
  loadId?: string; status?: string; isOwnerOperator?: boolean; isCompanyTruck?: boolean;
};
export type IFTAFuelRow = {
  date: string; state?: string; gallons?: number; cost?: number;
  paidBy?: 'company' | 'owner_operator'; isOwnerOperator?: boolean;
};
export type IFTAStateResult = {
  state: string; taxableMiles: number; taxableGallons: number;
  taxPaidGallons: number; netGallons: number; rate: number; taxDue: number;
};
export type IFTAReturn = {
  quarter: IFTARateTable['quarter']; year: number;
  totalMiles: number; totalGallons: number; mpg: number;
  states: IFTAStateResult[]; totalDue: number;
  warnings: string[];
  excludedMiles: Array<{ reason: string; miles: number }>;
  source: string; effectiveDate: string;
};

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function calculateIFTAReturn(input: {
  quarter: IFTARateTable['quarter']; year: number;
  rates: IFTARateTable;
  stateMiles: IFTAStateMileRow[];
  fuelPurchases: IFTAFuelRow[];
}): IFTAReturn {
  const warnings: string[] = [];
  const inQuarter = (date: string) => {
    const d = new Date(`${date.slice(0, 10)}T12:00:00`);
    const qStartMonth = { Q1: 0, Q2: 3, Q3: 6, Q4: 9 }[input.quarter];
    return d.getFullYear() === input.year && Math.floor(d.getMonth() / 3) === Math.floor(qStartMonth / 3);
  };
  const revenueStatuses = ['delivered','delivered_with_bol','invoiced','paid','completed'];
  const excluded = new Map<string, number>();
  const addExcluded = (reason: string, miles: number) => {
    excluded.set(reason, (excluded.get(reason) || 0) + (Number(miles) || 0));
  };
  const rows = input.stateMiles.filter(r => {
    if (!inQuarter(r.date)) return false;
    if (r.status && !revenueStatuses.includes(String(r.status))) {
      const status = String(r.status);
      const reason = status === 'in_transit'
        ? 'In Transit (counted when delivered)'
        : status === 'dispatched' || status === 'available'
          ? 'Dispatched or Available (not driven yet)'
          : 'Cancelled or TONU';
      addExcluded(reason, r.miles);
      return false;
    }
    // Owner rule: O/O loads and O/O empty moves are not company IFTA, whoever owns the truck.
    if (r.isOwnerOperator) { addExcluded('Owner-operator trucks', r.miles); return false; }
    if (!r.state || !(Number(r.miles) > 0)) {
      warnings.push(`Load ${r.loadId || '(unknown)'} has no state miles.`);
      addExcluded('Missing state miles', r.miles);
      return false;
    }
    return true;
  });
  const fuel = input.fuelPurchases.filter(f => {
    if (!inQuarter(f.date)) return false;
    if (f.paidBy === 'owner_operator' || f.isOwnerOperator) return false;
    if (!f.state || !(Number(f.gallons) > 0)) {
      warnings.push(`Fuel purchase ${f.date || '(unknown date)'} has no state or gallons.`);
      return false;
    }
    return true;
  });
  const byState: Record<string, { miles: number; gallons: number }> = {};
  rows.forEach(r => {
    const state = r.state.toUpperCase();
    if (!byState[state]) byState[state] = { miles: 0, gallons: 0 };
    byState[state].miles += Number(r.miles) || 0;
  });
  fuel.forEach(f => {
    const state = String(f.state).toUpperCase();
    if (!byState[state]) byState[state] = { miles: 0, gallons: 0 };
    byState[state].gallons += Number(f.gallons) || 0;
  });
  const totalMiles = Object.values(byState).reduce((s, v) => s + v.miles, 0);
  const totalGallons = Object.values(byState).reduce((s, v) => s + v.gallons, 0);
  const mpg = totalGallons > 0 ? totalMiles / totalGallons : 0;
  const states: IFTAStateResult[] = Object.entries(byState).sort(([a], [b]) => a.localeCompare(b)).map(([state, v]) => {
    const rate = Number(input.rates.rates[state]);
    if (!Number.isFinite(rate) || rate <= 0) warnings.push(`No IFTA rate for ${state}`);
    const taxableGallons = mpg > 0 ? v.miles / mpg : 0;
    const netGallons = taxableGallons - v.gallons;
    const effectiveRate = Number.isFinite(rate) ? rate : 0;
    return {
      state, taxableMiles: cents(v.miles), taxableGallons: cents(taxableGallons),
      taxPaidGallons: cents(v.gallons), netGallons: cents(netGallons),
      rate: effectiveRate, taxDue: cents((netGallons * effectiveRate) / 100),
    };
  });
  return {
    quarter: input.quarter, year: input.year,
    totalMiles: cents(totalMiles), totalGallons: cents(totalGallons), mpg,
    states, totalDue: cents(states.reduce((s, r) => s + r.taxDue, 0)),
    warnings,
    excludedMiles: [...excluded.entries()].map(([reason, miles]) => ({ reason, miles: cents(miles) })), source: input.rates.source, effectiveDate: input.rates.effectiveDate,
  };
}

export function getQuarterStart(quarter: 'Q1'|'Q2'|'Q3'|'Q4', year: number): Date {
  return new Date(year, { Q1: 0, Q2: 3, Q3: 6, Q4: 9 }[quarter], 1);
}
export function getQuarterEnd(quarter: 'Q1'|'Q2'|'Q3'|'Q4', year: number): Date {
  return new Date(year, { Q1: 2, Q2: 5, Q3: 8, Q4: 11 }[quarter] + 1, 0, 23, 59, 59, 999);
}
