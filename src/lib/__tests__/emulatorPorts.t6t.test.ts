import { describe, it, expect } from 'vitest';
import { emulatorPorts } from '../emulatorPorts';

describe('T6t emulator ports can be set per copy of the app', () => {
  it('defaults stay the standard test ports', () => {
    expect(emulatorPorts({})).toEqual({ auth: 9099, firestore: 8085, storage: 9199 });
  });
  it('the L10 copy uses its own ports', () => {
    expect(emulatorPorts({ VITE_AUTH_EMULATOR_PORT: '9399', VITE_FIRESTORE_EMULATOR_PORT: '8185', VITE_STORAGE_EMULATOR_PORT: '9299' }))
      .toEqual({ auth: 9399, firestore: 8185, storage: 9299 });
  });
  it('a bad value falls back to the default', () => {
    expect(emulatorPorts({ VITE_FIRESTORE_EMULATOR_PORT: 'abc' }).firestore).toBe(8085);
  });
});
