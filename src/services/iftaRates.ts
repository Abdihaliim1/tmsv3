import { iftaEffectiveDate } from '../utils/dateOnly';
/** Default IFTA rates in cents per gallon. Editable per tenant in Settings. */
export type IFTARateTable = {
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  year: number;
  rates: Record<string, number>;
  source: string;
  effectiveDate: string;
};

const STATES = ['AL','AZ','AR','CA','CO','CT','DE','FL','GA','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export function currentQuarter(date: Date = new Date()): { quarter: 'Q1'|'Q2'|'Q3'|'Q4'; year: number } {
  return { quarter: `Q${Math.floor(date.getMonth() / 3) + 1}` as 'Q1'|'Q2'|'Q3'|'Q4', year: date.getFullYear() };
}

/** Placeholder prefill until an official rate table is entered for the tenant. */
export function defaultIFTARates(date: Date = new Date()): IFTARateTable {
  const { quarter, year } = currentQuarter(date);
  const rates: Record<string, number> = {};
  STATES.forEach(state => { rates[state] = 0; });
  return {
    quarter, year, rates,
    source: 'Prefill — enter official IFTA rates for this quarter',
    effectiveDate: iftaEffectiveDate(year, Math.floor(date.getMonth() / 3) * 3),
  };
}
