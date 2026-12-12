import type { Settlement } from '../types';

function active(s: Settlement): boolean {
  return !['void', 'rejected', 'deleted'].includes(String(s.status || ''));
}

export function hasCarryConsumer(settlements: Settlement[], sourceId: string): boolean {
  return settlements.some(s => active(s) && s.carriedFromSettlementIds?.includes(sourceId));
}

/** Only weeks before the target Monday may fund a new deduction. No cutoff for the open-balance report. */
export function getOpenCarry(settlements: Settlement[], driverId: string, beforeWeek?: string): { amount: number; ids: string[] } {
  const consumed = new Set(settlements.filter(active).flatMap(s => s.carriedFromSettlementIds || []));
  const open = settlements.filter(s => {
    if (!active(s) || s.type !== 'driver' || s.driverId !== driverId || consumed.has(s.id) || !(s.carryForwardAmount > 0)) return false;
    const end = s.periodEnd || (typeof s.period === 'object' ? s.period?.end : '') || s.periodStart;
    return !beforeWeek || (!!end && end.slice(0, 10) < beforeWeek);
  });
  const cents = open.reduce((sum, s) => sum + Math.round(s.carryForwardAmount * 100), 0);
  return { amount: cents / 100, ids: open.map(s => s.id) };
}

export function applyCarryPrompt(net: number, isOwnerOperator: boolean): { ask: boolean; carry: number } {
  return net < 0 && isOwnerOperator ? { ask: true, carry: Math.round((-net + Number.EPSILON) * 100) / 100 } : { ask: false, carry: 0 };
}

/** Recompute the outgoing balance from the final net, never from a previous deficit. */
export function settlementNetDecision(netPay: number, isOwnerOperator: boolean, companyCashAdvance = 0): {
  netPay: number;
  carryForwardAmount: number;
  confirmation?: string;
  reason?: string;
} {
  if (!Number.isFinite(netPay) || !Number.isFinite(companyCashAdvance)) {
    return { netPay, carryForwardAmount: 0, reason: 'Check all pay and deduction amounts before saving.' };
  }
  if (netPay >= 0) return { netPay: netPay || 0, carryForwardAmount: 0 };
  const { ask, carry } = applyCarryPrompt(netPay, isOwnerOperator);
  if (!ask) {
    // A loan can create a deficit, but must never excuse unrelated over-deductions.
    const beforeAdvanceCents = Math.round(netPay * 100) + Math.round(companyCashAdvance * 100);
    if (beforeAdvanceCents < 0 || companyCashAdvance <= 0) {
      return {
        netPay, carryForwardAmount: 0,
        reason: `Taxes and deductions exceed pay by $${(-beforeAdvanceCents / 100).toFixed(2)} before advances. Reduce deductions before saving.`,
      };
    }
    return {
      netPay, carryForwardAmount: 0,
      confirmation: `The $${companyCashAdvance.toFixed(2)} cash advance leaves a balance of -$${(-netPay).toFixed(2)}. It will not be deducted again automatically. Save this balance?`,
    };
  }
  return {
    netPay: 0,
    carryForwardAmount: carry,
    confirmation: `Net is -$${carry.toFixed(2)}. Save this settlement with $0.00 paid and carry $${carry.toFixed(2)} to the next settlement?`,
  };
}
