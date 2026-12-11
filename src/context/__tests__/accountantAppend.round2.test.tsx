// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { TMSProvider, useTMS } from '../TMSContext';

const harness = vi.hoisted(() => ({
  version: '2026-03-05T15:00:00.000Z',
  status: 'delivered',
  updateDocumentWithVersion: vi.fn(async () => {}),
  saveSettlement: vi.fn(async () => {}),
}));
vi.mock('../../services/firestoreService', async importOriginal => {
  const actual = await importOriginal<Record<string, unknown>>();
  const service = { ...actual };
  for (const name of Object.keys(actual)) {
    if (name.startsWith('load')) service[name] = vi.fn(async () => []);
    else if (typeof actual[name] === 'function') service[name] = vi.fn(async () => undefined);
  }
  service.loadEmployeesForUser = vi.fn(async () => [{
    id: 'd', type: 'Company', employeeType: 'driver', taxType: '1099',
    payment: { type: 'per_mile', perMileRate: 0.7 },
  }]);
  service.loadLoads = vi.fn(async () => ['old', 'new'].map(id => ({
    id, driverId: 'd', loadNumber: id, deliveryDate: '2026-03-05', status: harness.status,
    miles: 500, driverTotalGross: 350, rate: 2000, updatedAt: harness.version,
    ...(id === 'old' ? { settlementId: 's' } : {}),
  })));
  service.loadSettlementsForUser = vi.fn(async () => [{
    id: 's', driverId: 'd', type: 'driver', settlementNumber: 'ST-1', status: 'pending', loadIds: ['old'],
    grossPay: 350, netPay: 350, deductions: {}, periodStart: '2026-03-05', periodEnd: '2026-03-05',
  }]);
  service.updateDocumentWithVersion = harness.updateDocumentWithVersion;
  service.saveSettlement = harness.saveSettlement;
  service.batchSave = vi.fn(async () => {});
  return service;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: () => [] }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: () => [] }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: () => [] }));
vi.mock('../../data/audit', () => ({ auditUpdate: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a', role: 'accountant' } }) }));
vi.mock('../CompanyContext', () => ({ useOptionalCompany: () => ({ companyProfile: {} }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

// Each provider initially renders its loading state. A shared capture could
// still refer to the previous, unmounted provider while this one was loading.
async function renderSettlement(status: string) {
  harness.status = status;
  const { result } = renderHook(() => useTMS(), {
    wrapper: ({ children }) => <TMSProvider tenantId="t">{children}</TMSProvider>,
  });
  await waitFor(() => expect(result.current?.settlements).toHaveLength(1));
  expect(result.current.loads.find(load => load.id === 'new')).toMatchObject({
    status, updatedAt: harness.version,
  });
  return result;
}

it.each(['delivered', 'completed'])('appends a %s load with only versioned billing fields', async status => {
  const context = await renderSettlement(status);
  await act(async () => { await context.current.addLoadsToSettlement('s', ['new']); });
  expect(harness.updateDocumentWithVersion).toHaveBeenCalledWith('t', 'loads', {
    id: 'new', settlementId: 's', settlementNumber: 'ST-1', updatedAt: expect.any(String),
  }, harness.version);
  expect(context.current.loads.find(l => l.id === 'new')?.settlementId).toBe('s');
  expect(harness.saveSettlement).toHaveBeenCalledWith('t', expect.objectContaining({ netPay: 700 }));
});

it('leaves payroll alone when the new load changed before the link write', async () => {
  harness.updateDocumentWithVersion.mockRejectedValueOnce(new Error('stale'));
  const context = await renderSettlement('delivered');
  await act(async () => { await expect(context.current.addLoadsToSettlement('s', ['new'])).rejects.toThrow('stale'); });
  expect(context.current.loads.find(l => l.id === 'new')?.settlementId).toBeUndefined();
  expect(harness.saveSettlement).not.toHaveBeenCalled();
});
