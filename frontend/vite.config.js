import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Cổng 3000 khớp app.cors.allowed-origins của Backend (http://localhost:3000)
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true },
  preview: { port: 3000, strictPort: true },
});
