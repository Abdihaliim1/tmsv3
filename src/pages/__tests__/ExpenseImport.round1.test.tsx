// @vitest-environment jsdom
import React from 'react';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { NewExpenseInput } from '../../types';
import Import from '../Import';

const h = vi.hoisted(() => ({
  expenses: [] as NewExpenseInput[], failAt: 0, calls: 0,
}));
vi.mock('../../lib/firebase', () => ({ db: {} }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  expenses: h.expenses, trucks: [],
  addExpense: async (expense: NewExpenseInput) => {
    h.calls++;
    if (h.calls === h.failAt) throw new Error('Interrupted');
    h.expenses.push(expense);
  },
}) }));

async function selectCsv(text: string, name = 'expenses.csv') {
  const view = render(<Import />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'expenses' } });
  const skip = screen.getByLabelText('Skip duplicates') as HTMLInputElement;
  if (!skip.checked) fireEvent.click(skip);
  fireEvent.change(view.container.querySelector('input[type=file]')!, { target: { files: [new File([text], name)] } });
  fireEvent.click(screen.getByText('Start Import'));
  fireEvent.click(await screen.findByText('Apply Mapping'));
  fireEvent.click(await screen.findByText('Confirm Import'));
  await screen.findByText(/Complete!|Finished with errors/, {}, { timeout: 6000 });
  const skipped = screen.queryAllByText(/already imported|duplicate expense/i).length;
  view.unmount();
  return skipped;
}

beforeEach(() => {
  h.expenses = [];
  h.failAt = 0;
  h.calls = 0;
  vi.stubGlobal('crypto', webcrypto);
});
afterEach(() => vi.unstubAllGlobals());

describe('12: expense CSV retries', () => {
  it('imports the annual file once, even if renamed', async () => {
    const csv = readFileSync('QA-DATA/2026/expenses-2026.csv', 'utf8');
    await selectCsv(csv);
    expect(h.expenses).toHaveLength(466);
    const count = await selectCsv(csv, 'renamed.csv');
    expect(h.calls).toBe(466);
    expect(count).toBeGreaterThan(0);
    expect(h.expenses.reduce((n, e) => n + e.amount, 0)).toBeCloseTo(292702, 2);
    expect(h.expenses.filter(e => e.paidBy === 'company').reduce((n, e) => n + e.amount, 0)).toBeCloseTo(288692, 2);
  }, 15000);
  it('preserves identical legitimate lines and retries only the failed occurrence', async () => {
    const row = 'toll,10,2026-03-02,Road';
    const csv = ['Type,Amount,Date,Description', row, row, 'other,20,2026-03-03,Parking'].join('\n');
    h.failAt = 2;
    await selectCsv(csv);
    expect(h.expenses).toHaveLength(2);
    await selectCsv(csv);
    await selectCsv(csv);
    expect(h.calls).toBe(4);
    expect(h.expenses.map(e => e.amount).sort()).toEqual([10, 10, 20]);
    expect(new Set(h.expenses.map(e => e.importKey)).size).toBe(3);
  });
});
