// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => ({
  state: {
    loads: [{ id:'l1', loadNumber:'L1', status:'delivered', deliveryDate:'2026-11-10', stateMiles:[{ state:'TX', miles:500 }], truckId:'t1', driverId:'d1' }],
    expenses: [], drivers: [{ id:'d1', type:'Company' }], trucks: [{ id:'t1', ownership:'owned' }], trips: [] as any[],
  },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => h.state }));
const profile = { iftaRates: { rates: { TX: 0.2, OK: 0.19 }, source: 'test', effectiveDate: '2026-01-01' } };
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: profile }) }));
import IFTAReportPanel from '../IFTAReportPanel';
describe('T6t IFTA panel follows trips', () => {
  it('a new empty move shows without other data changing', () => {
    const r = render(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.queryByText('OK')).toBeNull();
    h.state = { ...h.state, trips: [{ id:'t9', tripNumber:'TR-9', isEmptyMove:true, fromState:'OK', toState:'OK', totalMiles:300, pickupDate:'2026-11-12', truckId:'t1', driverId:'d1', status:'completed' }] };
    r.rerender(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.getByText('OK')).toBeTruthy();
  });
});
describe('T6t IFTA missing state miles amount', () => {
  it('a load with no state split shows its miles under Missing state miles', () => {
    h.state = { ...h.state, trips: [], loads: [{ id:'l2', loadNumber:'L2', status:'delivered', deliveryDate:'2026-11-10', miles:900, truckId:'t1', driverId:'d1' } as any] };
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.getByText(/Missing state miles: 900 mi/)).toBeTruthy();
  });
});
describe('T6t IFTA leaves out O/O fuel', () => {
  it('fuel bought for an O/O driver does not add a state row', () => {
    h.state = { ...h.state, trips: [],
      drivers: [{ id:'d1', type:'Company' }, { id:'d2', type:'OwnerOperator' }] as any,
      loads: [{ id:'l1', loadNumber:'L1', status:'delivered', deliveryDate:'2026-11-10', stateMiles:[{ state:'TX', miles:500 }], truckId:'t1', driverId:'d1' } as any],
      expenses: [{ id:'e1', type:'fuel', date:'2026-11-11', state:'OK', gallons:50, amount:200, paidBy:'company', driverId:'d2' }] as any };
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.queryByText('OK')).toBeNull();
  });
});
