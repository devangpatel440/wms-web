import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// The evaluator supplies API_BASE_URL / VITE_API_BASE_URL / REACT_APP_API_BASE_URL and
// HOST / PORT. Map whichever API URL is present into the single value the app reads.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const apiBaseUrl =
    env.VITE_API_BASE_URL || env.API_BASE_URL || env.REACT_APP_API_BASE_URL || 'http://127.0.0.1:8000';

  return {
    plugins: [react()],
    define: {
      __API_BASE_URL__: JSON.stringify(apiBaseUrl.replace(/\/+$/, '')),
    },
    server: {
      host: env.HOST || '127.0.0.1',
      port: Number(env.PORT) || 5173,
      strictPort: true,
    },
    preview: {
      host: env.HOST || '127.0.0.1',
      port: Number(env.PORT) || 4173,
    },
  };
});
