// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'admin', uid: 'u-admin' }));
const tms = vi.hoisted(() => ({
  loads: [{ id: 'l1', loadNumber: 'ACME-1', customerName: 'Acme Foods', driverId: 'e-driver' }, { id: 'l2', loadNumber: 'ACME-2', customerName: 'Acme Foods', driverId: 'e-other' }],
  invoices: [{ id: 'i1', invoiceNumber: 'INV-1', customerName: 'Acme Foods' }],
  settlements: [], trucks: [], trailers: [],
  employees: [{ id: 'e-driver', firstName: 'Dan', lastName: 'Drive', employeeType: 'driver', linkedUserId: 'u-driver' }],
  brokers: [{ id: 'b1', name: 'Acme Logistics' }], customers: [],
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: h.uid, role: h.role } }) }));
import { GlobalSearch } from '../GlobalSearch';

const type = (q: string) => fireEvent.change(screen.getByLabelText('Search everything'), { target: { value: q } });

describe('T6t search everywhere: headings, brokers, roles', () => {
  it('admin: results under Loads, Invoices and Brokers headings', () => {
    h.role = 'admin'; h.uid = 'u-admin';
    render(<GlobalSearch onClose={vi.fn()} onNavigate={vi.fn()} />);
    type('acme');
    const names = screen.getAllByRole('group').map(g => g.getAttribute('aria-label'));
    expect(names).toEqual(['Load results', 'Invoice results', 'Broker results']);
    expect(within(screen.getByRole('group', { name: 'Load results' })).getAllByRole('option')).toHaveLength(2);
  });
  it('driver: only his own load (matched through his linked employee), no invoices or brokers', () => {
    h.role = 'driver'; h.uid = 'u-driver';
    render(<GlobalSearch onClose={vi.fn()} onNavigate={vi.fn()} />);
    type('acme');
    const options = screen.getAllByRole('option').map(o => o.textContent);
    expect(options).toEqual([expect.stringContaining('ACME-1')]);
  });
});
