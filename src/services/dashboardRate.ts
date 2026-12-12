import { Load } from '../types';
import { getLoadRevenue } from './businessLogic';

export function dashboardRateValue(role: string | undefined, load: Partial<Load>): string | null {
  if (role === 'driver' || role === 'viewer') return null;
  return `$${getLoadRevenue(load).toLocaleString()}`;
}
