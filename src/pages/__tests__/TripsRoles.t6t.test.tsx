// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
const { addDriver, addTrip, role, deleteTrip } = vi.hoisted(() => ({ addDriver: vi.fn(), addTrip: vi.fn(), role: { value: 'viewer' }, deleteTrip: vi.fn(async () => { throw new Error('blocked'); }) }));
const trip = { id:'tr1', tripNumber:'TR-1', status:'planned', type:'loaded', driverId:'d1', truckId:'t1', plannedLoadIds:['p1','p2'], startDate:'2026-12-04', totalMiles:500, revenue:0, stops:[] };
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [trip], addTrip, deleteTrip, updateTrip:vi.fn(), loads: [], dispatchPlannedLoadsToTrip:vi.fn(),
  drivers: [{ id:'d1', firstName:'Wendy', lastName:'Two' }], trucks: [{ id:'t1', number:'101' }], trailers: [],
  addDriver, addTruck:vi.fn(), employees:[], customers:[], brokers:[],
  plannedLoads:[{ id:'p1', status:'planned', loadNumber:'PL-1', rate:1000, pickups:[], deliveries:[] }, { id:'p2', status:'planned', loadNumber:'PL-2', rate:900, pickups:[], deliveries:[] }],
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', role: role.value } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' }, theme:{} }) }));
import Trips from '../Trips';
describe('T6t Trips buttons follow role', () => {
  it('viewer sees no Add, Edit or Delete', () => {
    role.value = 'viewer';
    render(<Trips />);
    expect(screen.queryByText('Add Trip')).toBeNull();
    expect(screen.queryByText('Add Empty Move')).toBeNull();
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
    cleanup();
  });
  it('dispatcher can add and edit but not delete', () => {
    role.value = 'dispatcher';
    render(<Trips />);
    expect(screen.getAllByText('Add Trip').length).toBeGreaterThan(0);
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.queryByText('Delete')).toBeNull();
    cleanup();
  });
  it('admin delete that fails does not leave an unhandled error', async () => {
    role.value = 'admin';
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    render(<Trips />);
    fireEvent.click(screen.getByText('Delete'));
    await new Promise(r => setTimeout(r, 20));
    process.off('unhandledRejection', unhandled);
    expect(deleteTrip).toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  });
});
