import { Load, LoadStatus, NewLoadInput } from '../types';

const POSTED_FIELDS = [
  'invoiceId', 'invoiceNumber', 'invoicedAt', 'settlementId', 'settlementNumber', 'settledAt',
  'dispatcherSettlementId', 'dispatcherSettlementNumber', 'dispatcherPaid', 'dispatcherPaidDate',
  'paymentReceived', 'paymentReceivedDate', 'paymentAmount', 'paymentStatus', 'paidAt', 'paidAmount',
  'factoringStatus', 'factoringInvoiceId', 'factoredDate', 'fundedAt', 'fundingStatus',
  'actualReceived', 'factoringPaymentReference',
];
const ESTIMATE_FIELDS = [
  'isFactored', 'factoringCompanyId', 'factoringCompanyName', 'factoringFeePercent',
  'factoringFee', 'factoredAmount', 'expectedNet',
];

/** Dispatchers can quote factoring on a new booking. Edits must leave billing untouched. */
export function dispatchLoadFields(input: NewLoadInput, keepEstimate: boolean): NewLoadInput {
  const patch = { ...input };
  for (const key of POSTED_FIELDS) Reflect.deleteProperty(patch, key);
  if (!keepEstimate) {
    for (const key of ESTIMATE_FIELDS) Reflect.deleteProperty(patch, key);
  }
  return patch;
}

export function buildLoadCopy(load: Load): Partial<Load> {
  const copy: Partial<Load> = {
    ...dispatchLoadFields(load, false),
    loadNumber: load.loadNumber + '-COPY',
    status: LoadStatus.Available,
    isLocked: false,
    isFactored: false,
  };
  for (const key of ['id', 'createdAt', 'updatedAt', 'deliveredAt', 'completedAt', 'lockedAt',
    'tripId', 'tripNumber', 'statusHistory', 'importedAsDelivered']) {
    Reflect.deleteProperty(copy, key);
  }
  return copy;
}
