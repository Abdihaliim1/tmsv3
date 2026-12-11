export function validateTruckPaymentStart(input: { ownership?: string; monthlyPayment?: number; leaseStartDate?: string; loanStartDate?: string }): string | null {
  const payment = Number(input.monthlyPayment) || 0;
  if (payment <= 0) return null;
  if (input.ownership === 'leased' && !input.leaseStartDate) return 'Lease start date is required when a monthly payment is entered.';
  if (input.ownership === 'financed' && !input.loanStartDate) return 'Loan start date is required when a monthly payment is entered.';
  return null;
}
