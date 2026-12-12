// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => { const d=new Date(); return { date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [{ id:'l1', loadNumber:'L100', status:'delivered', customerName:'Acme', rate:4000, grandTotal:4000, deliveryDate:h.date, pickupDate:h.date, podUrl:'', bolUrl:'' }],
  invoices: [], factoringCompanies: [], customers: [], addInvoice:vi.fn(), addCustomer:vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId:'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', role:'accountant', email:'a@test.local' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test', factoringFeePercent:2.5 } }) }));
import { NewInvoiceForm } from '../Invoices';
describe('T5l early factoring validation', () => {
  it('shows red error and no Missing Documents dialog', async () => {
    render(<NewInvoiceForm customerName="Acme" preSelectedLoadIds={['l1']} onCancel={()=>{}} onSave={()=>{}} />);
    await screen.findByText('Create Invoice');
    fireEvent.click(screen.getByRole('button', { name:'Create Invoice', exact:true }));
    expect(await screen.findByText(/Select a factoring company before creating/)).toBeTruthy();
    expect(screen.queryByText('Missing Documents')).toBeNull();
  });
});
