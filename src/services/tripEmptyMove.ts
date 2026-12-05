import { formatLocalDate } from '../utils/dateOnly';
export function assertEmptyMoveDate(isEmptyMove: boolean | undefined, pickupDate: string | undefined): void {
  if (isEmptyMove && !pickupDate) throw new Error('Date is required.');
}
export function computeTripStatus(pickupDate: string, deliveryDate: string, today = new Date()): 'future' | 'in_progress' | 'past' {
  const ymd = formatLocalDate(today);
  if (pickupDate <= ymd && deliveryDate >= ymd) return 'in_progress';
  if (deliveryDate < ymd) return 'past';
  return 'future';
}

export async function persistNewTripWithRollback<T extends { id: string }>(input: {
  trip: T;
  setTrips: (updater: (prev: T[]) => T[]) => void;
  save: () => Promise<unknown>;
  onError: (error: unknown) => void;
}): Promise<void> {
  input.setTrips(prev => [input.trip, ...prev]);
  try {
    await input.save();
  } catch (error) {
    input.setTrips(prev => prev.filter(t => t.id !== input.trip.id));
    input.onError(error);
  }
}

export function buildNewTripForSave<T extends { pickupDate: string; deliveryDate: string }>(input: {
  trip: T;
  id: string;
  tripNumber: string;
  now: Date;
  createdBy: string;
  extra?: Record<string, unknown>;
}): T & { id: string; tripNumber: string; status: 'future' | 'in_progress' | 'past'; createdAt: string; updatedAt: string; createdBy: string } {
  const nowIso = input.now.toISOString();
  return {
    ...input.trip,
    ...(input.extra || {}),
    id: input.id,
    tripNumber: input.tripNumber,
    status: computeTripStatus(input.trip.pickupDate, input.trip.deliveryDate, input.now),
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: input.createdBy,
  } as T & { id: string; tripNumber: string; status: 'future' | 'in_progress' | 'past'; createdAt: string; updatedAt: string; createdBy: string };
}
