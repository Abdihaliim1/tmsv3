import { Driver, Truck } from '../types';
export function getActiveEmptyMoveOptions(trucks: Truck[], drivers: Driver[]): { trucks: Truck[]; drivers: Driver[] } {
  return {
    trucks: (trucks || []).filter(t => t.status !== 'inactive'),
    drivers: (drivers || []).filter(d => d.status === 'active'),
  };
}
