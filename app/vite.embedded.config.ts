import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import pkg from './package.json';

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: {
    __EMBEDDED_UI__: true,
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  publicDir: false,
  build: {
    outDir: 'dist-embedded',
    emptyOutDir: true,
    assetsInlineLimit: 100000000,
    rollupOptions: {
      // Keep esptool-js out of the self-hosted ESP32 UI (use Wi-Fi OTA tab there!)
      external: ['esptool-js'],
    },
  },
});
