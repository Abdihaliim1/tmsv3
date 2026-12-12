import { parseLocalOrDateTime } from '../utils/dateOnly';
export function isInvoiceOverdueByDate(dueDate: string | undefined, today = new Date()): boolean {
  const due = parseLocalOrDateTime(dueDate);
  if (!due) return false;
  const t = new Date(today); t.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return due < t;
}
export function isPaidInMonth(paidAt: string | undefined, month: number, year: number): boolean {
  const d = parseLocalOrDateTime(paidAt);
  return !!d && d.getMonth() === month && d.getFullYear() === year;
}
