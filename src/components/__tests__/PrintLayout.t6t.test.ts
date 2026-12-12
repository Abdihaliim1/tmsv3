import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');
describe('T6t print layout', () => {
  it('print CSS hides navigation and frees the scroll lock', () => {
    const css = read('index.css');
    const print = css.slice(css.lastIndexOf('@media print'));
    for (const sel of ['.app-sidebar', '.app-header', '.mobile-bottom-nav']) expect(print).toContain(sel);
    expect(print).toMatch(/overflow:\s*visible/);
    expect(print).toMatch(/\.app-shell-content\s*\{\s*margin-left:\s*0/);
  });
  it('layout parts carry the print hooks', () => {
    expect(read('components/Sidebar.tsx')).toContain('app-sidebar');
    expect(read('components/Header.tsx')).toContain('app-header');
    expect(read('components/Layout.tsx')).toContain('app-shell-content');
    expect(read('components/MobileBottomNav.tsx')).toContain('mobile-bottom-nav');
  });
});
