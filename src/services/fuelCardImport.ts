import { parseCsv } from './importCsv';
import { IFTA_STATES } from './iftaRates';

// Providers can include Canadian provinces or US jurisdictions outside the
// default rate table. Their rates still need to be supplied before filing.
const jurisdictions = new Set([...IFTA_STATES, 'AK', 'HI', 'DC',
  'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT']);

/**
 * Fuel card statement import (EFS, Comdata, WEX, TCS and similar CSV exports).
 * Columns are found by their header names, so each card's layout works
 * without setup. One fuel purchase per diesel line; other products (DEF,
 * reefer fuel, oil, cash advances, fees) are skipped with the reason shown.
 */

export type FuelCardRow = {
  row: number;
  date: string; // YYYY-MM-DD
  state: string;
  city: string;
  gallons: number;
  amount: number;
  unit: string;
  driver: string;
  transactionId: string;
  importKey: string;
};

export type FuelCardParse = {
  rows: FuelCardRow[];
  skipped: Array<{ row: number; reason: string }>;
  missingColumns: string[];
};

const COLUMNS: Record<string, string[]> = {
  date: ['transaction date', 'trans date', 'tran date', 'date', 'purchase date', 'transaction date/time', 'date/time'],
  state: ['state', 'st', 'location state', 'site state', 'merchant state', 'truck stop state', 'prov/state', 'state/prov'],
  city: ['city', 'location city', 'site city', 'merchant city', 'truck stop city', 'location'],
  gallons: ['gallons', 'qty', 'quantity', 'units', 'diesel gallons', 'fuel gallons', 'tractor gallons', 'volume', 'gal'],
  amount: ['amount', 'total', 'total amount', 'net amount', 'fuel amount', 'tractor amount', 'amt', 'total cost', 'cost', 'invoice amount', 'line amount'],
  unit: ['unit', 'unit #', 'unit number', 'truck', 'truck #', 'truck number', 'vehicle', 'vehicle #', 'tractor', 'tractor #'],
  driver: ['driver', 'driver name', 'card holder', 'cardholder', 'employee', 'driver id'],
  product: ['product', 'item', 'fuel type', 'product code', 'description', 'item description', 'category'],
  transactionId: ['transaction id', 'trans id', 'transaction #', 'trans #', 'invoice', 'invoice #', 'reference', 'ref #', 'auth code'],
};
const REQUIRED = ['date', 'state', 'gallons', 'amount'];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9#/ ]/g, '').trim();

function findColumns(header: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  const h = header.map(norm);
  // Names are in priority order: an exact 'City' column wins over 'Location'.
  for (const [key, names] of Object.entries(COLUMNS)) {
    for (const name of names) {
      const i = h.indexOf(name);
      if (i >= 0) { out[key] = i; break; }
    }
  }
  return out;
}

/** MM/DD/YYYY, M/D/YY, YYYY-MM-DD, with or without a time. */
export function toIsoDate(raw: string): string | null {
  const s = raw.trim().split(/[ T]/)[0];
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const us = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(s);
  if (!iso && !us) return null;
  const year = iso ? Number(iso[1]) : Number(us[3]) + (us[3].length === 2 ? 2000 : 0);
  const month = Number(iso ? iso[2] : us[1]);
  const day = Number(iso ? iso[3] : us[2]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

const num = (raw: string) => {
  const n = Number(String(raw).replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1'));
  return Number.isFinite(n) ? n : NaN;
};

/** Explicit products must identify road diesel. Some diesel-only cards omit this column. */
export function isDieselProduct(product: string): { ok: boolean; reason?: string } {
  const p = product.toLowerCase();
  if (/\bdef\b|exhaust fluid/.test(p)) return { ok: false, reason: 'DEF is not fuel for IFTA' };
  if (/reefer|rfr|off.?road|dyed/.test(p)) return { ok: false, reason: 'Reefer or off-road fuel is not road fuel for IFTA' };
  if (/cash|advance|fee|oil|scale|parking|wash|tire|food|merch/.test(p)) return { ok: false, reason: `Not fuel (${product.trim()})` };
  if (!/\b(diesel|ulsd|dsl|dsl2|d2|b5|b10|b20|biodiesel)\b/.test(p) || /\b(gasoline|gas|petrol|unleaded|additive|treatment|filter|antigel)\b/.test(p)) {
    return { ok: false, reason: 'Review fuel product: ' + (product.trim() || 'missing product') };
  }
  return { ok: true };
}

export function parseFuelCardCsv(text: string): FuelCardParse {
  const all = parseCsv(text);
  // Statements often start with title lines: the header is the first row with date, state, gallons and amount.
  let headerAt = -1;
  let cols: Record<string, number> = {};
  for (let i = 0; i < Math.min(all.length, 25); i++) {
    const c = findColumns(all[i]);
    if (REQUIRED.every(k => k in c)) { headerAt = i; cols = c; break; }
  }
  if (headerAt < 0) {
    const best = all.slice(0, 25).map(findColumns).sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0] || {};
    return { rows: [], skipped: [], missingColumns: REQUIRED.filter(k => !(k in best)) };
  }
  const rows: FuelCardRow[] = [];
  const skipped: Array<{ row: number; reason: string }> = [];
  const get = (r: string[], k: string) => (k in cols ? String(r[cols[k]] ?? '').trim() : '');
  for (let i = headerAt + 1; i < all.length; i++) {
    const r = all[i];
    const rowNo = i + 1;
    if (/^total/i.test(get(r, 'date')) || /^total/i.test(r[0] || '')) { skipped.push({ row: rowNo, reason: 'Total line' }); continue; }
    const product = get(r, 'product');
    const dieselCheck = 'product' in cols ? isDieselProduct(product) : { ok: true };
    if (!dieselCheck.ok) { skipped.push({ row: rowNo, reason: dieselCheck.reason! }); continue; }
    const date = toIsoDate(get(r, 'date'));
    if (!date) { skipped.push({ row: rowNo, reason: `Date not readable: "${get(r, 'date')}"` }); continue; }
    const state = get(r, 'state').toUpperCase();
    if (!/^[A-Z]{2}$/.test(state)) { skipped.push({ row: rowNo, reason: `State must be 2 letters: "${get(r, 'state')}"` }); continue; }
    if (!jurisdictions.has(state)) { skipped.push({ row: rowNo, reason: 'Unknown state or province: ' + state }); continue; }
    const gallons = num(get(r, 'gallons'));
    if (!(gallons > 0)) { skipped.push({ row: rowNo, reason: `Gallons missing or not more than 0: "${get(r, 'gallons')}"` }); continue; }
    const amount = num(get(r, 'amount'));
    if (!(amount > 0)) { skipped.push({ row: rowNo, reason: `Amount missing or not more than 0: "${get(r, 'amount')}"` }); continue; }
    const unit = get(r, 'unit');
    const transactionId = get(r, 'transactionId');
    const g = Math.round(gallons * 1000) / 1000;
    const a = Math.round(amount * 100) / 100;
    rows.push({
      row: rowNo, date, state, city: get(r, 'city'), gallons: g, amount: a, unit, driver: get(r, 'driver'), transactionId,
      importKey: transactionId ? `fuelcard|${transactionId}` : `fuelcard|${date}|${state}|${g}|${a}|${unit}`,
    });
  }
  return { rows, skipped, missingColumns: [] };
}

/** Lines already imported before (same importKey), or twice in the same file. */
export function splitNewFuelRows(rows: FuelCardRow[], existingKeys: Set<string>): { fresh: FuelCardRow[]; duplicates: FuelCardRow[] } {
  const seen = new Set(existingKeys);
  const fresh: FuelCardRow[] = [];
  const duplicates: FuelCardRow[] = [];
  for (const r of rows) {
    if (seen.has(r.importKey)) duplicates.push(r);
    else { seen.add(r.importKey); fresh.push(r); }
  }
  return { fresh, duplicates };
}
