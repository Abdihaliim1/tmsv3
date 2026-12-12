// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PaySummary } from '../PaySummary';
const Body = () => <div><h4>Net Pay</h4><div data-testid="recovery-summary">Recovery</div></div>;
describe('T6a PaySummary', () => {
  it('hides totals with no loads', () => {
    render(<PaySummary selectedLoadCount={0}><Body /></PaySummary>);
    expect(screen.getByText('Select loads to see pay.')).toBeTruthy();
    expect(screen.queryByText('Net Pay')).toBeNull();
    expect(screen.queryByTestId('recovery-summary')).toBeNull();
  });
  it('shows totals with one load', () => {
    render(<PaySummary selectedLoadCount={1}><Body /></PaySummary>);
    expect(screen.queryByText('Select loads to see pay.')).toBeNull();
    expect(screen.getByText('Net Pay')).toBeTruthy();
    expect(screen.getByTestId('recovery-summary')).toBeTruthy();
  });
});
