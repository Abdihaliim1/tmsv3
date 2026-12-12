/**
 * Emulator ports. Defaults are the standard test ports; a second copy of the
 * app (for example the L10 tester, mode "l10") sets its own in .env.l10 so two
 * copies can run on one computer at the same time.
 */
export interface EmulatorPorts { auth: number; firestore: number; storage: number }

export function emulatorPorts(env: Record<string, string | undefined>): EmulatorPorts {
  const port = (v: string | undefined, fallback: number) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 && n < 65536 ? n : fallback;
  };
  return {
    auth: port(env.VITE_AUTH_EMULATOR_PORT, 9099),
    firestore: port(env.VITE_FIRESTORE_EMULATOR_PORT, 8085),
    storage: port(env.VITE_STORAGE_EMULATOR_PORT, 9199),
  };
}
