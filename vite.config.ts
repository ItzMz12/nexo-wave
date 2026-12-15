import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      // Local development only: the Worker checks that writes come from its own
      // origin. The dev proxy presents itself as that origin so local dev works
      // behind HTTPS preview tunnels. Production keeps the strict origin check.
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest) => {
            proxyRequest.setHeader('Origin', 'http://127.0.0.1:8787');
            proxyRequest.setHeader('Sec-Fetch-Site', 'same-origin');
          });
        },
      },
    },
  },
});
