// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const addTrip = vi.fn();
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [], addTrip, deleteTrip:vi.fn(), updateTrip:vi.fn(), loads: [], dispatchPlannedLoadsToTrip:vi.fn(),
  drivers: [{ id:'d1', firstName:'Wendy', lastName:'Two' }],
  trucks: [{ id:'t1', number:'101' }],
  addDriver:vi.fn(), addTruck:vi.fn(), employees:[], plannedLoads:[], customers:[], brokers:[],
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', role:'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' }, theme:{} }) }));
import Trips from '../Trips';
describe('T5n empty move', () => {
  it('saves isEmptyMove with miles and zero revenue', () => {
    render(<Trips />);
    fireEvent.click(screen.getByText('Add Empty Move'));
    fireEvent.change(screen.getByDisplayValue('Driver'), { target:{ value:'d1' } });
    fireEvent.change(screen.getByDisplayValue('Truck'), { target:{ value:'t1' } });
    fireEvent.change(screen.getByPlaceholderText('From city'), { target:{ value:'Austin' } });
    fireEvent.change(screen.getByPlaceholderText('From state'), { target:{ value:'TX' } });
    fireEvent.change(screen.getByPlaceholderText('To city'), { target:{ value:'Dallas' } });
    fireEvent.change(screen.getByPlaceholderText('To state'), { target:{ value:'TX' } });
    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dateInput, { target:{ value:'2026-12-04' } });
    fireEvent.change(screen.getByPlaceholderText('Miles'), { target:{ value:'150' } });
    fireEvent.click(screen.getByText('Save Empty Move'));
    expect(addTrip).toHaveBeenCalledWith(expect.objectContaining({ isEmptyMove:true, totalMiles:150, revenue:0, plannedLoadIds:[] }));
  });
});
