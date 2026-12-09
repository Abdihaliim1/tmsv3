import { describe, it, expect } from 'vitest';
import { parseFuelCardCsv, splitNewFuelRows, toIsoDate } from '../fuelCardImport';

const EFS = `EFS Transaction Report
Account,12345
Transaction Date,Card,Unit,Driver Name,Location,City,State,Product,Qty,Amount,Transaction ID
12/01/2026 07:15,1111,101,Wendy Two,Pilot 123,Amarillo,TX,ULSD,150.25,"$520.40",T-1
12/01/2026 07:16,1111,101,Wendy Two,Pilot 123,Amarillo,TX,DEF,5,$19.95,T-2
12/03/2026,1111,101,Wendy Two,Loves 45,Tulsa,ok,Diesel,120,415.00,T-3
12/04/2026,2222,104,Walter Wage,TA 9,Joplin,MO,Reefer Diesel,40,140.00,T-4
12/05/2026,2222,104,Walter Wage,TA 9,Joplin,Missouri,ULSD,100,350.00,T-5
Total,,,,,,,,415.25,1445.35,`;

describe('T6t fuel card statement import (option B)', () => {
  it('reads an EFS-style CSV with title lines: diesel rows kept with state, city, gallons, amount, unit', () => {
    const r = parseFuelCardCsv(EFS);
    expect(r.missingColumns).toEqual([]);
    expect(r.rows.map(x => [x.date, x.state, x.city, x.gallons, x.amount, x.unit, x.transactionId])).toEqual([
      ['2026-12-01', 'TX', 'Amarillo', 150.25, 520.4, '101', 'T-1'],
      ['2026-12-03', 'OK', 'Tulsa', 120, 415, '101', 'T-3'],
    ]);
  });
  it('skips DEF, reefer fuel, a full state name and the total line, each with a reason', () => {
    const r = parseFuelCardCsv(EFS);
    expect(r.skipped.map(s => s.reason)).toEqual([
      'DEF is not fuel for IFTA',
      'Reefer or off-road fuel is not road fuel for IFTA',
      'State must be 2 letters: "Missouri"',
      'Total line',
    ]);
  });
  it('Comdata-style headers (Trans Date, ST, Gallons, Total) work without setup', () => {
    const r = parseFuelCardCsv('Trans Date,Truck #,ST,Gallons,Total\n2026-12-02,105,KS,98.5,331.20\n');
    expect(r.rows[0]).toMatchObject({ date: '2026-12-02', state: 'KS', gallons: 98.5, amount: 331.2, unit: '105' });
  });
  it('a file without state or gallons columns says which are missing', () => {
    expect(parseFuelCardCsv('Date,Amount\n12/01/2026,50\n').missingColumns).toEqual(['state', 'gallons']);
  });
  it('re-importing the same statement adds nothing; the same line twice in one file counts once', () => {
    const first = parseFuelCardCsv(EFS).rows;
    const existing = new Set(first.map(r => r.importKey));
    expect(splitNewFuelRows(first, existing).fresh).toHaveLength(0);
    expect(splitNewFuelRows([...first, first[0]], new Set()).fresh).toHaveLength(2);
  });
  it('dates: 12/1/26, 2026-12-01 and 12/01/2026 07:15 all read as 2026-12-01; 13/40/2026 is refused', () => {
    expect(['12/1/26', '2026-12-01', '12/01/2026 07:15'].map(toIsoDate)).toEqual(['2026-12-01', '2026-12-01', '2026-12-01']);
    expect(toIsoDate('13/40/2026')).toBeNull();
  });
});
