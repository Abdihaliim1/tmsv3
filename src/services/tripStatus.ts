import type { Driver, Load } from '../types';
import { displayedDriverGross } from './businessLogic';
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

/** Preserve a manually entered trip figure, but refresh totals derived from older owner pay. */
export function tripDriverPay(trip: { driverPay?: number }, tripLoads: Load[], drivers: Driver[] = []): number {
  let storedCents = 0;
  let displayedCents = 0;
  for (const load of tripLoads) {
    const second = Math.round((Number(load.driver2Earnings) || 0) * 100);
    const driver = drivers.find(d => d.id === load.driverId);
    storedCents += Math.round((Number(load.driverTotalGross) || 0) * 100) + second;
    displayedCents += Math.round((Number(displayedDriverGross(load, driver)) || 0) * 100) + second;
  }
  if (trip.driverPay > 0 && Math.round(trip.driverPay * 100) !== storedCents) return trip.driverPay;
  return displayedCents / 100;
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
