// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DispatchBoard from '../DispatchBoard';
import Expenses from '../Expenses';
import Fleet from '../Fleet';
import DriverFuelReport, { validateDriverFuelReport } from '../../components/DriverFuelReport';
import AddLoadModal from '../../components/AddLoadModal';
import { getAllowedLoadStatusOptions, canTransitionLoadStatus } from '../../services/loadLifecycle';
import { buildLoadCopy } from '../../services/loadCopy';
import { getTodayDateString } from '../../utils/dateOnly';
import { LoadStatus } from '../../types';

vi.mock('../../lib/firebase', () => ({ storage: {}, auth: {}, db: {} }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => data }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user }), useOptionalRole: () => user.role }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: {} }) }));
vi.mock('../../context/TenantContext', () => ({
  useTenant: () => ({ activeTenantId: 'demo' }), useOptionalTenant: () => ({ activeTenantId: 'demo' }),
}));
vi.mock('../../components/Toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }) }));
vi.mock('../../components/DocumentUploadModal', () => ({
  default: ({ documentType }: { documentType: string }) => <span>Opened {documentType}</span>,
}));

const user = { role: 'admin', uid: 'linked' };
const me = { id: 'me', linkedUserId: 'linked', type: 'Company', truckId: 'previous', currentTruckId: 'truck' };
const load = {
  id: 'one', loadNumber: '001', status: LoadStatus.Available, rate: 1500, miles: 500,
  pickupDate: '2026-05-01', deliveryDate: '2026-05-02', originCity: 'Columbus', originState: 'OH',
  destCity: 'Dallas', destState: 'TX', customerName: 'ACME', updatedAt: 'v1',
};
const data = {
  loads: [load, { ...load, id: 'two', loadNumber: '002', status: LoadStatus.Delivered, rate: 2300 }],
  employees: [me], drivers: [], invoices: [], settlements: [], factoringCompanies: [], brokers: [],
  trucks: [{ id: 'truck', number: '101', status: 'available', ownership: 'owned' }],
  trailers: [{ id: 'trailer', number: '201', type: 'flatbed', status: 'available' }],
  expenses: [{ id: 'e', description: 'Diesel', amount: 100, status: 'pending', type: 'fuel', date: getTodayDateString() }],
  addExpense: vi.fn(), updateLoad: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks();
  user.role = 'admin';
  data.employees = [me];
});

describe('20: screen controls match role permissions', () => {
  it.each([
    ['admin', true, true], ['dispatcher', true, false], ['accountant', false, true],
    ['driver', false, false], ['viewer', false, false],
  ] as const)('limits Dispatch Board controls for %s', (role, dispatch, bill) => {
    user.role = role;
    render(<DispatchBoard />);
    expect(!!screen.queryByText('$1,500')).toBe(dispatch || bill);
    expect(!!screen.queryByText('Create Invoice')).toBe(bill);
    for (const name of ['New Load', 'Assign', 'Assign Driver', 'Assign Dispatcher', 'Update Status', 'Upload', 'Upload POD', 'Upload BOL', 'Upload Rate Con']) {
      expect(screen.queryAllByRole('button', { name }).length > 0, name).toBe(dispatch);
    }
    expect(screen.queryAllByRole('button', { name: /Edit load/ }).length).toBe(dispatch ? 2 : 0);
    if (dispatch) {
      fireEvent.click(screen.getByText('Update Status'));
      expect(data.updateLoad).toHaveBeenCalledWith('one', { status: 'dispatched', updatedAt: 'v1' });
      fireEvent.click(screen.getAllByText('Upload POD')[0]);
      expect(screen.getByText('Opened POD')).toBeTruthy();
    } else {
      fireEvent(window, new CustomEvent('upload-document', { detail: { loadId: 'one', documentType: 'POD' } }));
      expect(screen.queryByText('Opened POD')).toBeNull();
    }
  });

  it.each(['admin', 'dispatcher', 'accountant', 'viewer', 'driver'])('limits expense changes for %s', role => {
    user.role = role;
    render(<Expenses />);
    const canEdit = role === 'admin' || role === 'accountant';
    expect(!!screen.queryByText('Add Expense')).toBe(canEdit || role === 'dispatcher');
    const menu = screen.queryByLabelText('Actions for expense Diesel');
    expect(!!menu).toBe(canEdit);
    if (menu) fireEvent.click(menu);
    expect(!!screen.queryByText('Edit')).toBe(canEdit);
    expect(!!screen.queryByText('Delete')).toBe(canEdit);
  });

  it.each(['admin', 'dispatcher', 'accountant', 'viewer', 'driver'])('limits truck and trailer actions for %s', role => {
    user.role = role;
    render(<Fleet />);
    for (const tab of ['Trucks', 'Trailers']) {
      fireEvent.click(screen.getByText(tab));
      expect(!!screen.queryByTitle('Edit')).toBe(role === 'admin' || role === 'dispatcher');
      expect(!!screen.queryByTitle('Delete')).toBe(role === 'admin');
    }
  });

  it.each(['driver', 'viewer', 'unknown'])('offers no status changes for %s', role => {
    for (const status of Object.values(LoadStatus)) {
      expect(getAllowedLoadStatusOptions(status, role)).toEqual([status]);
    }
    expect(canTransitionLoadStatus('available', 'dispatched', role).ok).toBe(false);
  });

  it('keeps billing out of dispatcher edit controls and out of operational updates', async () => {
    user.role = 'dispatcher';
    const onSubmit = vi.fn();
    const editingLoad = { ...load, status: LoadStatus.Delivered, isFactored: true, factoringFee: 30 };
    render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={onSubmit} editingLoad={editingLoad} />);
    // R2b-4 (owner): the Invoiced status step is offered to a dispatcher again; the billing
    // and factoring FIELDS stay out of the dispatcher's form and patch.
    expect(screen.queryByRole('option', { name: 'INVOICED' })).not.toBeNull();
    expect(screen.queryByLabelText('Is Factored?')).toBeNull();
    const status = screen.getByLabelText('Status');
    fireEvent.change(screen.getByLabelText(/Origin City/), { target: { value: 'Cleveland' } });
    fireEvent.submit(status.closest('form')!);
    fireEvent.change(screen.getByPlaceholderText(/Rate correction/), { target: { value: 'Route correction' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const patch = onSubmit.mock.calls[0][0];
    for (const key of ['paymentReceived', 'paymentAmount', 'paymentReceivedDate', 'dispatcherPaid', 'dispatcherPaidDate',
      'isFactored', 'factoringFeePercent', 'factoringCompanyName', 'factoringCompanyId', 'factoringFee', 'factoredDate',
      'factoredAmount', 'expectedNet']) expect(patch).not.toHaveProperty(key);
  });

  it('permits a factoring quote only on dispatcher booking, with no payment defaults', () => {
    user.role = 'dispatcher';
    const onSubmit = vi.fn();
    const view = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={onSubmit} />);
    expect(screen.getByLabelText('Is Factored?')).toBeChecked();
    for (const [name, value] of Object.entries(load)) {
      const field = view.container.querySelector('input[name="' + name + '"]');
      if (field) fireEvent.change(field, { target: { value: String(value) } });
    }
    fireEvent.submit(screen.getByLabelText('Status').closest('form')!);
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ isFactored: true, rate: 1500 }));
    const patch = onSubmit.mock.calls[0][0];
    expect(patch).not.toHaveProperty('paymentAmount');
    expect(patch).not.toHaveProperty('factoredDate');
  });

  it('never copies a payment or settlement record into a new booking', () => {
    const paid = { ...load, status: LoadStatus.Paid, fundedAt: 'yesterday', actualReceived: 99, settledAt: 'today',
      paidAt: 'today', dispatcherPaid: true, paymentReceived: true, paymentAmount: 99, factoringPaymentReference: 'ABC' };
    const copy = buildLoadCopy(paid);
    expect(copy.status).toBe('available');
    for (const k of ['fundedAt', 'actualReceived', 'paidAt', 'dispatcherPaid', 'paymentAmount',
      'paymentReceived', 'settledAt', 'factoringPaymentReference']) expect(copy).not.toHaveProperty(k);
    expect(paid.paymentAmount).toBe(99);
  });
});

describe('20: driver fuel reports', () => {
  beforeEach(() => { user.role = 'driver'; });

  it('requires real dates and positive gallons and amount within limits', () => {
    const row = { state: 'OH', date: '2024-02-29', gallons: '400', amount: '3000' };
    expect(validateDriverFuelReport(row)).toBeNull();
    for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-01-01T12:00:00']) {
      expect(validateDriverFuelReport({ ...row, date })).toMatch(/date/i);
    }
    for (const gallons of ['0', '400.001']) expect(validateDriverFuelReport({ ...row, gallons })).toMatch(/gallons/i);
    for (const amount of ['0', '3000.01']) expect(validateDriverFuelReport({ ...row, amount })).toMatch(/amount/i);
  });

  it('does not use an unrelated employee; R2b-4: a driver without a truck still reports, with no truck', async () => {
    data.employees = [{ ...me, linkedUserId: 'someone-else' }];
    const view = render(<DriverFuelReport />);
    expect(screen.queryByText('Report a fuel stop')).toBeNull();
    data.employees = [{ ...me, currentTruckId: '', truckId: '' }];
    view.rerender(<DriverFuelReport />);
    fireEvent.click(screen.getByText('Report a fuel stop'));
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'oh' } });
    fireEvent.change(screen.getByLabelText('Gallons'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Amount ($)'), { target: { value: '350' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(data.addExpense).toHaveBeenCalledTimes(1));
    const sent = data.addExpense.mock.calls[0][0];
    expect(sent).not.toHaveProperty('truckId');
    expect(sent).not.toHaveProperty('truckNumber');
  });

  it('sends only the driver report fields and the currently assigned truck', async () => {
    render(<DriverFuelReport />);
    fireEvent.click(screen.getByText('Report a fuel stop'));
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'oh' } });
    fireEvent.change(screen.getByLabelText('Gallons'), { target: { value: '400' } });
    fireEvent.change(screen.getByLabelText('Amount ($)'), { target: { value: '3000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(data.addExpense).toHaveBeenCalledTimes(1));
    expect(data.addExpense.mock.calls[0][0]).toStrictEqual({
      state: 'OH', date: getTodayDateString(), amount: 3000, gallons: 400, status: 'pending',
      description: 'Fuel OH (driver report)', type: 'fuel', category: 'fuel', submittedByDriver: true,
      driverId: 'me', driverName: '', truckId: 'truck', truckNumber: '101', paidBy: 'company',
    });
  });
});
