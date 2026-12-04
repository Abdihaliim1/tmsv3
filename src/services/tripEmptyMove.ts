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
