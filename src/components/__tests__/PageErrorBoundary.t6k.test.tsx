// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PageErrorBoundary } from '../../App';
const Boom = () => { throw new Error('boom'); };
describe('T6k error boundary', () => {
  it('shows message and keeps banner', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<div><div>TEST MODE — Firebase Emulators</div><PageErrorBoundary><Boom /></PageErrorBoundary></div>);
    expect(screen.getByText('This page had an error. Reload the page.')).toBeTruthy();
    expect(screen.getByText(/TEST MODE/)).toBeTruthy();
  });
});

it('renders a new page after key change', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rerender } = render(<PageErrorBoundary key="a"><Boom /></PageErrorBoundary>);
  expect(screen.getByText('This page had an error. Reload the page.')).toBeTruthy();
  rerender(<PageErrorBoundary key="b"><div>New Page</div></PageErrorBoundary>);
  expect(screen.getByText('New Page')).toBeTruthy();
});
