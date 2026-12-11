import { getDateOfISOWeek } from '../utils/isoWeek';
export function resolveSettlementPeriod(input: {
  periodMode: 'week' | 'custom';
  selectedWeek: string;
  loadDates: Date[];
  customStart?: string;
  customEnd?: string;
}): { start: Date; end: Date } | null {
  if (input.periodMode === 'custom' && input.customStart && input.customEnd) {
    const s = new Date(`${input.customStart}T00:00:00`);
    const e = new Date(`${input.customEnd}T23:59:59.999`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) return { start: s, end: e };
  }
  if (input.periodMode === 'custom') {
    const dates = (input.loadDates || []).filter(d => d instanceof Date && !Number.isNaN(d.getTime())).sort((a,b)=>a.getTime()-b.getTime());
    if (!dates.length) return null;
    const start = new Date(dates[0].getFullYear(), dates[0].getMonth(), dates[0].getDate(), 0, 0, 0, 0);
    const end = new Date(dates[dates.length-1].getFullYear(), dates[dates.length-1].getMonth(), dates[dates.length-1].getDate(), 23, 59, 59, 999);
    return { start, end };
  }
  const [year, week] = String(input.selectedWeek || '').split('-W');
  if (!year || !week) return null;
  const start = getDateOfISOWeek(parseInt(week, 10), parseInt(year, 10));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}
