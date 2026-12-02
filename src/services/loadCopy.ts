import { Load, LoadStatus } from '../types';
export function buildLoadCopy(load: Load): Partial<Load> {
  const copy: Partial<Load> = {
    ...load,
    loadNumber: `${load.loadNumber}-COPY`,
    status: LoadStatus.Available,
    isLocked: false,
    lockedAt: undefined,

    invoiceId: undefined,
    invoiceNumber: undefined,
    invoicedAt: undefined,
    settlementId: undefined,
    settlementNumber: undefined,
    dispatcherSettlementId: undefined,
    dispatcherSettlementNumber: undefined,
    tripId: undefined,
    tripNumber: undefined,
    isFactored: false,
    factoredDate: undefined,
    factoringCompanyId: undefined,
    factoringCompanyName: undefined,
    factoringFee: undefined,
    factoringStatus: undefined,
    factoringInvoiceId: undefined,
    statusHistory: undefined,
  };
  delete (copy as { id?: string }).id;
  delete copy.createdAt;
  delete copy.updatedAt;
  delete (copy as any).deliveredAt;
  delete (copy as any).completedAt;
  return copy;
}
