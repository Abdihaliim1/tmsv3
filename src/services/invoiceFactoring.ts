import { Invoice, Load } from '../types';

export function isInvoiceFactored(invoice: Invoice, loads: Load[]): boolean {
  if (invoice.isFactored !== undefined) return !!invoice.isFactored;
  const ids = new Set([...(invoice.loadIds || []), ...(invoice.loadId ? [invoice.loadId] : [])]);
  return (loads || []).some(load => ids.has(load.id) && !!load.isFactored);
}

export function inferInvoiceFactoring<T extends Partial<Invoice>>(input: T, loads: Load[]): T {
  if (input.isFactored !== undefined) return input;
  const ids = input.loadIds || (input.loadId ? [input.loadId] : []);
  if (!ids.length) return input;
  const invoiced = ids.map(id => (loads || []).find(l => l.id === id)).filter(Boolean) as Load[];
  if (invoiced.length !== ids.length) return input;
  const factored = invoiced.filter(l => l.isFactored && l.factoringCompanyId);
  if (factored.length === 0) return input;
  if (factored.length !== invoiced.length) {
    console.warn('[INVOICE] Mixed factored/unfactored loads; keeping input factoring flag.');
    return input;
  }
  const companyIds = new Set(factored.map(l => l.factoringCompanyId));
  if (companyIds.size !== 1) {
    console.warn('[INVOICE] Loads use different factoring companies; keeping input factoring flag.');
    return input;
  }
  const first = factored[0];
  return {
    ...input,
    isFactored: true,
    factoringCompanyId: first.factoringCompanyId,
    factoringCompanyName: first.factoringCompanyName,
    factoringFeePercent: first.factoringFeePercent,
  };
}

export function invoiceFactoringCompanyId(invoice: Invoice, loads: Load[]): string | undefined {
  if (invoice.factoringCompanyId) return invoice.factoringCompanyId;
  if (!isInvoiceFactored(invoice, loads)) return undefined;
  const ids = new Set([...(invoice.loadIds || []), ...(invoice.loadId ? [invoice.loadId] : [])]);
  const companies = new Set((loads || []).filter(l => ids.has(l.id) && l.isFactored && l.factoringCompanyId).map(l => l.factoringCompanyId!));
  return companies.size === 1 ? [...companies][0] : undefined;
}
