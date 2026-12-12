import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import Import from '../Import';

vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({ loads: [], employees: [], trucks: [], trailers: [], brokers: [] }),
}));

it('offers CSV import without a DAT key prompt or unverified connection status', () => {
  const getItem = vi.spyOn(Storage.prototype, 'getItem');
  try {
    render(<Import />);
    expect(screen.getByRole('button', { name: 'Start Import' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /configure api key/i })).toBeNull();
    expect(screen.queryByText(/DAT Load Board|^Connected$/i)).toBeNull();
    expect(getItem).not.toHaveBeenCalledWith('datApiKey');
  } finally {
    getItem.mockRestore();
  }
});
