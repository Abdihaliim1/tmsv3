import { roundFactoringFee } from './businessLogic';
export function calculateNewInvoiceFactoringFee(totalAmount: number, percent: number): number {
  return roundFactoringFee(totalAmount, percent);
}
