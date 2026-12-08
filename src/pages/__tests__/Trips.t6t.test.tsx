// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const { addDriver, addTrip } = vi.hoisted(() => ({ addDriver: vi.fn(), addTrip: vi.fn() }));
const trip = { id:'tr1', tripNumber:'TR-1', status:'planned', type:'loaded', driverId:'d1', truckId:'t1', plannedLoadIds:['p1','p2'], startDate:'2026-12-04', totalMiles:500, revenue:0, stops:[] };
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [trip], addTrip, deleteTrip:vi.fn(), updateTrip:vi.fn(), loads: [], dispatchPlannedLoadsToTrip:vi.fn(),
  drivers: [{ id:'d1', firstName:'Wendy', lastName:'Two' }], trucks: [{ id:'t1', number:'101' }], trailers: [],
  addDriver, addTruck:vi.fn(), employees:[], customers:[], brokers:[],
  plannedLoads:[{ id:'p1', status:'planned', loadNumber:'PL-1', rate:1000, pickups:[], deliveries:[] }, { id:'p2', status:'planned', loadNumber:'PL-2', rate:900, pickups:[], deliveries:[] }],
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', role:'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' }, theme:{} }) }));
import Trips from '../Trips';
describe('T6t trip view with planned loads', () => {
  it('opens without crashing and lists planned loads', () => {
    render(<Trips />);
    fireEvent.click(screen.getAllByText('View')[0]);
    expect(screen.getByText(/Planned Loads \(2\)/)).toBeTruthy();
  });
});
describe('T6t trip quick-add driver', () => {
  it('saves license expiry under the driver field the app reads', () => {
    render(<Trips />);
    fireEvent.click(screen.getAllByText('Add Trip')[0]);
    fireEvent.click(screen.getByText('+ Create Driver'));
    const modal = screen.getByText('Create New Driver').closest('div')!.parentElement!;
    const texts = modal.querySelectorAll('input[type="text"]');
    fireEvent.change(texts[0], { target:{ value:'Ann' } });
    fireEvent.change(texts[1], { target:{ value:'Lee' } });
    fireEvent.change(modal.querySelector('input[type="date"]')!, { target:{ value:'2027-05-01' } });
    fireEvent.click(screen.getByText('Create Driver'));
    expect(addDriver).toHaveBeenCalledWith(expect.objectContaining({ licenseExpiry:'2027-05-01' }));
  });
});
describe('T6t empty move needs states', () => {
  it('refuses to save without two-letter From and To states', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    addTrip.mockClear();
    render(<Trips />);
    fireEvent.click(screen.getByText('Add Empty Move'));
    const dateInput = document.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInput[dateInput.length - 1], { target:{ value:'2026-12-04' } });
    fireEvent.change(screen.getByPlaceholderText('Miles'), { target:{ value:'150' } });
    fireEvent.change(screen.getByPlaceholderText('From state'), { target:{ value:'TX' } });
    fireEvent.click(screen.getByText('Save Empty Move'));
    expect(addTrip).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(expect.stringMatching(/state/i));
    fireEvent.change(screen.getByPlaceholderText('To state'), { target:{ value:'OK' } });
    fireEvent.click(screen.getByText('Save Empty Move'));
    expect(addTrip).toHaveBeenCalledWith(expect.objectContaining({ fromState:'TX', toState:'OK', totalMiles:150 }));
  });
});
