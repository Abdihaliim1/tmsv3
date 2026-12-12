// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const exportAction = vi.fn(() => true);
vi.mock('../../services/settlementTableActions', () => ({
  exportSettlementsAction: (...a: unknown[]) => exportAction(...a),
  printSettlementsAction: vi.fn(),
  refreshSettlementsAction: vi.fn(),
}));
import { SettlementTableActions } from '../SettlementTableActions';
describe('T6b settlement table buttons', () => {
  beforeEach(() => exportAction.mockClear());
  it('Export passes exactly the shown rows', () => {
    const rows = [{ id:'a', settlementNumber:'A' }, { id:'b', settlementNumber:'B' }] as never[];
    render(<SettlementTableActions rows={rows} />);
    fireEvent.click(screen.getByRole('button', { name:/Export/ }));
    expect(exportAction).toHaveBeenCalledWith(rows);
  });
  it('Export passes one filtered row', () => {
    const rows = [{ id:'a', settlementNumber:'A' }] as never[];
    render(<SettlementTableActions rows={rows} />);
    fireEvent.click(screen.getByRole('button', { name:/Export/ }));
    expect(exportAction).toHaveBeenCalledWith(rows);
  });
});
