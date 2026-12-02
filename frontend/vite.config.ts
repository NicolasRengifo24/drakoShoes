import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // changeOrigin: false (explícito): el navegador envía
      // Origin: http://localhost:5173; si Vite reescribiera el Host a
      // 127.0.0.1:8000, el fallback de Django CSRF rechazaría POST/PATCH/DELETE
      // del panel por desajuste Origin/Host. Con Host: localhost:5173 coinciden.
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: false,
      },
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: false,
      },
    },
  },
})
