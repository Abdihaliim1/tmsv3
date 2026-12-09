import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: Number(env.VITE_DEV_PORT) || 4441,
        host: '0.0.0.0',
      },
      plugins: [react()],
      optimizeDeps: {
        include: ['react', 'react-dom', 'recharts', 'jspdf', 'firebase/firestore', 'firebase/storage'],
      },
      test: {
        exclude: ['**/node_modules/**', '**/dist/**', 'tests/rules/**'],
      },
      // No server secrets are put into the browser bundle. (GEMINI_API_KEY used
      // to be substituted here; nothing in the app reads it.)
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
