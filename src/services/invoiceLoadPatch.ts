import { Invoice, Load, LoadStatus } from '../types';
import { User } from '../context/AuthContext';
import { getLoadAllocatedFee } from './factoringFunding';
import type { InvoiceFeesByLoad } from './loadAllocation';
import { resolveDefaultFactoringPercent } from './businessLogic';

export function buildInvoiceLinkedLoadPatch(
  load: Load,
  invoice: Invoice,
  authUser: User | null,
  factoringCompanies: Array<{ id: string; feePercentage?: number }> = [],
  invoiceFeesByLoad?: InvoiceFeesByLoad
): Partial<Load> {
  const invoicedAt = new Date().toISOString();
  const factoredPatch = invoice.isFactored ? {
    isFactored: true as const,
    factoringCompanyId: invoice.factoringCompanyId,
    factoringCompanyName: invoice.factoringCompanyName,
    factoringFeePercent: invoice.factoringFeePercent,
    factoringFee: getLoadAllocatedFee(load, invoice, resolveDefaultFactoringPercent(factoringCompanies), invoiceFeesByLoad),
    factoredDate: invoice.factoredDate || invoice.factorSubmittedDate,
  } : {};
  return {
    ...factoredPatch,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    invoicedAt,
    status: LoadStatus.Invoiced,
    statusHistory: [
      ...(load.statusHistory || []),
      { status: LoadStatus.Invoiced, timestamp: invoicedAt,
        changedBy: authUser?.displayName || authUser?.email || 'system',
        changedByRole: (authUser?.role as 'admin' | 'dispatcher' | 'driver' | 'viewer') || 'system',
        changedByUserId: authUser?.uid,
        note: `Invoiced as ${invoice.invoiceNumber}` },
    ],
  };
}
