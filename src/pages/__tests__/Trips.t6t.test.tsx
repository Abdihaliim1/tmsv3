// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const trip = { id:'tr1', tripNumber:'TR-1', status:'planned', type:'loaded', driverId:'d1', truckId:'t1', plannedLoadIds:['p1','p2'], startDate:'2026-12-04', totalMiles:500, revenue:0, stops:[] };
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [trip], addTrip:vi.fn(), deleteTrip:vi.fn(), updateTrip:vi.fn(), loads: [], dispatchPlannedLoadsToTrip:vi.fn(),
  drivers: [{ id:'d1', firstName:'Wendy', lastName:'Two' }], trucks: [{ id:'t1', number:'101' }], trailers: [],
  addDriver:vi.fn(), addTruck:vi.fn(), employees:[], customers:[], brokers:[],
  plannedLoads:[{ id:'p1', status:'planned', loadNumber:'PL-1', rate:1000 }, { id:'p2', status:'planned', loadNumber:'PL-2', rate:900 }],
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
