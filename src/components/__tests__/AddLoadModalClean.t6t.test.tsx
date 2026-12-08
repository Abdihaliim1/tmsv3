// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
const ctx = vi.hoisted(() => ({
  tms: { employees: [], drivers: [], factoringCompanies: [{ id: 'fc-1', name: 'Test Factor A', feePercentage: 2.5 }], brokers: [], trucks: [], trailers: [], addBroker: () => undefined },
  company: { companyProfile: { name: 'Test' } },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ctx.tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ctx.company }));
import AddLoadModal from '../AddLoadModal';

describe('T6t Add Load: untouched form closes without a discard prompt', () => {
  it('Escape on a new, untouched load closes with no confirm', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onClose = vi.fn();
    render(<AddLoadModal isOpen onClose={onClose} onSubmit={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    confirmSpy.mockRestore();
  });
  it('a real edit still asks before discarding', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onClose = vi.fn();
    const { container } = render(<AddLoadModal isOpen onClose={onClose} onSubmit={vi.fn()} />);
    const cust = container.querySelector<HTMLInputElement>('input[name="customerName"]')!;
    fireEvent.change(cust, { target: { name: 'customerName', value: 'Acme' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });
});
