import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Cổng 3000 khớp app.cors.allowed-origins của Backend (http://localhost:3000)
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // React + router đổi rất ít nên tách riêng để trình duyệt giữ cache khi mã ứng dụng thay đổi
      output: { manualChunks: { vendor: ['react', 'react-dom', 'react-router-dom'] } },
    },
  },
  server: { port: 3000, strictPort: true },
  preview: { port: 3000, strictPort: true },
});
