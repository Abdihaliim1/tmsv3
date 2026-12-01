import { Trip } from '../types';

export function emptyMoveStateMiles(trips: Trip[]): Array<{ state: string; miles: number }> {
  const out: Array<{ state: string; miles: number }> = [];
  for (const trip of trips || []) {
    if (!trip.isEmptyMove || !(trip.totalMiles > 0)) continue;
    const half = trip.totalMiles / 2;
    if (trip.fromState) out.push({ state: trip.fromState.toUpperCase(), miles: half });
    if (trip.toState) out.push({ state: trip.toState.toUpperCase(), miles: half });
  }
  return out;
}
