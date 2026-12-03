import { IFTARateTable } from './iftaRates';
import { validateNonNegative } from './dataSafety';

export function parseIFTARatesCsv(text: string, base: IFTARateTable): IFTARateTable {
  const rates = { ...base.rates };
  text.split(/\r?\n/).forEach(line => {
    const [stateRaw, rateRaw] = line.split(',').map(v => v.trim());
    const state = stateRaw?.toUpperCase();
    const rate = Number(rateRaw);
    if (/^[A-Z]{2}$/.test(state || '') && Number.isFinite(rate) && rate >= 0) {
      rates[state!] = rate;
    }
  });
  return { ...base, rates };
}

export function isPickerActive(item: { status?: string; isActive?: boolean }): boolean {
  return item.isActive !== false && item.status !== 'inactive';
}

export function validateInvoiceAmount(value: unknown): { ok: boolean; error?: string } {
  const parsed = validateNonNegative(value, 'Invoice amount');
  if (!parsed.ok) return parsed;
  if (parsed.value <= 0) return { ok: false, error: 'Invoice amount must be greater than 0.' };
  return { ok: true };
}

export function validateTripMiles(value: unknown): { ok: boolean; error?: string } {
  return validateNonNegative(value, 'Trip miles');
}

export function validateSettlementManualEntries(entries: Record<string, unknown>): { ok: boolean; error?: string } {
  for (const [key, raw] of Object.entries(entries)) {
    if (raw === undefined || raw === null || raw === '') continue;
    const parsed = validateNonNegative(raw, key);
    if (!parsed.ok) return parsed;
  }
  return { ok: true };
}

export function zeroManualSettlementEntries(): Record<string, number> {
  return { insurance:0, fuel:0, dispatch:0, cashAdvance:0, other:0, tonu:0, layover:0, detention:0 };
}
export function resetSettlementManualEntries(setters: Record<string, (value: number) => void>): void {
  for (const setter of Object.values(setters)) setter(0);
}

export function applySettlementPayeeChange(args: {
  type: 'driver' | 'dispatcher';
  value: string;
  setDriver: (v: string) => void;
  setDispatcher: (v: string) => void;
  setLoads: (v: string[]) => void;
  manualSetters: Record<string, (v: number) => void>;
}): void {
  if (args.type === 'driver') args.setDriver(args.value);
  else args.setDispatcher(args.value);
  args.setLoads([]);
  for (const setter of Object.values(args.manualSetters)) setter(0);
}

export function completeAddLoadsToSettlement(setters: {
  close: () => void;
  clearLoads: () => void;
  clearDriver: () => void;
  clearDispatcher: () => void;
}): void {
  setters.close();
  setters.clearLoads();
  setters.clearDriver();
  setters.clearDispatcher();
}
