import { Load } from '../types';
import { tryParseDateOnlyLocal } from '../utils/dateOnly';
const lower = (v: unknown) => String(v ?? '').toLowerCase();
export function filterLoadsBySearch(loads: Load[], term: string): Load[] {
  if (!term) return loads;
  const t = term.toLowerCase();
  return loads.filter(load =>
    lower(load.customerName).includes(t) ||
    lower(load.loadNumber).includes(t) ||
    lower(load.originCity).includes(t) ||
    lower(load.destCity).includes(t)
  );
}

/** Loads list date tabs. Dates are local date-only, never UTC. */
export function matchesDeliveryFilter(
  deliveryDate: string | undefined | null,
  filter: 'all' | 'future' | 'today' | 'past' | string,
  now: Date = new Date()
): boolean {
  if (filter === 'all') return true;
  const day = tryParseDateOnlyLocal(deliveryDate || '');
  if (!day) return filter !== 'today';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (filter === 'future') return day > today;
  if (filter === 'today') return day.getTime() === today.getTime();
  if (filter === 'past') return day < today;
  return true;
}

export function deliveryDateSortKey(deliveryDate: string | undefined | null): number {
  return tryParseDateOnlyLocal(deliveryDate || '')?.getTime() ?? 0;
}

/**
 * A load whose delivery date has passed but which is still Available,
 * Dispatched or In transit: the work is not done, so the list marks it late
 * instead of letting it look delivered.
 */
export function isLateNotDelivered(
  load: { status?: string; deliveryDate?: string | null },
  now: Date = new Date()
): boolean {
  if (!['available', 'dispatched', 'in_transit'].includes(String(load.status || ''))) return false;
  return matchesDeliveryFilter(load.deliveryDate, 'past', now) && !!tryParseDateOnlyLocal(load.deliveryDate || '');
}

/**
 * Warning text when a load is about to be dispatched although its delivery
 * date has already passed (for example a January load dispatched in December).
 * Returns null when every date is today or later, or missing.
 */
export function pastDeliveryDispatchWarning(
  deliveryDates: Array<string | undefined | null>,
  now: Date = new Date()
): string | null {
  const past = deliveryDates
    .filter((d): d is string => !!d && matchesDeliveryFilter(d, 'past', now) && !!tryParseDateOnlyLocal(d))
    .sort();
  if (past.length === 0) return null;
  return `The delivery date (${past[0]}) has already passed. Dispatch this load anyway?`;
}
