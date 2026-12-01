import { LoadStatus } from '../types';
type StatusHistoryEntry = NonNullable<import('../types').Load['statusHistory']>[number];
export function canImportAsDelivered(role: string | undefined, status: LoadStatus | string | undefined, importedFlag: boolean | undefined): boolean {
  return status === LoadStatus.Delivered && importedFlag === true && role === 'admin';
}
export function importedDeliveredHistory(now: string, changedBy: string, userId?: string): StatusHistoryEntry[] {
  return [{ status: LoadStatus.Delivered, timestamp: now, changedBy, changedByRole: 'admin', changedByUserId: userId, note: 'Imported as delivered' }];
}
