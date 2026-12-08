// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: {}, updateCompanyProfile: vi.fn() }) }));
import IFTARatesSettings from '../IFTARatesSettings';
describe('T6t IFTA rates CSV import', () => {
  it('imports without error and clears the file input so the same file can be picked again', async () => {
    const errors: unknown[] = [];
    const onErr = (e: PromiseRejectionEvent | ErrorEvent) => errors.push(e);
    process.on('unhandledRejection', onErr as never);
    render(<IFTARatesSettings />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['state,rate\nTX,20\nOK,19\nKS,26'], 'rates.csv', { type: 'text/csv' });
    (file as any).text = async () => 'state,rate\nTX,20\nOK,19\nKS,26';
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    let cleared = false;
    Object.defineProperty(input, 'value', { get: () => (cleared ? '' : 'C:\\fakepath\\rates.csv'), set: (v: string) => { if (v === '') cleared = true; }, configurable: true });
    fireEvent.change(input);
    await waitFor(() => expect((screen.getByText('KS').parentElement!.querySelector('input') as HTMLInputElement).value).toBe('26'));
    await new Promise(r => setTimeout(r, 20));
    process.off('unhandledRejection', onErr as never);
    expect(cleared).toBe(true);
    expect(errors).toEqual([]);
  });
});
