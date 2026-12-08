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
