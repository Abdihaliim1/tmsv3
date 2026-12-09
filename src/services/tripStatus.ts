import type { TripStatus } from '../types/plannedLoad';
import { computeTripStatus } from './tripEmptyMove';

/** Load statuses that mean the work on the road is finished. */
const DONE = new Set(['delivered', 'delivered_with_bol', 'invoiced', 'paid', 'completed', 'tonu', 'cancelled']);

type TripLike = { status: TripStatus | string; pickupDate?: string; deliveryDate?: string; isEmptyMove?: boolean };
type LoadLike = { status?: string; driverTotalGross?: number; driver2Earnings?: number };

/**
 * A trip's status follows its loads, not only its dates.
 * - Cancelled stays cancelled.
 * - Every load delivered or later: completed.
 * - Dates passed but a load is not delivered: late (still open work, shown with In Progress).
 * - Otherwise by dates: future, in progress, or past (a trip with no loads, such as an empty move).
 */
export function effectiveTripStatus(trip: TripLike, tripLoads: LoadLike[], today = new Date()): TripStatus {
  if (trip.status === 'cancelled') return 'cancelled';
  const byDate = trip.pickupDate && trip.deliveryDate
    ? computeTripStatus(trip.pickupDate, trip.deliveryDate, today)
    : (trip.status as TripStatus);
  if (trip.isEmptyMove || tripLoads.length === 0) return byDate;
  const allDone = tripLoads.every(l => DONE.has(String(l.status || '')));
  if (allDone) return 'completed';
  if (byDate === 'past') return 'late';
  return byDate;
}

export function tripStatusLabel(status: TripStatus | string): string {
  if (status === 'late') return 'late: not delivered';
  return String(status).replace('_', ' ');
}

/** Driver pay for a trip: the trip's own figure, or the sum of its loads' stored driver pay. */
export function tripDriverPay(trip: { driverPay?: number }, tripLoads: LoadLike[]): number {
  if ((trip.driverPay || 0) > 0) return trip.driverPay as number;
  return Math.round(tripLoads.reduce((s, l) => s + (Number(l.driverTotalGross) || 0) + (Number(l.driver2Earnings) || 0), 0) * 100) / 100;
}

/**
 * Trip type in plain words: a company truck, an owner operator's truck, or a
 * load given to another carrier. A 'company' trip driven by an owner operator
 * is on the O/O's own truck, not the company's.
 */
export function tripTypeLabel(type?: string, driverType?: string): string {
  if (type === 'company') {
    return driverType === 'OwnerOperator' || driverType === 'owner_operator' ? 'Owner operator truck' : 'Company truck';
  }
  if (type === 'broker') return 'Brokered out';
  return String(type || '');
}
