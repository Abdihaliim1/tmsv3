// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ToastProvider } from '../../components/Toast';
import { notifications } from '../notifications';

describe('T6t user sees failed-save messages', () => {
  it('notifications.error shows a toast inside the app', async () => {
    render(<ToastProvider><div>app</div></ToastProvider>);
    act(() => { notifications.error('Failed to delete trip. You do not have permission.'); });
    expect(await screen.findByText(/Failed to delete trip/)).toBeTruthy();
  });
  it('falls back to alert when no toast area is mounted', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    notifications.error('Failed to save load');
    expect(alert).toHaveBeenCalledWith('Failed to save load');
  });
});
