import { Trip } from '../types';
import { allocateStateMiles } from './stateMiles';

export function emptyMoveStateMiles(trips: Trip[]): Array<{ state: string; miles: number }> {
  const out: Array<{ state: string; miles: number }> = [];
  for (const trip of trips || []) {
    if (!trip.isEmptyMove || !(trip.totalMiles > 0)) continue;
    allocateStateMiles({ originState: trip.fromState, destState: trip.toState, miles: trip.totalMiles })
      .forEach(seg => out.push({ state: seg.state, miles: seg.miles }));
  }
  return out;
}
