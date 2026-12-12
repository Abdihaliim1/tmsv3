// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { errorHandler, ErrorSeverity } from '../../services/errorHandler';
import { alertOnce } from '../../services/notifications';

const tms = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms.value }));

import AddressesPage from '../Addresses';

function failingSave(): never {
  // what firestoreService does on a refused write: show it, then rethrow
  errorHandler.handle(new Error('Missing or insufficient permissions.'), { operation: 'deleteDocument' }, { severity: ErrorSeverity.HIGH, rethrow: true });
  throw new Error('unreachable');
}

describe('T6t one message per failed save', () => {
  beforeEach(() => { vi.restoreAllMocks(); vi.spyOn(console, 'error').mockImplementation(() => {}); });

  it('a failure the error handler already showed is not shown again', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    try { failingSave(); } catch (err) { alertOnce(err, 'Failed to delete customer.'); }
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('a failure nobody showed yet is still shown once', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    alertOnce(new Error('Pick a driver first'), 'Pick a driver first');
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith('Pick a driver first');
  });

  it('Addresses delete refused by the database shows one message', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    tms.value = {
      customers: [{ id: 'c1', name: 'Acme', type: 'broker', city: 'Austin', state: 'TX' }],
      deleteCustomer: vi.fn(async () => failingSave()),
    };
    render(<AddressesPage />);
    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    await waitFor(() => expect(alert).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(alert).toHaveBeenCalledTimes(1);
  });
});
