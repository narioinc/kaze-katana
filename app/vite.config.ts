import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    __EMBEDDED_UI__: false,
  },
  server: {
    port: 5173,
  },
});
