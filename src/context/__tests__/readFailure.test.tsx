// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { loadExpenses, loadSettlementsForUser } from '../../services/firestoreService';
import { TMSProvider, useTMS } from '../TMSContext';

const { read, seed } = vi.hoisted(() => ({ read: vi.fn(), seed: vi.fn(() => []) }));
vi.mock('../../lib/firebase', () => ({ db: {}, auth: {}, storage: {} }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a', role: 'admin' } }) }));
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: seed }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: seed }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: seed }));
vi.mock('firebase/firestore', async (original) => ({
  ...await original<typeof import('firebase/firestore')>(),
  collection: (_db: unknown, path: string) => path,
  where: (field: string) => field,
  query: (_path: string, field: string) => field,
  getDocs: read,
  writeBatch: () => ({ commit: vi.fn() }),
}));

function snapshot(rows: object[] = [], fromCache = false) {
  const docs = rows.map((row, i) => ({ id: String(i), data: () => row }));
  return { docs, forEach: docs.forEach.bind(docs), metadata: { fromCache } };
}

beforeEach(() => {
  seed.mockClear();
  read.mockReset().mockResolvedValue(snapshot());
});

it('distinguishes real emptiness from a rejected request or an incomplete offline cache', async () => {
  await expect(loadExpenses('demo')).resolves.toEqual([]);
  read.mockRejectedValueOnce(new Error('unavailable'));
  await expect(loadExpenses('demo')).rejects.toThrow();
  read.mockResolvedValueOnce(snapshot([], true));
  await expect(loadExpenses('demo')).rejects.toThrow();
});

it('keeps dispatcher access when the pay switch is off but propagates network failures', async () => {
  const own = snapshot([{ userId: 'd' }]);
  read.mockResolvedValueOnce(own).mockRejectedValueOnce({ code: 'permission-denied' });
  await expect(loadSettlementsForUser('demo', 'dispatcher', 'd')).resolves.toHaveLength(1);
  read.mockResolvedValueOnce(own).mockRejectedValueOnce(new Error('unavailable'));
  await expect(loadSettlementsForUser('demo', 'dispatcher', 'd')).rejects.toThrow();
});

it('blocks reports and seed writes on failure, names the missing collection and retries the whole read', async () => {
  function Reports() {
    const { expenses } = useTMS();
    return <div>Expenses loaded {expenses.length}</div>;
  }
  read.mockImplementation(async (path: string) => {
    if (path.endsWith('/expenses')) throw new Error('private/internal/path');
    return snapshot();
  });
  render(<TMSProvider tenantId="demo"><Reports /></TMSProvider>);
  expect(screen.queryByText(/Expenses loaded/)).toBeNull();
  const error = await screen.findByRole('alert');
  expect(error.textContent).toContain('expenses');
  expect(error.textContent).not.toContain('private');
  expect(screen.queryByText(/Expenses loaded/)).toBeNull();
  expect(seed).not.toHaveBeenCalled();

  read.mockImplementation(async (path: string) => snapshot(path.endsWith('/expenses') ? [{ amount: 12 }] : []));
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Expenses loaded 1')).toBeTruthy();
  expect(read.mock.calls.filter(([path]) => path.endsWith('/loads'))).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
});
