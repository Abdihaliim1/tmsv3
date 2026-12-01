import { Load, Trip } from '../types';
import { getLoadRevenue } from './businessLogic';
export function tripRevenueForLoads(trip: Pick<Trip,'isEmptyMove'>, loads: Load[]): number {
  if (trip.isEmptyMove) return 0;
  return loads.reduce((sum, load) => sum + getLoadRevenue(load), 0);
}
