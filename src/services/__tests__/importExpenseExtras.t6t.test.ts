import { describe, it, expect } from 'vitest';
import { importedExpenseExtras, mapImportColumns } from '../importCsv';

const trucks = [{ id: 't1', number: 'T101' }, { id: 'o3', number: 'O203' }];

describe('T6t expense import reads Truck, Status, Paid by and Vendor', () => {
  it('truck matched by number, approved, company paid, vendor kept', () => {
    expect(importedExpenseExtras({ truck: 't101', status: 'Approved', paidBy: '', vendor: 'Rush Truck Center' }, trucks))
      .toEqual({ status: 'approved', paidBy: 'company', truckId: 't1', truckNumber: 'T101', vendor: 'Rush Truck Center' });
  });
  it('owner operator paid, unknown truck kept as text, blank status stays pending (old behavior)', () => {
    expect(importedExpenseExtras({ truck: 'X999', paidBy: 'Owner Operator' }, trucks))
      .toEqual({ status: 'pending', paidBy: 'owner_operator', truckNumber: 'X999' });
    expect(importedExpenseExtras({}, trucks)).toEqual({ status: 'pending', paidBy: 'company' });
  });
  it('the columns are found from the file header', () => {
    const fields = { type: ['type'], amount: ['amount'], date: ['date'], description: ['description'], state: ['state'], gallons: ['gallons'], truck: ['truck', 'unit'], status: ['status'], paidBy: ['paidby'], vendor: ['vendor'] };
    expect(mapImportColumns(['Type', 'Amount', 'Date', 'Description', 'Truck', 'Status', 'Paid By', 'Vendor'], fields))
      .toMatchObject({ Truck: 'truck', Status: 'status', 'Paid By': 'paidBy', Vendor: 'vendor' });
  });
});
