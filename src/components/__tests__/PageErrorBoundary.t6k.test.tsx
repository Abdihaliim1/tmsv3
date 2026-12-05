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
