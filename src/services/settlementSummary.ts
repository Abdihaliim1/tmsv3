import { Driver, Employee, Expense, Load, Settlement } from '../types';
import { buildSettlementTotals, BuildSettlementTotalsInput } from './settlementRulesT2';
import { resolveSettlementPeriod } from './settlementPeriodResolver';
import { formatLocalDate } from '../utils/dateOnly';

export function buildSettlementSummary(input: {
  type: 'driver' | 'dispatcher';
  driver?: Driver;
  dispatcher?: Employee | null;
  loads: Load[];
  expenses: Expense[];
  manualEntries: NonNullable<Settlement['manualEntries']>;
  taxType?: string;
  weeklyInsurance?: number;
  insuranceEnabled?: boolean;
  periodMode: 'week' | 'custom';
  selectedWeek: string;
  loadDates: Date[];
}) {
  const period = resolveSettlementPeriod({ periodMode: input.periodMode, selectedWeek: input.selectedWeek, loadDates: input.loadDates });
  return buildSettlementTotals({
    type: input.type,
    driver: input.driver,
    dispatcher: input.dispatcher as BuildSettlementTotalsInput['dispatcher'],
    loads: input.loads,
    expenses: input.expenses,
    manualEntries: input.manualEntries,
    taxType: input.taxType as never,
    weeklyInsurance: input.weeklyInsurance,
    insuranceEnabled: input.insuranceEnabled,
    periodStart: period ? formatLocalDate(period.start) : undefined,
    periodEnd: period ? formatLocalDate(period.end) : undefined,
  } as BuildSettlementTotalsInput);
}
