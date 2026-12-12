import type { Invoice } from '../types';

type LoadShare = { loadId: string; revenue: number };
export type InvoiceFeesByLoad = ReadonlyMap<string, number>;
const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100);

/**
 * Largest remainder in integer cents. Keep the caller's order, but break
 * exact ties by load ID so sorting the table cannot move a penny.
 */
export function allocateLoadAmounts(total: number, rows: LoadShare[]) {
  if (!rows.length) return [];
  const totalCents = BigInt(cents(total));
  const weights = rows.map(r => BigInt(Math.max(0, cents(r.revenue || 0))));
  const sum = weights.reduce((a, b) => a + b, BigInt(0));
  const divisor = sum || BigInt(rows.length);
  const parts = rows.map(({ loadId }, index) => {
    // The product of two valid cent amounts can exceed Number.MAX_SAFE_INTEGER.
    const product = totalCents * (sum ? weights[index] : BigInt(1));
    return { loadId, share: product / divisor, remainder: product % divisor };
  });
  const left = totalCents - parts.reduce((n, p) => n + p.share, BigInt(0));
  const ranked = [...parts].sort((a, b) =>
    Number(b.remainder - a.remainder) || (a.loadId < b.loadId ? -1 : a.loadId > b.loadId ? 1 : 0)
  );
  for (let i = 0; i < Number(left); i++) ranked[i].share += BigInt(1);
  return parts.map(p => ({ loadId: p.loadId, amount: Number(p.share) / 100 }));
}

/**
 * The caller supplies all linked loads before filtering. For a historical
 * invoice with one missing load the invoice balance gives its exact weight.
 * If several loads are unavailable, prorate only the known portion.
 */
export function allocateInvoiceFee(invoice: Invoice, linked: LoadShare[], percent: number) {
  const ids = new Set(invoice.loadIds || []);
  if (invoice.loadId) ids.add(invoice.loadId);
  const known = linked.reduce((n, r) => n + cents(r.revenue), 0);
  const gross = cents(Number(invoice.amount) || 0) || known;
  const fee = Number(invoice.factoringFee) > 0
    ? Number(invoice.factoringFee)
    : cents((gross / 100) * (percent / 100)) / 100;
  linked.forEach(r => ids.delete(r.loadId));
  if (ids.size === 1 && gross > known) {
    const remaining = { loadId: [...ids][0], revenue: (gross - known) / 100 };
    return allocateLoadAmounts(fee, [...linked, remaining]).slice(0, linked.length);
  }
  const portion = ids.size && gross > known ? fee * known / gross : fee;
  return allocateLoadAmounts(portion, linked);
}
