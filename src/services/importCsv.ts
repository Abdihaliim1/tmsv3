import { LoadStatus } from '../types';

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
  const value = String(status || '').trim().toLowerCase();
  return (VALID_STATUSES.has(value as LoadStatus) ? value : LoadStatus.Available) as LoadStatus;
}
export function parseImportedMiles(raw: unknown): { ok: boolean; value: number; error?: string } {
  const text = String(raw ?? '').trim();
  if (!text) return { ok: true, value: 0 };
  const value = Number(text);
  if (!Number.isFinite(value)) return { ok: false, value: 0, error: `Row miles "${text}" is not a number` };
  return { ok: true, value };
}
export function skippedRowsCsv(rows: Array<{ row: number; reason: string }>): string {
  return [['Row', 'Reason'], ...rows.map(r => [r.row, r.reason])]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

export function clearedImportState(): { selectedFiles: never[]; parsedData: never[]; fieldMapping: Record<string, string> } {
  return { selectedFiles: [], parsedData: [], fieldMapping: {} };
}
