// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
let role = 'admin';
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ id:'u', role, name:'U' }, logout:vi.fn() }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ theme:{ primaryColor:'#000', companyName:'T' } }) }));
import Sidebar from '../Sidebar';
describe('T6m sidebar AR link', () => {
  it('admin and accountant see it; driver and viewer do not', () => {
    for (const r of ['admin','accountant']) { role = r; const { unmount } = render(<Sidebar currentPage="Dashboard" onNavigate={vi.fn()} />); expect(screen.getByTitle('Account Receivables')).toBeTruthy(); unmount(); }
    for (const r of ['driver','viewer']) { role = r; const { unmount } = render(<Sidebar currentPage="Dashboard" onNavigate={vi.fn()} />); expect(screen.queryByTitle('Account Receivables')).toBeNull(); unmount(); }
  });
});
