import { Trip } from '../types';
import { allocateStateMiles } from './stateMiles';

export function emptyMoveStateMiles(trips: Trip[]): Array<{ state: string; miles: number }> {
  const out: Array<{ state: string; miles: number }> = [];
  for (const trip of trips || []) {
    if (!trip.isEmptyMove || trip.status === 'cancelled' || !(trip.totalMiles > 0)) continue;
    allocateStateMiles({ originState: trip.fromState, destState: trip.toState, miles: trip.totalMiles })
      .forEach(seg => out.push({ state: seg.state, miles: seg.miles }));
  }
  return out;
}

import { Driver, Truck } from '../types';
export function buildEmptyMoveIftaRows(trips: Trip[], drivers: Driver[], trucks: Truck[]) {
  return (trips || []).filter(t => t.isEmptyMove).flatMap(t => {
    const truck = trucks.find(tr => tr.id === t.truckId);
    const driver = drivers.find(d => d.id === t.driverId);
    const isCompanyTruck = !!truck && truck.ownership !== 'owner_operator' && truck.ownerType !== 'owner_operator';
    return emptyMoveStateMiles([t]).map(row => ({
      date: t.pickupDate, state: row.state, miles: row.miles, loadId: t.tripNumber, status: undefined,
      isOwnerOperator: driver?.type === 'OwnerOperator', isCompanyTruck,
    }));
  });
}
