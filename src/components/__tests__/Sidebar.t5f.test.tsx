// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ logout: vi.fn(), user: { role: h.role } }),
}));
vi.mock('../../context/CompanyContext', () => ({
  useCompany: () => ({ theme: { primary: '#000', accent: '#000' } }),
}));
vi.mock('../../App', () => ({}));

import Sidebar from '../Sidebar';

describe('T5f Sidebar real render', () => {
  beforeEach(() => { h.role = 'admin'; });
  it('shows money links for admin', () => {
    render(<Sidebar isOpen currentPage="Dashboard" onNavigate={() => {}} />);
    expect(screen.queryByText('Invoices')).not.toBeNull();
    expect(screen.queryByText('Expenses')).not.toBeNull();
    expect(screen.queryByText('Reports')).not.toBeNull();
  });
  for (const role of ['driver', 'viewer']) {
    it(`hides money links for ${role}`, () => {
      h.role = role;
      render(<Sidebar isOpen currentPage="Dashboard" onNavigate={() => {}} />);
      expect(screen.queryByText('Invoices')).toBeNull();
      expect(screen.queryByText('Expenses')).toBeNull();
      expect(screen.queryByText('Reports')).toBeNull();
    });
  }
});
