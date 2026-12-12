import { LoadStatus } from '../types';
import { csvCell } from './dataSafety';

export const MAX_CSV_BYTES = 50 * 1024 * 1024;

/** RFC-ish CSV parsing: quoted commas and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}
export function csvRowsToObjects(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1).map(values => Object.fromEntries(headers.map((h, i) => [h, (values[i] || '').trim()])));
}

const VALID_STATUSES = new Set(Object.values(LoadStatus));
export function normalizeImportedLoadStatus(status?: string): LoadStatus {
  const raw = String(status || '').trim().toLowerCase();
  const value = raw.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const aliases: Record<string, LoadStatus> = {
    'in transit': LoadStatus.InTransit,
    'delivered': LoadStatus.Delivered,
    'delivered with bol': LoadStatus.DeliveredWithBOL,
    'bol': LoadStatus.DeliveredWithBOL,
    'tonu': LoadStatus.TONU,
    'available': LoadStatus.Available,
    'dispatched': LoadStatus.Dispatched,
    'invoiced': LoadStatus.Invoiced,
    'paid': LoadStatus.Paid,
    'completed': LoadStatus.Completed,
    'cancelled': LoadStatus.Cancelled,
  };
  if (aliases[value]) return aliases[value];
  return (VALID_STATUSES.has(raw as LoadStatus) ? raw : LoadStatus.Available) as LoadStatus;
}
export function parseImportedMiles(raw: unknown): { ok: boolean; value: number; error?: string } {
  const text = String(raw ?? '').replace(/,/g, '').trim();
  if (!text) return { ok: true, value: 0 };
  const value = Number(text);
  if (!Number.isFinite(value)) return { ok: false, value: 0, error: `Row miles "${text}" is not a number` };
  return { ok: true, value };
}
export function skippedRowsCsv(rows: Array<{ row: number; reason: string }>): string {
  return [['Row', 'Reason'], ...rows.map(r => [r.row, r.reason])]
    .map(r => r.map(v => csvCell(v)).join(','))
    .join('\n');
}

export function clearedImportState(): { selectedFiles: never[]; parsedData: never[]; fieldMapping: Record<string, string> } {
  return { selectedFiles: [], parsedData: [], fieldMapping: {} };
}

export function buildSelectOptions<T extends { id?: string; name?: string; trailerNumber?: string; status?: string; isActive?: boolean }>(items: T[], selectedId?: string, kind: 'trailer' | 'broker' = 'trailer'): Array<{ id: string; label: string; inactive: boolean }> {
  return items
    .filter(item => (kind === 'trailer' ? item.status !== 'inactive' : item.isActive !== false) || item.id === selectedId)
    .map(item => {
      const inactive = kind === 'trailer' ? item.status === 'inactive' : item.isActive === false;
      const base = kind === 'trailer' ? (item.trailerNumber || item.id || '') : (item.name || item.id || '');
      return { id: item.id || '', label: inactive ? `${base} (inactive)` : base, inactive };
    });
}

export function mapImportColumns(
  headers: string[],
  systemFields: Record<string, string[]>
): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  const normalized = headers.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const exactCandidates: Array<{ index: number; field: string; length: number }> = [];
  for (let i = 0; i < headers.length; i++) {
    for (const [field, aliases] of Object.entries(systemFields)) {
      if (!Array.isArray(aliases)) continue;
      for (const alias of aliases) {
        const a = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (a && normalized[i] === a) exactCandidates.push({ index: i, field, length: a.length });
      }
    }
  }
  exactCandidates.sort((a, b) => b.length - a.length);
  for (const candidate of exactCandidates) {
    if (mapping[headers[candidate.index]] || used.has(candidate.field)) continue;
    mapping[headers[candidate.index]] = candidate.field;
    used.add(candidate.field);
  }
  for (let i = 0; i < headers.length; i++) {
    if (mapping[headers[i]]) continue;
    const col = normalized[i];
    if (!col) continue;
    let best: { field: string; score: number } | null = null;
    for (const [field, aliases] of Object.entries(systemFields)) {
      if (!Array.isArray(aliases) || used.has(field)) continue;
      for (const alias of aliases) {
        const a = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!a) continue;
        const exact = col === a;
        if (exact) { best = { field, score: 10000 + a.length }; break; }
        if (col.includes(a) && (!best || a.length > best.score)) best = { field, score: a.length };
      }
      if (best?.score && best.score >= 10000) break;
    }
    if (best) { mapping[headers[i]] = best.field; used.add(best.field); }
  }
  return mapping;
}

export function validateNonNegativeImportNumber(value: unknown, label: string): { ok: boolean; error?: string } {
  if (value === undefined || value === null || String(value).trim() === '') return { ok: true };
  const n = Number(String(value).trim());
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a number` };
  if (n < 0) return { ok: false, error: `${label} cannot be negative` };
  return { ok: true };
}

export function validateImportRowNumbers(dataType: string, row: Record<string, unknown>): string | null {
  const keys = dataType === 'expenses'
    ? [['amount', 'amount'], ['gallons', 'gallons']]
    : [['rate', 'rate'], ['miles', 'miles'], ['fscAmount', 'FSC'], ['detentionAmount', 'detention'], ['lumperAmount', 'lumper']];
  for (const [key, label] of keys) {
    const check = validateNonNegativeImportNumber(row[key], label);
    if (!check.ok) return check.error || `${label} is invalid`;
  }
  return null;
}

/** Errors listed on screen after an import; the CSV always has all of them. */
export const IMPORT_ERRORS_SHOWN = 10;

/** Skipped-rows CSV from every import error line ("Row 12: reason"). */
export function skippedRowsCsvFromErrors(errorList: string[]): string {
  return skippedRowsCsv(errorList.map((error) => {
    const m = error.match(/^Row (\d+):\s*(.*)$/);
    return { row: m ? Number(m[1]) : 0, reason: m ? m[2] : error };
  }));
}

/** A clean import may close itself; one with skipped rows stays until closed. */
export function shouldAutoHideImportResult(errors: number): boolean {
  return !(errors > 0);
}

/** Load import money columns besides rate (the loads export writes FSC). */
export const LOAD_IMPORT_MONEY_FIELDS: Record<string, string[]> = {
  fscAmount: ['fsc', 'fscamount', 'fuelsurcharge'],
};

/** Linehaul, FSC and the booked total for an imported load (row already validated non-negative). */
export function importedLoadMoney(row: Record<string, unknown>): { rate: number; fscAmount?: number; grandTotal: number } {
  const num = (v: unknown) => { const n = parseFloat(String(v ?? '').replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
  const rate = num(row.rate);
  const fsc = num(row.fscAmount);
  return { rate, ...(fsc > 0 ? { fscAmount: fsc } : {}), grandTotal: Math.round((rate + fsc) * 100) / 100 };
}

/** Imported money as saved on the load: an FSC amount also turns FSC on, so Edit keeps it. */
export function importedLoadFields(row: Record<string, unknown>): { rate: number; fscAmount?: number; hasFSC?: boolean; grandTotal: number } {
  const money = importedLoadMoney(row);
  return money.fscAmount ? { ...money, hasFSC: true } : money;
}

/** An imported customer name that matches a saved broker links the load to that broker. */
export function importedLoadBroker(
  customerName: unknown,
  brokers: Array<{ id: string; name?: string }>
): { brokerId?: string; brokerName?: string } {
  const name = String(customerName ?? '').trim();
  if (!name) return {};
  const match = brokers.find(b => String(b.name || '').trim().toLowerCase() === name.toLowerCase());
  return match ? { brokerId: match.id, brokerName: match.name } : {};
}

/**
 * Optional expense import columns: Truck (matched by truck number), Status
 * (approved, pending or rejected; pending when blank or unknown), Paid by
 * (company, owner_operator or tracked_only; company when blank) and Vendor.
 */
export function importedExpenseExtras(
  row: Record<string, unknown>,
  trucks: Array<{ id: string; number?: string; truckNumber?: string }>
): { status: 'pending' | 'approved' | 'rejected'; paidBy: 'company' | 'owner_operator' | 'tracked_only'; truckId?: string; truckNumber?: string; vendor?: string } {
  const st = String(row.status ?? '').trim().toLowerCase();
  const status = st === 'approved' || st === 'rejected' ? st : 'pending';
  const pb = String(row.paidBy ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const paidBy = pb === 'owner_operator' || pb === 'tracked_only' ? pb : 'company';
  const tn = String(row.truck ?? '').trim().toLowerCase();
  const truck = tn ? trucks.find(t => String(t.number || t.truckNumber || '').trim().toLowerCase() === tn) : undefined;
  const vendor = String(row.vendor ?? '').trim();
  return {
    status,
    paidBy,
    ...(truck ? { truckId: truck.id, truckNumber: truck.number || truck.truckNumber } : tn ? { truckNumber: String(row.truck).trim() } : {}),
    ...(vendor ? { vendor } : {}),
  };
}

export class DuplicateExpenseImport extends Error {
  constructor() { super('Expense already imported (skipped)'); }
}

/**
 * Scope occurrence numbers to one source file. Two equal tolls in that file
 * are distinct, but retrying it after any failed row reproduces both keys.
 * Use source values, never a resolved truck ID or a default date from today.
 */
export function expenseImportKey(
  row: Record<string, unknown>,
  occurrences: Map<string, number>
): string {
  const text = (value: unknown) => String(value ?? '').trim().toLowerCase();
  const reference = text(row.transactionId);
  if (reference) return 'expense-id|' + JSON.stringify([text(row.vendor), reference]);
  const key = JSON.stringify([text(row.date), text(row.type), Number(row.amount), text(row.description),
    text(row.truck), text(row.paidBy), text(row.vendor), text(row.state), Number(row.gallons || 0)]);
  const occurrence = (occurrences.get(key) ?? 0) + 1;
  occurrences.set(key, occurrence);
  return 'expense-row|' + key + '|' + occurrence;
}
