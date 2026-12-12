import { CustomerEntity, Driver, Load, Settlement } from '../types';
import { hasPermission } from './rbac';

/** CSV formula injection protection. Numeric values stay numeric. */
export function csvCell(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  const raw = String(value ?? '');
  const dangerous = /^[=+\-@\t\r]/.test(raw);
  const safe = dangerous ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function rowsToCsv(rows: unknown[][]): string {
  return rows.map(row => row.map(csvCell).join(',')).join('\n');
}
/** Remove the protective apostrophe added by csvCell. */
export function stripCsvGuard(value: string): string {
  return value.startsWith("'") && /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value;
}

export function ssnLast4(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.slice(-4);
}
export function maskSsn(last4?: string): string {
  const digits = ssnLast4(last4);
  return digits ? `***-**-${digits}` : '';
}
export function sanitizeDriverSsn<T extends Partial<Driver>>(driver: T): T {
  // Status/truck-only updates must not wipe an existing ssnLast4.
  if (!Object.prototype.hasOwnProperty.call(driver, 'ssn')) return driver;
  const last4 = ssnLast4(driver.ssn) || ssnLast4(driver.ssnLast4);
  return { ...driver, ssn: undefined, ssnLast4: last4 || driver.ssnLast4 } as T;
}

/** Payload flags for Firestore: full SSN is always deleted, last4 retained. */
export function employeeSsnSavePayload(driver: Partial<Driver>): { ssnLast4?: string; deleteSsn: true } {
  return {
    ssnLast4: ssnLast4(driver.ssn) || ssnLast4(driver.ssnLast4) || undefined,
    deleteSsn: true,
  };
}

export function normalizeCustomerKey(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|corporation|company|co)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}
export function isDuplicateCustomer(
  candidate: { id?: string; name?: string; mcNumber?: string },
  customers: CustomerEntity[]
): boolean {
  const key = normalizeCustomerKey(candidate.name);
  const mc = String(candidate.mcNumber || '').trim().toLowerCase();
  return customers.some(c => {
    if (candidate.id && c.id === candidate.id) return false;
    if (key && normalizeCustomerKey(c.name) === key) return true;
    return !!mc && String(c.mcNumber || '').trim().toLowerCase() === mc;
  });
}
export const CUSTOMER_DUPLICATE_MESSAGE = 'A customer with this name or MC number already exists.';

export function validateNonNegative(raw: unknown, label: string): { ok: boolean; value: number; error?: string } {
  if (raw === '' || raw === null || raw === undefined) return { ok: true, value: 0 };
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(n)) return { ok: false, value: 0, error: `${label} must be a valid number.` };
  if (n < 0) return { ok: false, value: 0, error: `${label} cannot be negative.` };
  return { ok: true, value: Math.round((n + Number.EPSILON) * 100) / 100 };
}
export function validateLoadRate(rate: unknown, status: string): { ok: boolean; error?: string } {
  const parsed = validateNonNegative(rate, 'Rate');
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.value === 0 && status !== 'tonu') return { ok: false, error: 'Rate must be greater than 0 unless the load is TONU.' };
  return { ok: true };
}

export const STALE_RECORD_MESSAGE = 'This record was changed by someone else. Reload and try again.';
export function assertCurrentVersion(recordUpdatedAt?: string, formUpdatedAt?: string): void {
  if (formUpdatedAt !== undefined && recordUpdatedAt !== formUpdatedAt) throw new Error(STALE_RECORD_MESSAGE);
}

export function truckDeleteBlockReason(
  truck: { id: string; truckNumber?: string; number?: string },
  loads: Load[],
  trips: Array<{ truckId?: string }>
): string | null {
  const loadCount = loads.filter(l => l.truckId === truck.id).length;
  const tripCount = trips.filter(t => t.truckId === truck.id).length;
  const number = truck.number || truck.truckNumber || 'this truck';
  if (loadCount > 0) return `Truck ${number} is on ${loadCount} load${loadCount === 1 ? '' : 's'}. Mark inactive instead.`;
  if (tripCount > 0) return `Truck ${number} is on ${tripCount} trip${tripCount === 1 ? '' : 's'}. Mark inactive instead.`;
  return null;
}
export function customerDeleteBlockReason(
  customer: { id: string; name?: string },
  loads: Load[],
  invoices: Array<{ customerId?: string; customerName?: string }>
): string | null {
  const loadCount = loads.filter(l => l.customerId === customer.id).length;
  const invoiceCount = invoices.filter(i => i.customerId === customer.id).length;
  const name = customer.name || 'This customer';
  if (loadCount > 0) return `${name} is used in ${loadCount} load${loadCount === 1 ? '' : 's'}. Mark inactive instead.`;
  if (invoiceCount > 0) return `${name} is used in ${invoiceCount} invoice${invoiceCount === 1 ? '' : 's'}. Mark inactive instead.`;
  return null;
}
export function personDeleteBlockReason(
  person: { id: string; firstName?: string; lastName?: string },
  loads: Load[],
  settlements: Settlement[]
): string | null {
  const loadCount = loads.filter(l => l.driverId === person.id || l.dispatcherId === person.id).length;
  const settlementCount = settlements.filter(s => s.driverId === person.id || s.dispatcherId === person.id || s.payeeId === person.id).length;
  const name = `${person.firstName || ''} ${person.lastName || ''}`.trim() || 'This person';
  if (loadCount > 0) return `${name} has ${loadCount} load${loadCount === 1 ? '' : 's'}. Mark inactive instead.`;
  if (settlementCount > 0) return `${name} has ${settlementCount} settlement${settlementCount === 1 ? '' : 's'}. Mark inactive instead.`;
  return null;
}

export function defaultTaxTypeForNewDriver(driverType?: string): '1099' | undefined {
  return driverType === 'OwnerOperator' ? '1099' : undefined;
}
export function validateTruckNumber(number: string, trucks: Array<{ number?: string; truckNumber?: string }>): void {
  const value = String(number || '').trim();
  if (!value) throw new Error('Truck number is required.');
  if ((trucks || []).some(t => String(t.number || t.truckNumber || '').trim().toLowerCase() === value.toLowerCase())) {
    throw new Error(`Truck number ${value} already exists.`);
  }
}
export function canMutateInvoice(status?: string): boolean {
  return status !== 'paid';
}
export function shouldClearOnLogout(key: string): boolean {
  return key.includes('company_profile') || key.startsWith('tms_import_') || key.includes('activeTenantId');
}
export function recoveredExpenseIds(settlement: Settlement): string[] {
  return (settlement.recoveredExpenses || []).map(r => r.expenseId);
}

export function brokerDeleteBlockReason(broker: { id: string; name?: string }, loads: Load[]): string | null {
  const count = (loads || []).filter(l => l.brokerId === broker.id).length;
  return count > 0 ? `${broker.name || 'This broker'} is used in ${count} load${count === 1 ? '' : 's'}. Mark inactive instead.` : null;
}
export function trailerDeleteBlockReason(trailer: { id: string; trailerNumber?: string }, loads: Load[]): string | null {
  const count = (loads || []).filter(l => l.trailerId === trailer.id).length;
  return count > 0 ? `Trailer ${trailer.trailerNumber || ''} is on ${count} load${count === 1 ? '' : 's'}. Mark inactive instead.`.trim() : null;
}

export function isActiveBroker(broker: { isActive?: boolean }): boolean {
  return broker.isActive !== false;
}
export function isActiveTrailer(trailer: { status?: string }): boolean {
  return trailer.status !== 'inactive';
}
export async function deleteThenUpdate(
  remove: () => Promise<void>,
  onSuccess: () => void,
  onError: (error: unknown) => void
): Promise<void> {
  try {
    await remove();
    onSuccess();
  } catch (error) {
    onError(error);
  }
}

/** Delete shows only for roles that may delete invoices, and never on a paid invoice. */
export function canShowInvoiceDelete(role: string | undefined, invoice: { status?: string }, paidByFactor = false): boolean {
  return !!role && hasPermission(role as never, 'invoices', 'delete') && canMutateInvoice(invoice.status) && !paidByFactor;
}
