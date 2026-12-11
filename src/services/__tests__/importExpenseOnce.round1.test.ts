// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { DuplicateExpenseImport, expenseImportKey } from '../importCsv';
import { importExpenseOnce } from '../importExpenseOnce';
import type { Expense } from '../../types';

const db = vi.hoisted(() => ({ docs: new Map<string, Expense>(), queued: Promise.resolve() }));
vi.mock('../../lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  // Emulate serialized commits. Two callers receive the same initial UI state.
  runTransaction: (_db: unknown, apply: (tx: unknown) => Promise<Expense>) => {
    const outcome = db.queued.then(() => apply({
      get: async (path: string) => ({ exists: () => db.docs.has(path) }),
      set: (path: string, value: Expense) => db.docs.set(path, value),
    }));
    db.queued = outcome.then(() => {}, () => {});
    return outcome;
  },
}));

it('12: two importers cannot replace one another, but another company can import the same transaction', async () => {
  const key = expenseImportKey({ vendor: 'Office', transactionId: 'A/1' }, new Map());
  const row: Expense = {
    id: 'temp', importKey: key, date: '2026-01-12', type: 'other', amount: 40,
    status: 'approved', description: 'Materials', paidBy: 'owner_operator', truckId: undefined,
  };
  const results = await Promise.allSettled([
    importExpenseOnce('first', row),
    importExpenseOnce('first', { ...row, id: 'different-temp' }),
  ]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.find(r => r.status === 'rejected')).toMatchObject({ reason: expect.any(DuplicateExpenseImport) });
  expect(db.docs.size).toBe(1);
  const other = await importExpenseOnce('second', row);
  expect(other.paidBy).toBe('owner_operator');
  expect(other).not.toHaveProperty('truckId');
  expect(db.docs.size).toBe(2);
  expect(db.docs.has('tenants/first/expenses/' + other.id)).toBe(true);
  expect(db.docs.has('tenants/second/expenses/' + other.id)).toBe(true);
});
