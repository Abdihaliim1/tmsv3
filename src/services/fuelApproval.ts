import type { Expense } from '../types';

/** Office fuel entries count immediately. Driver reports count only after approval. */
export function passesFuelApproval(expense: Pick<Expense, 'status' | 'submittedByDriver'>): boolean {
  return expense.status !== 'rejected' && (!expense.submittedByDriver || expense.status === 'approved');
}
