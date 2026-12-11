// @vitest-environment jsdom
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import DispatchBoard from '../../pages/DispatchBoard';
import { TMSProvider, useTMS } from '../TMSContext';

const cloud = vi.hoisted(() => ({
  load: {} as Record<string, unknown>,
  write: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock('../../lib/firebase', () => ({ db: {}, auth: {}, storage: {} }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u', role: 'admin' } }) }));
vi.mock('../TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'demo' }) }));
vi.mock('../../data/audit', () => ({ auditStatusChange: vi.fn(), auditUpdate: vi.fn() }));
vi.mock('../../services/workflow/workflowEngine', () => ({
  triggerLoadStatusChanged: async () => [], triggerInvoiceCreated: async () => [],
}));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn() }));
vi.mock('../../components/Toast', () => ({ useToast: () => cloud.toast }));
vi.mock('../../components/DocumentUploadModal', () => ({
  default: ({ onUploadComplete }) => <button onClick={() => onUploadComplete({ type: 'POD' })}>Finish upload</button>,
}));
vi.mock('firebase/firestore', async (original) => {
  const get = async () => ({ id: 'L', exists: () => true, data: () => ({ ...cloud.load }) });
  return {
    ...await original<typeof import('firebase/firestore')>(),
    doc: (_db, path) => ({ path }), getDoc: get,
    writeBatch: () => {
      const writeLoad = (ref, patch) => {
        if (ref.path.includes('/loads/')) cloud.write(ref, patch);
      };
      return { set: writeLoad, update: writeLoad, commit: vi.fn() };
    },
    runTransaction: async (_db, run) => run({ get, set: cloud.write }),
    setDoc: cloud.write,
  };
});
vi.mock('../../services/firestoreService', async (original) => {
  const service = await original<Record<string, unknown>>();
  return {
    ...service,
    ...Object.fromEntries(Object.keys(service).filter(k => k.startsWith('load')).map(k => [k, async () => []])),
    loadLoads: async () => [{ ...cloud.load }],
    loadBrokers: async () => [{}], loadCustomers: async () => [{}], loadFactoringCompanies: async () => [{}],
    saveTask: vi.fn(),
  };
});

let app: ReturnType<typeof useTMS>;
function Board() {
  app = useTMS();
  return <DispatchBoard />;
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  cloud.load = {
    id: 'L', loadNumber: 'L', rate: 1000, status: 'dispatched', updatedAt: 'v1',
    pickupDate: '2026-03-09', deliveryDate: '2026-03-10',
  };
  cloud.write.mockImplementation((_ref, patch) => Object.assign(cloud.load, patch));
  render(<TMSProvider tenantId="demo"><Board /></TMSProvider>);
  await screen.findByText('Update Status');
});

it('refuses a board status save from a second tab with an older rate', async () => {
  Object.assign(cloud.load, { rate: 1200, updatedAt: 'v2' });
  fireEvent.click(screen.getByText('Update Status'));
  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('changed by someone else')));
  expect(cloud.write).not.toHaveBeenCalled();
  expect(cloud.toast.success).not.toHaveBeenCalled();
  expect(cloud.toast.error).not.toHaveBeenCalled();
});

it('refreshes the uploaded document and server version, then patches status without rewriting the rate', async () => {
  fireEvent.click(screen.getByText('Upload POD'));
  Object.assign(cloud.load, {
    rate: 1200, documents: [{ type: 'POD' }], updatedAt: { toDate: () => new Date('2026-03-10T12:03:00Z') },
  });
  fireEvent.click(screen.getByText('Finish upload'));
  await screen.findByText('$1,200');
  expect(cloud.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Update Status'));
  await waitFor(() => expect(cloud.write).toHaveBeenCalledTimes(1));
  const patch = cloud.write.mock.calls[0][1];
  expect(patch.status).toBe('in_transit');
  expect(patch).not.toHaveProperty('rate');
  expect(patch).not.toHaveProperty('documents');
});

it('uses the version originally read for partial changes even when the caller omits it', async () => {
  await act(async () => { await app.updateLoad('L', { notes: 'first' }); });
  await act(async () => { await app.updateLoad('L', { notes: 'second' }); });
  expect(cloud.load.notes).toBe('second');
  Object.assign(cloud.load, { rate: 1200, updatedAt: 'another editor' });
  await act(async () => {
    await expect(app.updateLoad('L', { notes: 'third' })).rejects.toThrow('changed by someone else');
  });
  expect(cloud.load.notes).toBe('second');
  expect(cloud.load.rate).toBe(1200);
});

it('keeps load versions in sync with invoice links and does not replay the cached rate', async () => {
  await act(async () => {
    await app.addInvoice({ invoiceNumber: 'INV', loadIds: ['L'], status: 'pending', amount: 1000 } as never);
  });
  expect(cloud.write.mock.calls[0][1]).not.toHaveProperty('rate');
  expect(cloud.load.updatedAt).toBe(app.loads[0].updatedAt);
  await act(async () => { await app.updateLoad('L', { notes: 'Invoice sent' }); });
  expect(cloud.load.notes).toBe('Invoice sent');
});
