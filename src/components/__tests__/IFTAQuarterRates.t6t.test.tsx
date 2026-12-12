// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const h = vi.hoisted(() => ({
  profile: {
    iftaRateTables: {
      '2026-Q3': { quarter: 'Q3', year: 2026, rates: { TX: 0.1 }, source: 'q3', effectiveDate: '2026-07-01' },
      '2026-Q4': { quarter: 'Q4', year: 2026, rates: { TX: 0.3 }, source: 'q4', effectiveDate: '2026-10-01' },
    },
  } as any,
  update: vi.fn(async () => {}),
  state: {
    loads: [{ id: 'l1', loadNumber: 'L1', status: 'delivered', deliveryDate: '2026-11-10', stateMiles: [{ state: 'TX', miles: 600 }], truckId: 't1', driverId: 'd1' }],
    expenses: [], drivers: [{ id: 'd1', type: 'Company' }], trucks: [{ id: 't1', ownership: 'owned' }], trips: [],
  },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => h.state }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: h.profile, updateCompanyProfile: h.update }) }));
import IFTAReportPanel from '../IFTAReportPanel';
import IFTARatesSettings from '../IFTARatesSettings';

describe('T6t IFTA uses each quarter its own rate table', () => {
  it('Q4 2026 report uses the Q4 rate (0.3), not Q3', () => {
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    const row = screen.getByText('TX').closest('tr')!;
    expect(row.textContent).toContain('0.3');
    expect(row.textContent).not.toContain('0.1');
  });
  it('Settings: picking a quarter shows its table, and saving keeps the other quarters', async () => {
    render(<IFTARatesSettings />);
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2026' } });
    fireEvent.change(screen.getByLabelText('Quarter'), { target: { value: 'Q3' } });
    const tx = () => screen.getByText('TX').parentElement!.querySelector('input') as HTMLInputElement;
    await waitFor(() => expect(tx().value).toBe('0.1'));
    fireEvent.change(tx(), { target: { value: '0.15' } });
    fireEvent.click(screen.getByText('Save IFTA Rates'));
    await waitFor(() => expect(h.update).toHaveBeenCalled());
    const arg = (h.update.mock.calls[0] as any[])[0];
    expect(arg.iftaRateTables['2026-Q3'].rates.TX).toBe(0.15);
    expect(arg.iftaRateTables['2026-Q4'].rates.TX).toBe(0.3);
  });
});
