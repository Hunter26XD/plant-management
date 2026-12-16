import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Khi chạy "npm run dev", các yêu cầu /api được chuyển sang API ở cổng 3000
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
