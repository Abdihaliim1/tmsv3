import { describe, it, expect } from 'vitest';
import { canWriteBrokers, canWriteFactoringCompanies, validateFactoredInvoiceCompany } from '../seedPermissions';
describe('T5k role gates and factoring validation', () => {
  it('only admin/dispatcher seed brokers', () => {
    expect(canWriteBrokers('admin')).toBe(true);
    expect(canWriteBrokers('dispatcher')).toBe(true);
    expect(canWriteBrokers('accountant')).toBe(false);
    expect(canWriteBrokers('viewer')).toBe(false);
  });
  it('only admin/accountant seed factoring companies', () => {
    expect(canWriteFactoringCompanies('admin')).toBe(true);
    expect(canWriteFactoringCompanies('accountant')).toBe(true);
    expect(canWriteFactoringCompanies('dispatcher')).toBe(false);
  });
  it('factored invoice requires a company', () => {
    expect(validateFactoredInvoiceCompany(true, '')).toMatch(/Select a factoring company/);
    expect(validateFactoredInvoiceCompany(true, 'fc1')).toBeNull();
    expect(validateFactoredInvoiceCompany(false, '')).toBeNull();
  });
});
