import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    cors: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4040', changeOrigin: true },
      '/.well-known': { target: 'http://127.0.0.1:4040', changeOrigin: true },
      '/llms.txt': { target: 'http://127.0.0.1:4040', changeOrigin: true },
      '/SKILL.md': { target: 'http://127.0.0.1:4040', changeOrigin: true },
    },
  },
});
