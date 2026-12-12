import { Load } from '../types';
import { isLoadLocked, validatePostDeliveryUpdates } from './loadLocking';
export function editRequiresReason(load: Load, updates: Partial<Load>): boolean {
  if (!isLoadLocked(load)) return false;
  return validatePostDeliveryUpdates(load, updates).requiresReason;
}
