import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    host: true,
    hmr: {
      overlay: false
    },
    proxy: {
      '/api': 'http://127.0.0.1:4000',
      '/uploads': 'http://127.0.0.1:4000'
    }
  },
  preview: {host:'127.0.0.1'},
  clearScreen: false,
  test: {
    globals: true,
    environment: 'node'
  }
})