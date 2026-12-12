import type { Load } from '../types';
import { calculateLoadGrandTotal } from './businessLogic';

const MONEY_FIELDS = ['rate', 'fscAmount', 'detentionAmount', 'layoverAmount', 'lumperAmount', 'lumperFee', 'tonuFee', 'otherAccessorials'] as const;

/** New load: keep a stored grand total; fill it from the parts when it is missing. */
export function grandTotalForNewLoad(load: Partial<Load>): number | undefined {
  const stored = Number(load.grandTotal);
  if (Number.isFinite(stored) && stored > 0) return load.grandTotal;
  const built = calculateLoadGrandTotal(load);
  return built > 0 ? built : load.grandTotal;
}

/** Load edit: when money parts change without a new grand total, rebuild it. */
export function grandTotalPatchForUpdate(oldLoad: Partial<Load>, updates: Partial<Load>): Partial<Load> {
  if (updates.grandTotal !== undefined) return {};
  const changed = MONEY_FIELDS.some(k => updates[k] !== undefined && Number(updates[k]) !== Number(oldLoad[k] ?? 0));
  if (!changed) return {};
  return { grandTotal: calculateLoadGrandTotal({ ...oldLoad, ...updates }) };
}
