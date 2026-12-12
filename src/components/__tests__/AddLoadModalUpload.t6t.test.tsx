// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
const ctx = vi.hoisted(() => ({
  tms: { employees: [], drivers: [], factoringCompanies: [], brokers: [], trucks: [], trailers: [], addBroker: () => undefined, loads: [] as any[], refreshLoad: vi.fn(async () => {}) },
  company: { companyProfile: { name: 'Test' } },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ctx.tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ctx.company }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
// Stand-in for the real uploader: one button per document type that "finishes" an upload.
vi.mock('../DocumentUpload', () => ({
  default: (p: any) => <button type="button" onClick={() => p.onUploadComplete?.({ id: 'd1', type: p.documentType })}>upload {p.documentType}</button>,
}));
import AddLoadModal from '../AddLoadModal';

const load: any = { id: 'l1', loadNumber: 'C1-01-02', status: 'delivered', customerName: 'Broker B1', originCity: 'Wichita', originState: 'KS', destCity: 'Kansas City', destState: 'MO', pickupDate: '2026-01-07', deliveryDate: '2026-01-08', miles: 572, rate: 1668, grandTotal: 1668, documents: [] };

describe('T6t uploading a document in Edit Load keeps the dialog and unsaved edits', () => {
  it('no page reload; the load is refreshed; typed edits stay, also after the load object is refreshed', async () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, reload }, writable: true });
    ctx.tms.loads = [load];
    const onClose = vi.fn();
    const { container, rerender } = render(<AddLoadModal isOpen onClose={onClose} onSubmit={vi.fn()} editingLoad={load} />);
    const city = container.querySelector<HTMLInputElement>('input[name="destCity"]')!;
    fireEvent.change(city, { target: { name: 'destCity', value: 'Chicago' } });
    fireEvent.click(screen.getByText('upload POD'));
    expect(reload).not.toHaveBeenCalled();
    expect(ctx.tms.refreshLoad).toHaveBeenCalledWith('l1');
    // The parent passes the refreshed load (a new object, same id): edits must stay.
    rerender(<AddLoadModal isOpen onClose={onClose} onSubmit={vi.fn()} editingLoad={{ ...load, documents: [{ id: 'd1', type: 'POD' }] }} />);
    expect(container.querySelector<HTMLInputElement>('input[name="destCity"]')!.value).toBe('Chicago');
    expect(onClose).not.toHaveBeenCalled();
  });
});
