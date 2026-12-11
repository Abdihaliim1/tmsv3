import { Driver, Expense, FactoringCompany, Invoice, Load, LoadStatus } from '../types';
import { getLoadDispatcherCommissionAmount, getLoadMiles, getLoadRevenue, getLumperCostForLoad, isTonuLoad } from './businessLogic';
import { driverLoadPay } from './settlementRulesT2';
import { passesFuelApproval } from './fuelApproval';
import { getLoadAllocatedFee } from './factoringFunding';

export type LoadProfitContext = {
  driver?: Driver;
  invoices?: Invoice[];
  invoiceFeesByLoad?: ReadonlyMap<string, number>;
  factoringCompanies?: Array<Pick<FactoringCompany, 'id' | 'feePercentage'>>;
  fuelExpenses?: Expense[];
  emptyMilesByLoadId?: Record<string, number>;
  fleetMpg?: number;
  /** "We factor every load" on: estimate this % fee on a load not factored yet (as the P&L does). */
  estimateFactoringPercent?: number;
};

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function calculateLoadProfit(load: Load, context: LoadProfitContext = {}) {
  // An invoiced or paid TONU load is still TONU (status history).
  const isTonu = isTonuLoad(load);
  const revenue = isTonu
    ? cents((Number(load.tonuFee) || 0) + (Number(load.detentionAmount) || 0) + (Number(load.layoverAmount) || 0))
    : getLoadRevenue(load);
  const pay = driverLoadPay(load, context.driver);
  const driverPay = cents((pay.basePay || 0) + (pay.detention || 0) + (pay.layover || 0) + (pay.tonu || 0));
  const dispatcherCommission = getLoadDispatcherCommissionAmount(load);
  const invoice = (context.invoices || []).find(inv => inv.loadIds?.includes(load.id) || inv.loadId === load.id);
  const factored = !!(load.isFactored || invoice?.isFactored);
  const estimatePct = Number(context.estimateFactoringPercent) || 0;
  const factoringFee = factored
    ? getLoadAllocatedFee(load, invoice, context.factoringCompanies?.[0]?.feePercentage, context.invoiceFeesByLoad)
    : (estimatePct > 0 ? cents((revenue - (load.lumperPaidBy === 'broker' ? (Number(load.lumperAmount ?? load.lumperFee) || 0) : 0)) * (estimatePct / 100)) : 0);
  const lumperCost = getLumperCostForLoad(load, []);
  const isOwnerOperator = context.driver?.type === 'OwnerOperator';
  // Lumper the company pays (or pays back to the driver) is a company cost for every load, as in the P&L.
  const cost = driverPay + dispatcherCommission + factoringFee + lumperCost;
  const loadedMiles = getLoadMiles(load);
  const emptyMiles = Number(context.emptyMilesByLoadId?.[load.id]) || 0;
  const totalMiles = loadedMiles + emptyMiles;
  // An owner operator buys his own fuel: no company fuel cost on his loads.
  const fuel = isOwnerOperator ? null : estimateFuelCost(load, context);
  return {
    revenue: cents(revenue),
    driverPay: cents(driverPay),
    dispatcherCommission: cents(dispatcherCommission),
    factoringFee: cents(factoringFee),
    lumperCost: cents(lumperCost),
    fuelEstimate: fuel?.cost ?? null,
    fuelEstimateMpg: fuel?.mpg ?? null,
    fuelEstimatePrice: fuel?.pricePerGallon ?? null,
    totalMiles,
    loadedMiles,
    emptyMiles,
    profit: cents(revenue - cost - (fuel?.cost || 0)),
    ratePerMile: totalMiles > 0 ? cents(revenue / totalMiles) : 0,
    profitPerMile: totalMiles > 0 ? cents((revenue - cost - (fuel?.cost || 0)) / totalMiles) : 0,
  };
}

/** Fleet MPG from company fuel purchases: company loaded miles / gallons. 0 when there is no fuel data. */
export function estimateFleetMpg(loads: Load[], fuelExpenses: Expense[], isCompanyLoad: (l: Load) => boolean): number {
  const gallons = fuelExpenses
    .filter(e => passesFuelApproval(e) && (e.type === 'fuel' || e.category === 'fuel'))
    .reduce((s, e) => s + (Number(e.gallons) || 0), 0);
  // Cancelled loads were never driven, so their miles do not count.
  const miles = loads.filter(l => String(l.status) !== 'cancelled' && isCompanyLoad(l)).reduce((s, l) => s + getLoadMiles(l), 0);
  return gallons > 0 && miles > 0 ? Math.round((miles / gallons) * 100) / 100 : 0;
}

/** Plausible ranges for a truck. Outside them the fuel data is wrong, so no estimate is shown. */
export const TRUCK_MPG_RANGE = { min: 3, max: 15 } as const;
export const DIESEL_PRICE_RANGE = { min: 1, max: 10 } as const;

export function estimateFuelCost(load: Load, context: LoadProfitContext): { cost: number; mpg: number; pricePerGallon: number } | null {
  if (isTonuLoad(load)) return null;
  const mpg = Number(context.fleetMpg) || 0;
  // A fleet MPG like 0.2 (bad gallons, fuel not tied to trucks) would turn a 1,000-mile
  // load into thousands of dollars of fuel. No estimate rather than a wrong one.
  if (mpg < TRUCK_MPG_RANGE.min || mpg > TRUCK_MPG_RANGE.max) return null;
  const month = String(load.deliveryDate || load.pickupDate || '').slice(0, 7);
  if (!month) return null;
  const fuelRows = (context.fuelExpenses || []).filter(e =>
    passesFuelApproval(e) && String(e.date || '').startsWith(month) && (e.type === 'fuel' || e.category === 'fuel')
  );
  const gallons = fuelRows.reduce((sum, e) => sum + (Number(e.gallons) || 0), 0);
  const amount = fuelRows.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  if (gallons <= 0 || amount <= 0) return null;
  const miles = Number(load.miles) || 0;
  const pricePerGallon = amount / gallons;
  if (pricePerGallon < DIESEL_PRICE_RANGE.min || pricePerGallon > DIESEL_PRICE_RANGE.max) return null;
  return { cost: cents((miles / mpg) * pricePerGallon), mpg, pricePerGallon };
}

export type ProfitGroup = { key: string; loads: number; revenue: number; profit: number; miles: number; profitPerMile: number };

/**
 * Groups loads (already filtered to the month) and ranks them by profit per
 * mile, using each load's calculateLoadProfit result. Groups without miles go last.
 */
export function rankProfitGroups(
  loads: Load[],
  profitOf: (load: Load) => ReturnType<typeof calculateLoadProfit>,
  keyOf: (load: Load) => string
): ProfitGroup[] {
  const groups = new Map<string, ProfitGroup>();
  for (const load of loads) {
    const key = keyOf(load).trim() || 'Unknown';
    const p = profitOf(load);
    const g = groups.get(key) || { key, loads: 0, revenue: 0, profit: 0, miles: 0, profitPerMile: 0 };
    g.loads += 1;
    g.revenue = cents(g.revenue + p.revenue);
    g.profit = cents(g.profit + p.profit);
    g.miles += p.totalMiles;
    groups.set(key, g);
  }
  const list = Array.from(groups.values()).map(g => ({ ...g, profitPerMile: g.miles > 0 ? cents(g.profit / g.miles) : 0 }));
  return list.sort((a, b) => (b.miles > 0 ? 1 : 0) - (a.miles > 0 ? 1 : 0) || b.profitPerMile - a.profitPerMile);
}
