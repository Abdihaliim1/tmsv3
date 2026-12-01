export function canWriteBrokers(role?: string): boolean {
  return role === 'admin' || role === 'dispatcher';
}
export function canWriteFactoringCompanies(role?: string): boolean {
  return role === 'admin' || role === 'accountant';
}
export function validateFactoredInvoiceCompany(isFactored: boolean, companyId?: string): string | null {
  if (isFactored && !companyId) return 'Select a factoring company before creating a factored invoice.';
  return null;
}
