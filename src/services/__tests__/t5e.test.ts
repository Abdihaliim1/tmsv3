import { describe, it, expect } from 'vitest';
import { visibleMenuLabels } from '../../components/Sidebar';
import { calculateInvoice } from '../invoiceGenerator';
import { exportLoadsToCSV } from '../exportService';
import { brokerDeleteBlockReason, trailerDeleteBlockReason } from '../dataSafety';
import { zeroManualSettlementEntries } from '../part2T3d';
import { parseLocalOrDateTime } from '../../utils/dateOnly';
import { roundFactoringFee, calculateTruckPaymentsForPeriod } from '../businessLogic';
import { buildDueInsuranceExpenses } from '../insuranceRecurrence';
import { LoadStatus } from '../../types';
import type { Load } from '../../types';

const load = (patch: Partial<Load> = {}) => ({ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1234.57, deliveryDate:'2026-11-01', pickupDate:'2026-11-01', ...patch } as unknown as Load);

describe('T5e', () => {
  it('hides money menu items for driver/viewer but not admin', () => {
    for (const role of ['driver','viewer']) {
      const labels = visibleMenuLabels(role);
      expect(labels).not.toContain('Invoices');
      expect(labels).not.toContain('Expenses');
      expect(labels).not.toContain('ReportsCombined');
    }
    expect(visibleMenuLabels('admin')).toContain('ReportsCombined');
  });
  it('real invoice calculation rounds fee to 30.86', () => {
    const calc = calculateInvoice({ loads:[load()], isFactored:true, factoringFeePercent:2.5, customerName:'X', invoiceDate:'2026-11-30', dueDate:'2026-12-30' } as never);
    expect(calc.factoringFee).toBe(30.86);
    expect(roundFactoringFee(1234.57,2.5)).toBe(30.86);
  });
  it('keeps a Nov 1 date in November locally', () => {
    const d = parseLocalOrDateTime('2026-11-01')!;
    expect(d.getMonth()).toBe(10);
    expect(d.getDate()).toBe(1);
  });
  it('exports negative amounts as numbers, not guarded text', () => {
    const csv = exportLoadsToCSV([load({ rate:-125.5, grandTotal:-125.5 })]);
    expect(csv).toContain('-125.5');
    expect(csv).not.toContain("'-125.5");
  });
  it('refuses broker/trailer deletes when used and offers inactive reason', () => {
    expect(brokerDeleteBlockReason({ id:'b1', name:'Broker' }, [load({ brokerId:'b1' })])).toContain('Mark inactive');
    expect(trailerDeleteBlockReason({ id:'t1', trailerNumber:'T1' }, [load({ trailerId:'t1' })])).toContain('Mark inactive');
    expect(brokerDeleteBlockReason({ id:'b1', name:'Broker' }, [])).toBeNull();
  });
  it('counts truck insurance once through generated expense rows', () => {
    const truck = { id:'t1', number:'101', monthlyPayment:1000, monthlyInsuranceCost:500, insurancePaidBy:'company', status:'active', purchaseDate:'2026-11-01' } as never;
    const lease = calculateTruckPaymentsForPeriod([truck], new Date(2026,10,1), new Date(2026,10,30));
    const insuranceRows = buildDueInsuranceExpenses([truck], [], [], new Date(2026,10,30));
    expect(lease).toBe(1000);
    expect(insuranceRows.reduce((s,e)=>s+(e.amount||0),0)).toBe(500);
    expect(lease + 500).toBe(1500);
  });
  it('clears every manual settlement box on driver switch', () => {
    expect(Object.values(zeroManualSettlementEntries()).every(v => v === 0)).toBe(true);
  });
});
