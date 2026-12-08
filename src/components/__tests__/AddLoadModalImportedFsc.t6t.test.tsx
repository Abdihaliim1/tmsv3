// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
const ctx = vi.hoisted(() => ({
  tms: { employees: [], drivers: [], factoringCompanies: [], brokers: [], trucks: [], trailers: [], addBroker: () => undefined },
  company: { companyProfile: { name: 'Test' } },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ctx.tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ctx.company }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
import AddLoadModal from '../AddLoadModal';

const base = { id: 'l1', loadNumber: 'T1', customerName: 'Acme', originCity: 'A', originState: 'TX', destCity: 'B', destState: 'OK', pickupDate: '2026-12-03', deliveryDate: '2026-12-04', miles: 500, rate: 2000, tonuFee: 250, detentionAmount: 50 } as any;

function grandTotalValue(container: HTMLElement) {
  const label = Array.from(container.querySelectorAll('label')).find(l => l.textContent?.includes('Grand Total'))!;
  return (label.parentElement!.querySelector('input') as HTMLInputElement).value;
}

describe('T6t Edit Load keeps FSC of an imported load', () => {
  it('imported load with FSC $143 and no FSC flag keeps the FSC in the total ($1,811.00)', async () => {
    const { container } = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} editingLoad={{ ...base, status: 'delivered', rate: 1668, fscAmount: 143, tonuFee: 0, detentionAmount: 0, grandTotal: 1811 }} />);
    await waitFor(() => expect(grandTotalValue(container)).toBe('$1811.00'));
  });
});

