import { Invoice, Load } from '../types';
import { hasPermission } from './rbac';
import { isLoadFunded, isLoadHeld } from './factoringFunding';

export function canMarkLoadsFunded(role?: string): boolean {
  return !!role && hasPermission(role as never, 'invoices', 'update');
}

/**
 * Owner rule: a factored invoice is paid by the factor when all its loads are
 * funded, or (no loads) the invoice itself is marked funded. Uses the same
 * "funded" test as the balance and AR (isLoadFunded), so screens agree.
 */
export function isPaidByFactor(invoice: Invoice, loads: Load[]): boolean {
  if (!invoice.isFactored) return false;
  const ids = invoice.loadIds && invoice.loadIds.length > 0 ? invoice.loadIds : (invoice.loadId ? [invoice.loadId] : []);
  if (ids.length === 0) return invoice.fundingStatus === 'funded';
  return ids.every(id => {
    const load = loads.find(l => l.id === id);
    return !!load && isLoadFunded(load);
  });
}

export async function markLoadFundedFlow(input: {
  canEdit: boolean;
  load: Load;
  patch: Partial<Load>;
  invoice?: Invoice | null;
  nextLoads: Load[];
  buildInvoicePatch: (nextLoads: Load[]) => Partial<Invoice>;
  updateLoad: (id: string, updates: Partial<Load>, reason?: string) => Promise<unknown>;
  updateInvoice: (id: string, updates: Partial<Invoice>) => Promise<boolean>;
}): Promise<{ ok: boolean; message: string }> {
  if (!input.canEdit) return { ok: false, message: 'You do not have permission to mark loads funded.' };
  await input.updateLoad(input.load.id, input.patch, 'Factoring: Mark Load Funded');
  if (!input.invoice) return { ok: true, message: 'Load marked funded.' };
  const ok = await input.updateInvoice(input.invoice.id, input.buildInvoicePatch(input.nextLoads));
  if (!ok) {
    const oldValues: Record<string, unknown> = {};
    Object.keys(input.patch).forEach(key => {
      const value = (input.load as unknown as Record<string, unknown>)[key];
      oldValues[key] = value === undefined ? null : value;
    });
    await input.updateLoad(input.load.id, oldValues as Partial<Load>, 'Factoring: rollback failed funding');
    return { ok: false, message: 'Invoice save failed. The load was not marked funded.' };
  }
  return { ok: true, message: 'Load marked funded.' };
}

export function markAllFundedFlow(input: {
  role?: string;
  items: Array<{ load: { id: string; factoringStatus?: string } }>;
  canMark: (role?: string) => boolean;
  onMessage: (message: string) => void;
}): { ok: boolean; pendingIds: string[]; message: string } {
  if (!input.canMark(input.role)) return { ok: false, pendingIds: [], message: 'You do not have permission to mark loads funded.' };
  const pendingIds = input.items.filter(d => !isLoadFunded(d.load as never) && !isLoadHeld(d.load as never)).map(d => d.load.id);
  if (!pendingIds.length) return { ok: false, pendingIds, message: 'All selected loads are already funded.' };
  return { ok: true, pendingIds, message: '' };
}

export function buildInvoiceFactoringFields(input: {
  isFactored: boolean;
  company?: { id: string; name: string } | null;
  feePercent: number;
  amount: number;
  invoiceDate: string;
}): Record<string, unknown> {
  if (!input.isFactored) return { isFactored: false };
  const fee = Math.round((input.amount * (input.feePercent / 100) + Number.EPSILON) * 100) / 100;
  return {
    isFactored: true,
    factoringCompanyId: input.company?.id,
    factoringCompanyName: input.company?.name,
    factoredDate: input.invoiceDate,
    factoringFeePercent: input.feePercent,
    factoringFee: fee,
    netFundedAmount: Math.round((input.amount - fee + Number.EPSILON) * 100) / 100,
    fundingStatus: 'submitted',
  };
}
