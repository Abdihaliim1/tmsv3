// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Expenses from '../Expenses';
import { getTodayDateString } from '../../utils/dateOnly';

const h = vi.hoisted(() => ({
  upload: vi.fn(), url: vi.fn(), add: vi.fn(), update: vi.fn(),
}));
vi.mock('../../lib/firebase', () => ({ storage: {}, db: {} }));
vi.mock('firebase/storage', () => ({ ref: vi.fn(), uploadBytes: h.upload, getDownloadURL: h.url }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  expenses: [{ id: 'A', date: getTodayDateString(), amount: 12, type: 'other', description: 'First', status: 'pending' }],
  drivers: [], trucks: [], loads: [], addExpense: h.add, updateExpense: h.update,
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'admin', uid: 'a' } }) }));

function delayedUpload() {
  let complete: () => void;
  h.upload.mockReturnValueOnce(new Promise<void>(resolve => { complete = resolve; }));
  fireEvent.change(screen.getByLabelText(/Receipt \(Optional\)/), {
    target: { files: [new File(['test receipt'], 'receipt.pdf', { type: 'application/pdf' })] },
  });
  return () => act(async () => { complete(); });
}
function edit() {
  fireEvent.click(screen.getByLabelText('Actions for expense First'));
  fireEvent.click(screen.getByText('Edit'));
}
function change(description: string, amount: number) {
  fireEvent.change(screen.getByLabelText(/Description/), { target: { value: description } });
  fireEvent.change(screen.getByLabelText(/Amount \(\$\)/), { target: { value: String(amount) } });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('29: receipt uploads belong to a single expense draft', () => {
  it('keeps the amount and description edited during upload', async () => {
    render(<Expenses />);
    edit();
    const finish = delayedUpload();
    change('Edited during upload', 18.75);
    await finish();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Update Expense' })); });
    expect(h.url).not.toHaveBeenCalled();
    expect(h.update).toHaveBeenCalledWith('A', expect.objectContaining({
      amount: 18.75, description: 'Edited during upload',
      receipt: expect.stringMatching(/^tenants\/test-company\/expenses\/receipts\/[^/?#]+_receipt\.pdf$/),
    }));
  });
  it('blocks both a click and form submission until a receipt finishes', async () => {
    render(<Expenses />);
    edit();
    const finish = delayedUpload();
    const save = screen.getByRole('button', { name: 'Update Expense' });
    expect(save).toBeDisabled();
    fireEvent.submit(save.closest('form')!);
    expect(h.update).not.toHaveBeenCalled();
    await finish();
    expect(save).toBeEnabled();
  });
  it('ignores a late callback after cancelling and opening a different draft', async () => {
    render(<Expenses />);
    edit();
    const finish = delayedUpload();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Expense' }));
    change('New draft', 45);
    await finish();
    expect(screen.queryByText('Receipt uploaded to storage')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save Expense' }));
    await waitFor(() => expect(h.add).toHaveBeenCalledWith(expect.objectContaining({ amount: 45, description: 'New draft' })));
    expect(h.add.mock.calls[0][0].receipt).toBeUndefined();
  });
  it('prevents two submits while the same expense is saving', async () => {
    let finish: () => void;
    h.update.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    render(<Expenses />);
    edit();
    const form = screen.getByRole('button', { name: 'Update Expense' }).closest('form')!;
    await act(async () => { fireEvent.submit(form); fireEvent.submit(form); });
    expect(h.update).toHaveBeenCalledTimes(1);
    await act(async () => { finish(); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
