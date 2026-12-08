// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
const ctx = vi.hoisted(() => ({
  tms: { employees: [], drivers: [], factoringCompanies: [], brokers: [], trucks: [], trailers: [], addBroker: () => undefined, loads: [], refreshLoad: async () => {} },
  company: { companyProfile: { name: 'Test' } },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ctx.tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ctx.company }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
import AddLoadModal from '../AddLoadModal';
import { hasUnsavedWork, confirmLeaveUnsaved } from '../../services/unsavedGuard';
import { useHistoryNav } from '../../hooks/useHistoryNav';

describe('T6t leaving the page with unsaved work asks first', () => {
  it('a typed but unsaved load makes leave ask; saying no keeps you; closing the dialog clears it', () => {
    const { container, rerender } = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(hasUnsavedWork()).toBe(false);
    fireEvent.change(container.querySelector('[name="customerName"]')!, { target: { name: 'customerName', value: 'Acme' } });
    expect(hasUnsavedWork()).toBe(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(confirmLeaveUnsaved()).toBe(false);
    confirm.mockReturnValue(true);
    expect(confirmLeaveUnsaved()).toBe(true);
    confirm.mockRestore();
    rerender(<AddLoadModal isOpen={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(hasUnsavedWork()).toBe(false);
  });

  it('browser Back while unsaved and the user says no: stays on the page', () => {
    window.history.replaceState({ page: 'Loads' }, '');
    let page = 'Loads';
    const Host = () => {
      const [p, setP] = React.useState('Loads');
      page = p;
      useHistoryNav<string>('page', p, setP, 'Dashboard', { canLeave: () => false });
      return null;
    };
    render(<Host />);
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: { page: 'Dashboard' } })); });
    expect(page).toBe('Loads');
    expect(window.history.state).toMatchObject({ page: 'Loads' });
  });
});
