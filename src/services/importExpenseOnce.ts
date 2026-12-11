import { doc, runTransaction } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Expense } from '../types';
import { removeUndefinedValues } from './firestoreService';
import { DuplicateExpenseImport } from './importCsv';

/** The expense itself is the claim. There is no separate reservation to strand on failure. */
export async function importExpenseOnce(tenantId: string, expense: Expense): Promise<Expense> {
  if (!tenantId || !expense.importKey) throw new Error('An expense import needs a company and a source row.');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(expense.importKey));
  const id = 'import_' + Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  const ref = doc(db, 'tenants', tenantId, 'expenses', id);
  const stored = removeUndefinedValues({ ...expense, id, updatedAt: new Date().toISOString() });
  return runTransaction(db, async transaction => {
    if ((await transaction.get(ref)).exists()) throw new DuplicateExpenseImport();
    transaction.set(ref, stored);
    return stored;
  });
}
