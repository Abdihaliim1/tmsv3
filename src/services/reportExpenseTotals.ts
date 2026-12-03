import { Expense, Load } from '../types';
import { getLumperCostForLoad } from './businessLogic';
const round = (n:number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function buildReportExpenseTotals(input: {
  companyExpenses: Expense[];
  truckPayments: number;
  revenueLoads: Load[];
  expenses: Expense[];
  factoringFees?: number;
}) {
  const lumper = round(input.revenueLoads.reduce((sum, load) => sum + getLumperCostForLoad(load, input.expenses), 0));
  const operating = round(input.companyExpenses.reduce((sum, e) => sum + (e.amount || 0), 0));
  const factoringFees = round(input.factoringFees || 0);
  return { operating, lumper, truckPayments: round(input.truckPayments), factoringFees, total: round(operating + input.truckPayments + lumper + factoringFees) };
}

/** Final report expenses: total already includes factoring; add only dispatcher once. */
export function finalReportExpenses(totalExpenses: number, _factoringExpenses: number, dispatcherCost: number): number {
  return round(totalExpenses + dispatcherCost);
}

export const LUMPER_LABEL = 'Lumper (company and driver paid)';
