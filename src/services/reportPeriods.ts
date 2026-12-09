/** Quick periods and the previous period for reports. Dates are local date-only strings (YYYY-MM-DD). */

const pad = (n: number) => String(n).padStart(2, '0');
export const toDateOnly = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };

export type PeriodPreset = { id: string; label: string; begin: string; end: string };

export function periodPresets(today: Date = new Date()): PeriodPreset[] {
  const y = today.getFullYear();
  const m = today.getMonth();
  const q = Math.floor(m / 3);
  const range = (b: Date, e: Date) => ({ begin: toDateOnly(b), end: toDateOnly(e) });
  return [
    { id: 'thisMonth', label: 'This month', ...range(new Date(y, m, 1), new Date(y, m + 1, 0)) },
    { id: 'lastMonth', label: 'Last month', ...range(new Date(y, m - 1, 1), new Date(y, m, 0)) },
    { id: 'thisQuarter', label: 'This quarter', ...range(new Date(y, q * 3, 1), new Date(y, q * 3 + 3, 0)) },
    { id: 'lastQuarter', label: 'Last quarter', ...range(new Date(y, q * 3 - 3, 1), new Date(y, q * 3, 0)) },
    { id: 'ytd', label: 'Year to date', ...range(new Date(y, 0, 1), today) },
    { id: 'lastYear', label: 'Last year', ...range(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)) },
  ];
}

/**
 * The period just before: whole calendar months move back by the same number
 * of months (March 1 to 31 gives February 1 to 28); any other range moves back
 * by its number of days.
 */
export function previousPeriod(begin: string, end: string): { begin: string; end: string } | null {
  if (!begin || !end || begin > end) return null;
  const b = parse(begin); const e = parse(end);
  const wholeMonths = b.getDate() === 1 && new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1).getDate() === 1;
  if (wholeMonths) {
    const months = (e.getFullYear() - b.getFullYear()) * 12 + (e.getMonth() - b.getMonth()) + 1;
    return { begin: toDateOnly(new Date(b.getFullYear(), b.getMonth() - months, 1)), end: toDateOnly(new Date(b.getFullYear(), b.getMonth(), 0)) };
  }
  const days = Math.round((e.getTime() - b.getTime()) / 86400000) + 1;
  return { begin: toDateOnly(new Date(b.getFullYear(), b.getMonth(), b.getDate() - days)), end: toDateOnly(new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1)) };
}

export function periodDays(begin: string, end: string): number {
  if (!begin || !end || begin > end) return 0;
  return Math.round((parse(end).getTime() - parse(begin).getTime()) / 86400000) + 1;
}

export function formatPeriodLong(begin: string, end: string): string {
  const f = (s: string) => parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${f(begin)} to ${f(end)}`;
}

/** Percent change, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || Math.abs(previous) < 0.005) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}
