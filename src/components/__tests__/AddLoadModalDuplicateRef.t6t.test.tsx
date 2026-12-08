// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { findDuplicateBrokerReference } from '../../services/loadDuplicates';
const ctx = vi.hoisted(() => ({
  tms: { employees: [], drivers: [], factoringCompanies: [], brokers: [], trucks: [], trailers: [], addBroker: () => undefined, refreshLoad: async () => {},
    loads: [{ id: 'old', loadNumber: 'C1-01-02', status: 'delivered', customerName: 'Broker B1', poNumber: 'PO-777' }] },
  company: { companyProfile: { name: 'Test' } },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ctx.tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ctx.company }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
import AddLoadModal from '../AddLoadModal';

describe('T6t warn before entering the same broker load twice', () => {
  it('helper: same broker + same PO is a duplicate; other broker, cancelled or itself is not', () => {
    const loads = ctx.tms.loads as any[];
    expect(findDuplicateBrokerReference(loads, { customerName: 'broker b1', poNumber: ' po-777 ' })?.loadNumber).toBe('C1-01-02');
    expect(findDuplicateBrokerReference(loads, { customerName: 'Broker B2', poNumber: 'PO-777' })).toBeUndefined();
    expect(findDuplicateBrokerReference([{ ...loads[0], status: 'cancelled' }], { customerName: 'Broker B1', poNumber: 'PO-777' })).toBeUndefined();
    expect(findDuplicateBrokerReference(loads, { id: 'old', customerName: 'Broker B1', poNumber: 'PO-777' })).toBeUndefined();
  });
  it('Add Load with the same PO asks first, and does not save if you say no', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onSubmit = vi.fn();
    const { container } = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={onSubmit} />);
    const set = (name: string, value: string) => fireEvent.change(container.querySelector(`[name="${name}"]`)!, { target: { name, value } });
    set('customerName', 'Broker B1'); set('poNumber', 'PO-777');
    set('originCity', 'Wichita'); set('originState', 'KS'); set('destCity', 'Tulsa'); set('destState', 'OK');
    set('rate', '1500'); set('miles', '300'); set('pickupDate', '2026-02-02'); set('deliveryDate', '2026-02-03');
    fireEvent.submit(document.getElementById('add-load-form')!);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(String(confirm.mock.calls[0][0])).toContain('C1-01-02');
    expect(onSubmit).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
});
