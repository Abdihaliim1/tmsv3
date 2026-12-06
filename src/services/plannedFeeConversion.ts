import { calculateFscAmount } from './loadInputs';

export function convertPlannedFees(plannedLoad: any): { rate: number; fscAmount: number; totalCharge: number; miles: number } {
  const fees = plannedLoad?.fees || {};
  const miles = Number(plannedLoad?.totalMiles) || 0;
  const primaryFee = Number(fees.primaryFee) || 0;
  const rate = fees.primaryFeeType === 'per_mile' ? Math.round((primaryFee * miles + Number.EPSILON) * 100) / 100 : primaryFee;
  const fscAmount = calculateFscAmount({
    enabled: !!fees.hasFSC || Number(fees.fscAmount) > 0 || !!fees.fscType,
    type: fees.fscType,
    rate: Number(fees.fscAmount) || 0,
    miles,
    linehaul: rate,
    savedAmount: Number(fees.fscAmount) || 0,
  });
  const accessory = (fees.accessoryFees?.detention || 0) + (fees.accessoryFees?.lumper || 0) + (fees.accessoryFees?.stopOff || 0) + (fees.accessoryFees?.tarpFee || 0);
  return { rate, fscAmount, miles, totalCharge: Math.round((rate + fscAmount + accessory - (fees.invoiceAdvance || 0) + Number.EPSILON) * 100) / 100 };
}
