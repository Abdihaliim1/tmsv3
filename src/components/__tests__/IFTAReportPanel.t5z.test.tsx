// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [
    { id:'l1', loadNumber:'L1', status:'delivered', deliveryDate:'2026-11-10', stateMiles:[{state:'TX',miles:500}], truckId:'t1', driverId:'d1' },
    { id:'l2', loadNumber:'L2', status:'in_transit', pickupDate:'2026-11-11', deliveryDate:'2026-11-12', stateMiles:[{state:'TX',miles:1800}], truckId:'t1', driverId:'d1' },
    { id:'l3', loadNumber:'L3', status:'cancelled', pickupDate:'2026-11-11', deliveryDate:'2026-11-12', stateMiles:[{state:'TX',miles:200}], truckId:'t1', driverId:'d1' },
  ],
  expenses: [], drivers:[{id:'d1',type:'Company'}], trucks:[{id:'t1',ownership:'owned'}], trips:[],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ iftaRates:{ rates:{ TX:0.2 }, source:'test', effectiveDate:'2026-01-01' } } }) }));
import IFTAReportPanel from '../IFTAReportPanel';
describe('T5z IFTA panel status', () => {
  it('counts delivered only and lists excluded statuses', () => {
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.getAllByText('500').length).toBeGreaterThan(0);
    expect(screen.getByText(/Not in company IFTA: 2,000 miles/)).toBeTruthy();
    expect(screen.getByText(/In Transit \(counted when delivered\): 1,800 mi/)).toBeTruthy();
    expect(screen.getByText(/Cancelled or TONU: 200 mi/)).toBeTruthy();
    expect(screen.queryByText(/DO NOT FILE/)).toBeNull();
  });
});
