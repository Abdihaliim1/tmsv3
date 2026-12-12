import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { parseFuelCardCsv } from '../fuelCardImport';
import { csvRowsToObjects } from '../importCsv';

describe('T6t QA-DATA/2026 files load cleanly in the app importers', () => {
  it('every fuel card file: all diesel lines read, only DEF skipped', () => {
    let lines = 0;
    for (const f of readdirSync('QA-DATA/2026/fuel-card')) {
      const r = parseFuelCardCsv(readFileSync(`QA-DATA/2026/fuel-card/${f}`, 'utf8'));
      expect(r.missingColumns).toEqual([]);
      expect(r.skipped.every(s => s.reason === 'DEF is not fuel for IFTA')).toBe(true);
      lines += r.rows.length;
    }
    expect(lines).toBe(902);
  });
  it('expenses file: 466 rows, every row has type, amount, date and an approved status', () => {
    const rows = csvRowsToObjects(readFileSync('QA-DATA/2026/expenses-2026.csv', 'utf8'));
    expect(rows).toHaveLength(466);
    expect(rows.every(r => r.Type && Number(r.Amount) > 0 && /^2026-\d\d-\d\d$/.test(r.Date) && r.Status === 'approved')).toBe(true);
  });
});
