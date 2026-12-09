import { Driver, Expense, FactoringCompany, Invoice, Load, LoadStatus } from '../types';
import { getLoadDispatcherCommissionAmount, getLoadRevenue, getLumperCostForLoad, isTonuLoad } from './businessLogic';
import { driverLoadPay } from './settlementRulesT2';
import { getLoadAllocatedFee } from './factoringFunding';

export type LoadProfitContext = {
  driver?: Driver;
  invoices?: Invoice[];
  factoringCompanies?: Array<Pick<FactoringCompany, 'id' | 'feePercentage'>>;
  fuelExpenses?: Expense[];
  emptyMilesByLoadId?: Record<string, number>;
  fleetMpg?: number;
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
  const factoringFee = factored ? getLoadAllocatedFee(load, invoice, context.factoringCompanies?.[0]?.feePercentage) : 0;
  const lumperCost = getLumperCostForLoad(load, []);
  const isOwnerOperator = context.driver?.type === 'OwnerOperator';
  const cost = driverPay + dispatcherCommission + factoringFee + (isOwnerOperator ? 0 : lumperCost);
  const loadedMiles = Number(load.miles) || 0;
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
  const gallons = fuelExpenses.filter(e => e.type === 'fuel' || e.category === 'fuel').reduce((s, e) => s + (Number(e.gallons) || 0), 0);
  const miles = loads.filter(isCompanyLoad).reduce((s, l) => s + (Number(l.miles) || 0), 0);
  return gallons > 0 && miles > 0 ? Math.round((miles / gallons) * 100) / 100 : 0;
}

export function estimateFuelCost(load: Load, context: LoadProfitContext): { cost: number; mpg: number; pricePerGallon: number } | null {
  const mpg = Number(context.fleetMpg) || 0;
  if (mpg <= 0) return null;
  const month = String(load.deliveryDate || load.pickupDate || '').slice(0, 7);
  if (!month) return null;
  const fuelRows = (context.fuelExpenses || []).filter(e => String(e.date || '').startsWith(month) && (e.type === 'fuel' || e.category === 'fuel'));
  const gallons = fuelRows.reduce((sum, e) => sum + (Number(e.gallons) || 0), 0);
  const amount = fuelRows.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  if (gallons <= 0 || amount <= 0) return null;
  const miles = Number(load.miles) || 0;
  const pricePerGallon = amount / gallons;
  return { cost: cents((miles / mpg) * pricePerGallon), mpg, pricePerGallon };
}
