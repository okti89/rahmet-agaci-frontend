import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

export default defineConfig(({ mode }) => {
  const { BACKEND_URL = 'http://127.0.0.1:8000' } = loadEnv(mode, process.cwd(), 'BACKEND_URL');
  const backend = new URL(BACKEND_URL);

  if (!['http:', 'https:'].includes(backend.protocol) || backend.href !== `${backend.origin}/`) {
    throw new Error('BACKEND_URL yalnızca Django sunucusunun HTTP veya HTTPS adresini içermeli.');
  }

  const proxy: Record<string, ProxyOptions> = {
    '^/(api|_allauth|accounts)(?:/|\\?|$)': {
      target: backend.origin,
      // Django validates write requests against the browser's original host and origin.
      changeOrigin: false,
    },
  };

  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
  };
});
