import { iftaEffectiveDate } from '../utils/dateOnly';
/** Default IFTA rates in cents per gallon. Editable per tenant in Settings. */
export type IFTARateTable = {
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  year: number;
  rates: Record<string, number>;
  source: string;
  effectiveDate: string;
};

export const IFTA_STATES = ['AL','AZ','AR','CA','CO','CT','DE','FL','GA','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export function currentQuarter(date: Date = new Date()): { quarter: 'Q1'|'Q2'|'Q3'|'Q4'; year: number } {
  return { quarter: `Q${Math.floor(date.getMonth() / 3) + 1}` as 'Q1'|'Q2'|'Q3'|'Q4', year: date.getFullYear() };
}

/** Placeholder prefill until an official rate table is entered for the tenant. */
export function defaultIFTARates(date: Date = new Date()): IFTARateTable {
  const { quarter, year } = currentQuarter(date);
  const rates: Record<string, number> = {};
  IFTA_STATES.forEach(state => { rates[state] = 0; });
  return {
    quarter, year, rates,
    source: 'Prefill - enter official IFTA rates for this quarter',
    effectiveDate: iftaEffectiveDate(year, Math.floor(date.getMonth() / 3) * 3),
  };
}

export type IFTAQuarter = IFTARateTable['quarter'];

/** Key for one quarter's table, e.g. "2026-Q4". */
export function iftaQuarterKey(quarter: IFTAQuarter, year: number): string {
  return `${year}-${quarter}`;
}

/** An empty (all 0) table for a given quarter. */
export function emptyIFTARates(quarter: IFTAQuarter, year: number): IFTARateTable {
  const month = { Q1: 0, Q2: 3, Q3: 6, Q4: 9 }[quarter];
  return { ...defaultIFTARates(new Date(year, month, 1)), quarter, year };
}

/**
 * Owner rule: each quarter has its own IFTA rate table. Uses the saved table
 * for that quarter; else the older single table when it is for the same
 * quarter (or names no quarter); else an empty table, so the report shows
 * "No IFTA rate" instead of using another quarter's rates.
 */
export function getIFTARatesForQuarter(
  profile: { iftaRates?: IFTARateTable; iftaRateTables?: Record<string, IFTARateTable> } | undefined,
  quarter: IFTAQuarter,
  year: number
): IFTARateTable {
  const saved = profile?.iftaRateTables?.[iftaQuarterKey(quarter, year)];
  if (saved) return saved;
  const legacy = profile?.iftaRates;
  if (legacy && legacy.rates && (!legacy.quarter || (legacy.quarter === quarter && Number(legacy.year) === year))) return legacy;
  return emptyIFTARates(quarter, year);
}
