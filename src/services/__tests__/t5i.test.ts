import { describe, it, expect } from 'vitest';
import { initialSidebarOpenForWidth, sidebarOpenAfterResize } from '../../components/Layout';

describe('T5i phone layout', () => {
  it('starts closed at 375px and open on desktop', () => {
    expect(initialSidebarOpenForWidth(375)).toBe(false);
    expect(initialSidebarOpenForWidth(1440)).toBe(true);
  });
  it('closes when a desktop window is resized to 375px', () => {
    expect(sidebarOpenAfterResize(false, 375, true)).toBe(false);
    expect(sidebarOpenAfterResize(false, 1200, true)).toBe(true);
  });
});
