/**
 * Test Setup File
 * 
 * Configures test environment and mocks
 */

import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';


function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => { map.delete(key); },
    setItem: (key: string, value: string) => { map.set(String(key), String(value)); },
  } as Storage;
}

function hasWorkingStorage(key: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const storage = (globalThis as unknown as Record<string, Storage | undefined>)[key];
    if (!storage || typeof storage.setItem !== 'function') return false;
    storage.setItem('__dsh_probe__', '1');
    storage.removeItem('__dsh_probe__');
    return true;
  } catch { return false; }
}

for (const key of ['localStorage', 'sessionStorage'] as const) {
  if (!hasWorkingStorage(key)) {
    const storage = makeMemoryStorage();
    Object.defineProperty(globalThis, key, { value: storage, configurable: true });
    if (typeof window !== 'undefined') Object.defineProperty(window, key, { value: storage, configurable: true });
  }
}

// Extend Vitest's expect with jest-dom matchers
expect.extend(matchers);

// Cleanup after each test
afterEach(() => {
  cleanup();
});


