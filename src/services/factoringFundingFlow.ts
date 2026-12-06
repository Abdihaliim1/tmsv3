import { Invoice, Load } from '../types';
import { hasPermission } from './rbac';

export function canMarkLoadsFunded(role?: string): boolean {
  return !!role && hasPermission(role as never, 'invoices', 'update');
}

export function isPaidByFactor(invoice: Invoice, loads: Load[]): boolean {
  if (!invoice.isFactored) return false;
  const ids = invoice.loadIds || (invoice.loadId ? [invoice.loadId] : []);
  return ids.length > 0 && ids.every(id => loads.find(l => l.id === id)?.factoringStatus === 'funded');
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
