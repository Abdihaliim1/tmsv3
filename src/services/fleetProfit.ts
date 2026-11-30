import { Expense, Load, Truck } from '../types';
import { calculateTruckPaymentsForPeriod } from './businessLogic';
import { tryParseDateOnlyLocal } from '../utils/dateOnly';

export function calculateTruckPeriodCosts(
  truck: Truck,
  expenses: Expense[],
  startDate: Date,
  endDate: Date
): { leasePayments: number; operatingExpenses: number; total: number } {
  const truckNumber = truck.number || truck.truckNumber || truck.id;
  const operatingExpenses = expenses.filter(e => {
    if (e.status === 'rejected' || e.status === 'pending') return false;
    if (e.truckId !== truck.id && e.truckNumber !== truckNumber && e.truckNumber !== truck.number) return false;
    const amount = typeof e.amount === 'number' ? e.amount : parseFloat(String(e.amount ?? ''));
    if (!Number.isFinite(amount) || amount <= 0) return false;
    const d = tryParseDateOnlyLocal(String(e.date || e.createdAt || ''));
    return !!d && d >= startDate && d <= endDate;
  }).reduce((sum, e) => {
    const amount = typeof e.amount === 'number' ? e.amount : parseFloat(String(e.amount ?? ''));
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
  const leasePayments = calculateTruckPaymentsForPeriod([truck], startDate, endDate);
  return { leasePayments, operatingExpenses, total: leasePayments + operatingExpenses };
}
