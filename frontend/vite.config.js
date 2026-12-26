import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Nền trang đăng nhập: có public/login-bg.webp thì dùng ảnh, không thì chỉ vẽ SVG (components/AuthScene.jsx).
// Kiểm tra lúc build/khởi động dev để không gửi request ảnh khi file không có (tránh lỗi 404 trong console).
const LOGIN_BG = existsSync(fileURLToPath(new URL('./public/login-bg.webp', import.meta.url)));

// Cổng 3000 khớp app.cors.allowed-origins của Backend (http://localhost:3000)
export default defineConfig(({ command, mode }) => {
  // VITE_API_BASE_URL được ghi cứng vào file lúc build: quên đặt thì bản deploy sẽ gọi localhost của người xem
  const apiUrl = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_').VITE_API_BASE_URL;
  if (command === 'build' && (!apiUrl || /localhost|127\.0\.0\.1/.test(apiUrl))) {
    console.warn(`\n[CẢNH BÁO] VITE_API_BASE_URL = ${apiUrl || '(chưa đặt)'}: bản build này chỉ dùng được trên máy của bạn. Đặt URL Backend thật rồi build lại trước khi deploy.\n`);
  }
  return {
  plugins: [react()],
  define: { __LOGIN_BG__: JSON.stringify(LOGIN_BG) },
  build: {
    rollupOptions: {
      // React + router đổi rất ít nên tách riêng để trình duyệt giữ cache khi mã ứng dụng thay đổi
      output: { manualChunks: { vendor: ['react', 'react-dom', 'react-router-dom'] } },
    },
  },
  server: { port: 3000, strictPort: true },
  preview: { port: 3000, strictPort: true },
  };
});
