import { Settlement } from '../types';
export function getOpenCarry(settlements: Settlement[], driverId: string): { amount: number; ids: string[] } {
  const consumed = new Set<string>();
  settlements.forEach(s => (s.carriedFromSettlementIds || []).forEach(id => consumed.add(id)));
  const open = settlements.filter(s => s.type === 'driver' && s.driverId === driverId && (s.carryForwardAmount || 0) > 0 && !consumed.has(s.id) && !['void','rejected','deleted'].includes(String(s.status || '')));
  return { amount: Math.round((open.reduce((sum, s) => sum + (s.carryForwardAmount || 0), 0) + Number.EPSILON) * 100) / 100, ids: open.map(s => s.id) };
}
export function applyCarryPrompt(net: number, isOwnerOperator: boolean): { ask: boolean; carry: number } {
  return net < 0 && isOwnerOperator ? { ask: true, carry: Math.round((-net + Number.EPSILON) * 100) / 100 } : { ask: false, carry: 0 };
}
