import type { Load } from '../types';

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/**
 * Another active load from the same broker or customer with the same PO or
 * broker reference number. Two loads with one reference usually means the
 * same load was entered twice and would be billed twice.
 */
export function findDuplicateBrokerReference(
  loads: Array<Partial<Load>>,
  candidate: Partial<Load>
): Partial<Load> | undefined {
  const refs = [candidate.poNumber, candidate.brokerReference].map(norm).filter(Boolean);
  if (refs.length === 0) return undefined;
  const sameParty = (l: Partial<Load>) =>
    (!!candidate.brokerId && l.brokerId === candidate.brokerId) ||
    (!!norm(candidate.customerName) && norm(l.customerName) === norm(candidate.customerName));
  return loads.find(l =>
    l.id !== candidate.id &&
    String(l.status) !== 'cancelled' &&
    sameParty(l) &&
    [l.poNumber, l.brokerReference].map(norm).some(r => r && refs.includes(r))
  );
}
